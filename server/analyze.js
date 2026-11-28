// Transparent heuristic repo analysis from real GitHub API data. Automated evidence only; NOT a qualification.
const GH = 'https://api.github.com';
const H = { 'User-Agent': 'veritas', Accept: 'application/vnd.github+json', ...(process.env.GITHUB_TOKEN && { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }) };
const j = async (u) => { const r = await fetch(u, { headers: H }); if (!r.ok) throw new Error(`GitHub ${r.status} for ${u}`); return r.json(); };
const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));
async function analyzeRepo(slug) {
  const m = /^(?:https?:\/\/github\.com\/)?([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(slug.trim());
  if (!m) throw new Error('Invalid repository');
  const [, owner, name] = m, base = `${GH}/repos/${owner}/${name}`;
  const repo = await j(base);
  const [langs, tree, contribs] = await Promise.all([
    j(`${base}/languages`),
    j(`${base}/git/trees/${repo.default_branch}?recursive=1`),
    j(`${base}/contributors?per_page=10`).catch(() => []),
  ]);
  const files = (tree.tree || []).filter(t => t.type === 'blob').map(t => t.path);
  const tests = files.filter(f => /(^|\/)(tests?|__tests__|spec)\/|test_.*\.|_test\.|\.test\.|\.spec\./i.test(f));
  const docs = files.filter(f => /^(readme|docs\/|contributing|changelog)/i.test(f));
  const manifests = files.filter(f => /(requirements\.txt|pyproject\.toml|package\.json|pom\.xml|Cargo\.toml|go\.mod|CMakeLists\.txt)$/.test(f));
  const ci = files.some(f => f.startsWith('.github/workflows'));
  const dirs = new Set(files.filter(f => f.includes('/')).map(f => f.split('/')[0]));
  const codeFiles = files.filter(f => /\.(py|js|ts|java|cpp|cc|c|h|go|rs|ipynb)$/.test(f));
  let readmeLen = 0;
  try { const r = await j(`${base}/readme`); readmeLen = Buffer.from(r.content, 'base64').toString().length; } catch {}
  const total = Object.values(langs).reduce((a, b) => a + b, 0) || 1;
  const langShare = Object.fromEntries(Object.entries(langs).map(([k, v]) => [k, +(v / total * 100).toFixed(1)]));
  const testRatio = codeFiles.length ? tests.length / codeFiles.length : 0;
  const scores = {
    organization: clamp(20 + dirs.size * 8 + (manifests.length ? 20 : 0)),
    documentation: clamp(Math.min(readmeLen / 40, 60) + docs.length * 8),
    testing: clamp(testRatio * 250 + (ci ? 20 : 0)),
    complexity: clamp(Math.log10(Math.max(1, total)) * 18 + codeFiles.length * 0.4),
  };
  const overall = clamp((scores.organization + scores.documentation + scores.testing + scores.complexity) / 4);
  return {
    method: 'static-heuristics-v1 (automated; not human review; not a qualification)',
    repo: { owner, name, description: repo.description, stars: repo.stargazers_count, defaultBranch: repo.default_branch, url: repo.html_url },
    languages: langShare, fileCount: files.length, codeFileCount: codeFiles.length, testFiles: tests.length,
    ci, manifests, readmeChars: readmeLen,
    contributors: contribs.map(c => ({ login: c.login, commits: c.contributions })),
    scores, overall,
    caveats: ['Repository ownership does not prove individual authorship.', 'Heuristics measure project signals, not code correctness.', 'Status achieved: AI-Assessed only.'],
  };
}
function trustScore(c) {
  const W = { issuerBacked: .25, practical: .25, attestations: .20, evidenceQuality: .15, chainIntegrity: .15 };
  const present = Object.keys(W).filter(k => c[k] != null);
  if (present.length < 2) return { score: null, label: 'Insufficient Evidence', components: c };
  const score = Math.round(100 * present.reduce((a, k) => a + W[k] * c[k], 0) / present.reduce((a, k) => a + W[k], 0));
  return { score, label: 'Evidence strength only; not a measure of worth or employability', components: c, weights: W };
}
module.exports = { analyzeRepo, trustScore };

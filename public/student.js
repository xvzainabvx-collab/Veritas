let currentUser = null;
const show = (id, html) => { const el = $(id); if (el) el.innerHTML = html; };
const request = async (url, body, method) => {
  const res = await fetch(url, { method: method || (body ? 'POST' : 'GET'), headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (sessionStorage.getItem('vt') || '') }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json(); if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`); return data;
};
const safe = s => esc(s);
async function registerUser() {
  try { const data = await request('/api/auth/register', { name: $('name').value, email: $('email').value, password: $('password').value });
    await loginUser(); $('authMsg').textContent = data.ok ? 'Account created. You are signed in.' : 'Account created.';
  } catch (e) { $('authMsg').textContent = e.message; }
}
async function loginUser() {
  try { const d = await request('/api/auth/login', { email: $('email').value, password: $('password').value });
    sessionStorage.setItem('vt', d.token); currentUser = d; $('authMsg').textContent = `Signed in as ${d.role} · account #${d.id}`; await loadProfile();
  } catch (e) { $('authMsg').textContent = e.message; }
}
function logoutUser() { sessionStorage.removeItem('vt'); currentUser = null; $('authMsg').textContent = 'Signed out.'; $('claims').innerHTML = ''; $('score').textContent = '—'; $('scoreLabel').textContent = 'Sign in to view your evidence score.'; }
async function loadProfile() {
  if (!currentUser) return;
  const p = await request('/api/profile/' + currentUser.id);
  $('score').textContent = p.trust.score == null ? '—' : p.trust.score + '/100';
  $('scoreLabel').textContent = p.trust.label;
  $('scoreParts').innerHTML = Object.entries(p.trust.components || {}).map(([k,v]) => `<div class="muted">${safe(k)}: ${v == null ? 'Not yet evidenced' : Math.round(v*100)+'%'}</div>`).join('');
  $('claims').innerHTML = '<h3>My skill claims</h3>' + (p.claims.length ? p.claims.map(c => `<div class="claim"><div><b>${safe(c.skill)}</b><div class="muted">Claim #${c.id}</div></div><div><span class="pill">${safe(c.status)}</span><div><button class="secondary" onclick="toggleVisibility(${c.id}, false)">Make private</button> <button class="secondary" onclick="toggleVisibility(${c.id}, true)">Make public</button></div></div></div>`).join('') : '<p class="muted">No claims yet.</p>');
}
async function createClaim() {
  try { if (!sessionStorage.getItem('vt')) throw new Error('Sign in first.'); const skill = $('skill').value.trim(); if (!skill) throw new Error('Enter a skill name.');
    const result = await request('/api/claims', { skill, repo: $('repo').value.trim() || undefined });
    $('claimMsg').textContent = `Claim #${result.id} created · ${result.status}. It is private by default.`; $('skill').value = ''; $('repo').value = ''; await loadProfile();
  } catch (e) { $('claimMsg').textContent = e.message; }
}
async function toggleVisibility(id, visible) { try { await request(`/api/claims/${id}/visibility`, { public: visible }); await loadProfile(); } catch(e) { alert(e.message); } }
async function analyzeRepo() {
  $('analysis').textContent = 'Analyzing GitHub evidence…';
  try { const a = await request('/api/analyze?repo=' + encodeURIComponent($('anRepo').value), null, 'GET');
    $('analysis').innerHTML = `<b>${safe(a.repo.owner)}/${safe(a.repo.name)}</b><p class="muted">${safe(a.repo.description || 'No description')} · ${a.fileCount} files · ${a.codeFileCount} code files · ${a.testFiles} test files</p>` + Object.entries(a.scores).map(([k,v]) => `<div class="muted">${safe(k)} · ${v}/100<div class="bar"><i style="width:${v}%"></i></div></div>`).join('') + `<p class="muted">${a.caveats.map(safe).join(' ')}</p><p class="muted">Method: ${safe(a.method)}</p>`;
  } catch(e) { $('analysis').textContent = e.message; }
}
async function loadChallenge() { try { const c = await request('/api/challenge', null, 'GET'); $('challengePrompt').textContent = c.prompt; $('code').value = c.starter; } catch(e) { $('challengePrompt').textContent = e.message; } }
async function runChallenge() { $('challengeResult').textContent = 'Running restricted tests…'; try { const r = await request('/api/challenge', { code: $('code').value }); $('challengeResult').innerHTML = `<b class="${r.passed === r.total ? 'good' : 'bad'}">${r.passed}/${r.total} tests passed · ${safe(r.status)}</b>` + (r.results || []).map(x => `<div class="muted">Test ${x.test+1}: ${x.passed ? 'passed' : 'failed'} · ${x.ms ?? 0} ms ${x.error ? '· '+safe(x.error) : ''}</div>`).join('') + `<p class="muted">${safe(r.note || '')}</p>`; } catch(e) { $('challengeResult').textContent = e.message; } }
async function verifyCredential() {
  try { const net = await request('/api/network', null, 'GET'); if (!net.contract) throw new Error('No Fuji contract configured. Deploy it and set VERITAS_CONTRACT; no simulated result is shown.');
    if (!/^\d+$/.test($('credentialId').value)) throw new Error('Enter a numeric credential ID.');
    const provider = new ethers.JsonRpcProvider(net.fuji.rpc); const abi = await request('/api/abi', null, 'GET'); const c = new ethers.Contract(net.contract, abi, provider); const id = BigInt($('credentialId').value); const [x, valid] = await Promise.all([c.get(id), c.isValid(id)]);
    $('chainResult').innerHTML = `<b class="${valid?'good':'bad'}">${valid?'VALID':'INVALID / EXPIRED / REVOKED'}</b><p class="muted">${safe(x.credType)} · Issuer ${safe(x.issuer)}<br>Recipient ${safe(x.recipient)}<br>Issued ${new Date(Number(x.issuedAt)*1000).toLocaleString()}<br>Revoked: ${x.revoked}<br><a target="_blank" rel="noopener" href="${net.fuji.explorer}/address/${net.contract}">View registry on Snowtrace</a></p>`;
  } catch(e) { $('chainResult').textContent = e.message; }
}
loadChallenge();
if (sessionStorage.getItem('vt')) request('/api/me', null, 'GET').then(u => { currentUser = u; $('authMsg').textContent = `Signed in as ${u.role} · account #${u.id}`; return loadProfile(); }).catch(() => logoutUser());

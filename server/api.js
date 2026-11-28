const { DatabaseSync } = require('node:sqlite'), crypto = require('crypto');
const { analyzeRepo, trustScore } = require('./analyze'), { runChallenge } = require('../sandbox/run');
let zk;
const getZk = () => { try { return zk || (zk = require('../zk/zk')); } catch (e) { throw new E(503, 'Zero-knowledge dependencies or build artifacts are missing. Run npm install and npm run zk:setup.'); } };
const db = new DatabaseSync(process.env.DB_PATH || 'veritas.db');
db.exec(`CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE, name TEXT, hash TEXT, role TEXT DEFAULT 'student', wallet TEXT);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id INT, created INT);
CREATE TABLE IF NOT EXISTS claims(id INTEGER PRIMARY KEY, user_id INT, skill TEXT, ai INT DEFAULT 0, ai_json TEXT, practical INT DEFAULT 0, attested INT DEFAULT 0, is_public INT DEFAULT 0, evidence_hash TEXT);
CREATE TABLE IF NOT EXISTS attestations(id INTEGER PRIMARY KEY, claim_id INT, reviewer_id INT, outcome TEXT, note TEXT, skill TEXT, evidence_hash TEXT, ts INT);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, actor INT, action TEXT, detail TEXT, ts INT);`);
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const audit = (a, act, d) => db.prepare('INSERT INTO audit(actor,action,detail,ts) VALUES(?,?,?,?)').run(a, act, JSON.stringify(d), Date.now());
const hashPw = (p, salt = crypto.randomBytes(16).toString('hex')) => salt + ':' + crypto.scryptSync(p, salt, 64).toString('hex');
const okPw = (p, h) => { const [s, x] = h.split(':'); return crypto.timingSafeEqual(Buffer.from(hashPw(p, s).split(':')[1], 'hex'), Buffer.from(x, 'hex')); };
if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD && !db.prepare('SELECT 1 FROM users WHERE email=?').get(process.env.ADMIN_EMAIL))
  db.prepare("INSERT INTO users(email,name,hash,role) VALUES(?,?,?,'admin')").run(process.env.ADMIN_EMAIL, 'Admin', hashPw(process.env.ADMIN_PASSWORD));
const status = c => c.attested ? 'Human-Attested' : c.practical ? 'Practically Demonstrated' : c.ai ? 'AI-Assessed' : 'Self-Declared';
class E extends Error { constructor(c, m) { super(m); this.c = c; } }
const need = (ok, c, m) => { if (!ok) throw new E(c, m); };
exports.handle = async (req, u, body) => {
  const m = req.method, p = u.pathname; if (!p.startsWith('/api/')) return null;
  const tok = (req.headers.authorization || '').replace('Bearer ', '');
  const me = tok && db.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=?').get(tok);
  const auth = (...roles) => { need(me, 401, 'login required'); need(!roles.length || roles.includes(me.role), 403, 'forbidden for role ' + me.role); };
  let r;
  if (m === 'POST' && p === '/api/auth/register') { const b = await body(); need(/^\S+@\S+$/.test(b.email) && String(b.password).length >= 8, 400, 'valid email and 8+ char password required');
    const role = b.role === 'recruiter' ? 'recruiter' : 'student'; // mentor/issuer/admin only via admin approval
    try { db.prepare('INSERT INTO users(email,name,hash,role) VALUES(?,?,?,?)').run(b.email, String(b.name || '').slice(0, 80), hashPw(b.password), role); } catch { throw new E(409, 'email taken'); }
    return { ok: true, role }; }
  if (m === 'POST' && p === '/api/auth/login') { const b = await body(); const x = db.prepare('SELECT * FROM users WHERE email=?').get(b.email);
    need(x && okPw(String(b.password), x.hash), 401, 'invalid credentials'); const t = crypto.randomBytes(32).toString('hex');
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(t, x.id, Date.now()); return { token: t, role: x.role, id: x.id }; }
  if (m === 'POST' && p === '/api/admin/role') { auth('admin'); const b = await body(); need(['student', 'recruiter', 'mentor', 'issuer'].includes(b.role), 400, 'bad role');
    db.prepare('UPDATE users SET role=? WHERE id=?').run(b.role, b.userId); audit(me.id, 'role', b); return { ok: true }; }
  if (m === 'POST' && p === '/api/admin/contract') { auth('admin'); const b = await body(); need(/^0x[0-9a-fA-F]{40}$/.test(String(b.address || '')), 400, 'valid 0x contract address required');
    require('fs').writeFileSync(require('path').join(__dirname, '../deployment.json'), JSON.stringify({ contract: b.address, txHash: b.txHash || null, chainId: 43113, savedAt: new Date().toISOString() }, null, 2)); audit(me.id, 'contract', { address: b.address }); return { ok: true }; }
  if (m === 'POST' && p === '/api/claims') { auth('student'); const b = await body(); need(String(b.skill || '').length > 1, 400, 'skill required');
    let ai = 0, aj = null; if (b.repo) { const a = await analyzeRepo(b.repo); ai = 1; aj = JSON.stringify(a); }
    const id = db.prepare('INSERT INTO claims(user_id,skill,ai,ai_json,evidence_hash) VALUES(?,?,?,?,?)').run(me.id, String(b.skill).slice(0, 60), ai, aj, sha(aj || b.skill)).lastInsertRowid;
    audit(me.id, 'claim', { id: Number(id) }); return { id: Number(id), status: status({ ai }) }; }
  let k = /^\/api\/claims\/(\d+)\/(practical|attest|visibility)$/.exec(p);
  if (m === 'POST' && k) { auth(); const c = db.prepare('SELECT * FROM claims WHERE id=?').get(k[1]); need(c, 404, 'no such claim'); const b = await body();
    if (k[2] === 'practical') { need(c.user_id === me.id, 403, 'not your claim'); const x = await runChallenge('two_sum', String(b.code || '')); need(!x.error, 503, x.error); if (x.passed === x.total && x.total) db.prepare('UPDATE claims SET practical=1 WHERE id=?').run(c.id); audit(me.id, 'practical', { id: c.id, passed: x.passed }); return x; }
    if (k[2] === 'visibility') { need(c.user_id === me.id, 403, 'not your claim'); db.prepare('UPDATE claims SET is_public=? WHERE id=?').run(b.public ? 1 : 0, c.id); return { ok: true }; }
    auth('mentor'); need(c.user_id !== me.id, 403, 'cannot attest own claim'); need(['approved', 'rejected'].includes(b.outcome), 400, 'outcome');
    db.prepare('INSERT INTO attestations(claim_id,reviewer_id,outcome,note,skill,evidence_hash,ts) VALUES(?,?,?,?,?,?,?)').run(c.id, me.id, b.outcome, String(b.note || '').slice(0, 500), c.skill, c.evidence_hash, Date.now());
    db.prepare('UPDATE claims SET attested=? WHERE id=?').run(b.outcome === 'approved' ? 1 : 0, c.id); audit(me.id, 'attest', { id: c.id, outcome: b.outcome }); return { ok: true, evidenceHash: c.evidence_hash }; }
  if (m === 'GET' && (k = /^\/api\/profile\/(\d+)$/.exec(p))) { // public: only claims the owner made public; never evidence
    const rows = db.prepare('SELECT * FROM claims WHERE user_id=?').all(k[1]); const own = me && me.id === Number(k[1]); const vis = rows.filter(c => c.is_public || own);
    const n = vis.length, ais = vis.filter(c => c.ai).map(c => JSON.parse(c.ai_json).overall / 100);
    const frac = f => n ? vis.filter(f).length / n : null;
    const person = db.prepare('SELECT id,name FROM users WHERE id=?').get(k[1]);
    return { profile: person ? { id: person.id, name: person.name || 'VERITAS member' } : null, claims: vis.map(c => ({ id: c.id, skill: c.skill, status: status(c) })), trust: trustScore({ issuerBacked: null, practical: frac(c => c.practical), attestations: frac(c => c.attested), evidenceQuality: ais.length ? ais.reduce((a, b) => a + b) / ais.length : null, chainIntegrity: null }),
      note: 'issuerBacked and chainIntegrity need on-chain credentials (Fuji); not counted here.' }; }
  if (m === 'GET' && p === '/api/recruiter/match') { auth('recruiter'); const rows = db.prepare('SELECT * FROM claims WHERE user_id=? AND is_public=1').all(u.searchParams.get('userId'));
    return { requirements: String(u.searchParams.get('skills') || '').split(',').filter(Boolean).map(s => { const c = rows.find(x => x.skill.toLowerCase() === s.trim().toLowerCase()); const level = c ? status(c) : 'No public evidence';
      return { skill: s, met: !!c && (c.practical || c.attested), claimFound: !!c, verification: level, note: c && !(c.practical || c.attested) ? 'Claim exists, but has not passed a practical assessment or human review' : undefined }; }), note: 'Decision support only; no automatic rejection.' }; }
  if (m === 'GET' && p === '/api/review/queue') { auth('mentor', 'issuer', 'admin'); // reviewers may see AI summaries; raw evidence stays server-side
    return db.prepare('SELECT c.id,c.skill,c.ai,c.practical,c.attested,c.evidence_hash,c.ai_json,u.email FROM claims c JOIN users u ON u.id=c.user_id ORDER BY c.id DESC LIMIT 100').all()
      .map(c => ({ id: c.id, skill: c.skill, candidate: c.email, status: status(c), aiOverall: c.ai ? JSON.parse(c.ai_json).overall : null, evidenceHash: '0x' + c.evidence_hash })); }
  if (m === 'GET' && p === '/api/me') { auth(); return { id: me.id, email: me.email, role: me.role }; }
  if (m === 'POST' && p === '/api/zk/prove') { const b = await body(); const engine = getZk(); try { return await engine.prove(Number(b.cgpaX100), String(b.salt), Number(b.threshold)); } catch { throw new E(400, 'cannot satisfy requirement'); } }
  if (m === 'POST' && p === '/api/zk/verify') { const b = await body(); return { valid: await getZk().verify(b.proof, b.publicSignals), disclosed: 'Only: threshold and commitment. CGPA and salt remain private.' }; }
  return null;
};
exports.E = E;

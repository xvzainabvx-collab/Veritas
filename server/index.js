const http = require('http'), fs = require('fs'), path = require('path');
const { analyzeRepo } = require('./analyze'), { runChallenge } = require('../sandbox/run'), C = require('../sandbox/challenges');
const send = (res, c, b) => { res.writeHead(c, { 'content-type': 'application/json' }); res.end(JSON.stringify(b)); };
const body = (req) => new Promise((ok, no) => { let d = ''; req.on('data', c => { d += c; if (d.length > 50000) { no(new Error('too large')); req.destroy(); } }); req.on('end', () => { try { ok(JSON.parse(d || '{}')); } catch (e) { no(e); } }); });
const savedContract = () => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, '../deployment.json'), 'utf8')).contract || null; } catch { return null; } };
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const hits = new Map(); // naive per-IP rate limit: 30 req/min
http.createServer(async (req, res) => {
  const ip = req.socket.remoteAddress, now = Date.now(), h = (hits.get(ip) || []).filter(t => now - t < 60000); h.push(now); hits.set(ip, h);
  if (h.length > 30) return send(res, 429, { error: 'rate limited' });
  const u = new URL(req.url, 'http://x');
  try {
    const a = await require('./api').handle(req, u, () => body(req)); if (a) return send(res, 200, a);
    if (u.pathname === '/api/analyze') return send(res, 200, await analyzeRepo(u.searchParams.get('repo') || ''));
    if (u.pathname === '/api/challenge' && req.method === 'GET') return send(res, 200, (({ title, prompt, starter }) => ({ id: 'two_sum', title, prompt, starter }))(C.two_sum));
    if (u.pathname === '/api/challenge' && req.method === 'POST') { const b = await body(req); return send(res, 200, await runChallenge('two_sum', String(b.code || ''))); }
    if (u.pathname === '/api/network') return send(res, 200, { fuji: { chainId: 43113, chainIdHex: '0xa869', rpc: 'https://api.avax-test.network/ext/bc/C/rpc', explorer: 'https://testnet.snowtrace.io' }, mainnet: { chainId: 43114, rpc: 'https://api.avax.network/ext/bc/C/rpc' }, contract: process.env.VERITAS_CONTRACT || savedContract() });
    if (u.pathname === '/api/artifact') return send(res, 200, require('../build/VeritasRegistry.json'));
    if (u.pathname === '/api/abi') return send(res, 200, require('../build/VeritasRegistry.json').abi);
    const f = path.join(__dirname, '../public', u.pathname === '/' ? 'index.html' : path.basename(u.pathname));
    if (fs.existsSync(f)) { res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'text/plain' }); return res.end(fs.readFileSync(f)); }
    send(res, 404, { error: 'not found' });
  } catch (e) { send(res, e.c || 400, { error: e.message }); }
}).listen(process.env.PORT || 4000, () => console.log('VERITAS on http://localhost:' + (process.env.PORT || 4000)));

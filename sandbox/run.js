// Restricted Python challenge runner. This is a defense-in-depth demo sandbox,
// not a replacement for a container/microVM service in production.
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const C = require('./challenges');
const HARNESS = String.raw`
import ast, json, sys, time, builtins
sys.setrecursionlimit(1000)
source = open('sol.py', encoding='utf-8').read()
# Accept a small, data-oriented subset of Python. Imports, attribute access,
# dunder names, filesystem/process/network APIs and dynamic evaluation are denied.
ALLOWED = {
 'Module','FunctionDef','arguments','arg','Return','Assign','AnnAssign','AugAssign',
 'If','For','While','Expr','Pass','Break','Continue','Name','Load','Store','Constant',
 'List','Tuple','Dict','Set','Subscript','Slice','BinOp','UnaryOp','BoolOp','Compare',
 'Call','IfExp','ListComp','comprehension','JoinedStr','FormattedValue',
 'Add','Sub','Mult','Div','FloorDiv','Mod','Pow','USub','UAdd','Not','And','Or',
 'Eq','NotEq','Lt','LtE','Gt','GtE','In','NotIn','Is','IsNot'
}
SAFE_CALLS = {'len','range','enumerate','zip','min','max','sum','sorted','abs','all','any','int','float','bool','str'}
tree = ast.parse(source, mode='exec')
for node in ast.walk(tree):
    if type(node).__name__ not in ALLOWED:
        raise ValueError('Unsupported or unsafe Python syntax: ' + type(node).__name__)
    if isinstance(node, ast.Name) and (node.id.startswith('_') or node.id in {'exec','eval','open','compile','globals','locals','vars','getattr','setattr','delattr','input','__import__'}):
        raise ValueError('Restricted identifier: ' + node.id)
    if isinstance(node, ast.Call) and (not isinstance(node.func, ast.Name) or node.func.id not in SAFE_CALLS):
        raise ValueError('Only approved built-in function calls are allowed')
ns = {'__builtins__': {k: builtins.__dict__[k] for k in SAFE_CALLS}}
exec(compile(tree, 'submission', 'exec'), ns, ns)
f = ns.get('two_sum')
if not callable(f): raise ValueError('Define a function named two_sum')
res = []
for i, (a, t, exp) in enumerate(json.load(open('tests.json'))):
    if isinstance(a, dict): a = list(range(a['big'])); t = a[-1] + a[-2]
    started = time.perf_counter()
    try:
        out = sorted(f(a, t)); ok = out == exp; err = None
    except Exception as e:
        ok = False; err = type(e).__name__
    res.append({'test': i, 'passed': ok, 'ms': round((time.perf_counter()-started)*1000, 2), 'error': err})
print('@@RESULT@@' + json.dumps(res))
`;
exports.runChallenge = (id, code) => new Promise((resolve) => {
  const ch = C[id];
  if (process.platform !== 'linux') return resolve({ error: 'The restricted challenge runner requires Linux or WSL2. Run VERITAS inside a Linux environment.' });
  if (!ch) return resolve({ error: 'unknown challenge' });
  if (typeof code !== 'string' || code.length > 20000) return resolve({ error: 'submission too large or invalid' });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'veritas-'));
  fs.writeFileSync(path.join(dir, 'sol.py'), code, { mode: 0o600 });
  fs.writeFileSync(path.join(dir, 'harness.py'), HARNESS, { mode: 0o600 });
  fs.writeFileSync(path.join(dir, 'tests.json'), JSON.stringify(ch.tests), { mode: 0o600 });
  // Use Linux namespaces when available; the AST allow-list remains active either way.
  const cmd = 'ulimit -t 4 -v 262144 -f 256 -u 32 2>/dev/null; if unshare -rn true 2>/dev/null; then exec unshare -rn python3 -I harness.py; else exec python3 -I harness.py; fi';
  const p = spawn('bash', ['-c', cmd], { cwd: dir, env: { PATH: '/usr/bin:/bin', LANG: 'C.UTF-8' } });
  let out = '', killed = false;
  const timer = setTimeout(() => { killed = true; p.kill('SIGKILL'); }, 7000);
  p.stdout.on('data', d => { if (out.length < 50000) out += d.toString(); });
  p.stderr.on('data', () => {});
  p.on('error', () => { killed = true; });
  p.on('close', () => {
    clearTimeout(timer);
    fs.rmSync(dir, { recursive: true, force: true });
    const marker = out.split('@@RESULT@@')[1];
    if (!marker) return resolve({ passed: 0, total: ch.tests.length, status: killed ? 'timeout' : 'rejected or crashed', results: [], note: 'Submission did not complete. Only a restricted subset of Python is accepted.' });
    let results;
    try { results = JSON.parse(marker); } catch { return resolve({ passed: 0, total: ch.tests.length, status: 'runner error', results: [] }); }
    const passed = results.filter(r => r.passed).length;
    resolve({ passed, total: results.length, status: passed === results.length ? 'Practically Demonstrated (automated)' : 'Not passed', results,
      note: 'Restricted Python execution with resource limits. Automated test results are not a credential until a mentor/issuer attests.' });
  });
});

const assert = require('assert'), zk = require('../zk/zk');
(async () => {
  const salt = '123456789012345678901234567890';
  const { proof, publicSignals } = await zk.prove(340, salt, 300);
  assert(await zk.verify(proof, publicSignals), 'valid proof must verify'); console.log('PASS valid proof (CGPA 3.40 >= 3.00) verifies; public signals:', publicSignals.length, '(threshold, commitment only)');
  assert(!JSON.stringify({ proof, publicSignals }).includes('340,') , 'no cgpa leak');
  const bad = [...publicSignals]; bad[0] = '350';
  assert(!(await zk.verify(proof, bad))); console.log('PASS tampered threshold (3.50) rejected');
  let threw = false; try { await zk.prove(340, salt, 380); } catch { threw = true; }
  assert(threw); console.log('PASS cannot prove CGPA 3.40 >= 3.80');
  threw = false; try { await zk.prove(2000, salt, 300); } catch { threw = true; }
  assert(threw); console.log('PASS out-of-range CGPA rejected');
  process.exit(0);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });

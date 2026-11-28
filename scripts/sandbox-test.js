const assert = require('node:assert/strict');
const { runChallenge } = require('../sandbox/run');
(async () => {
  const good = `def two_sum(nums, target):\n    seen = {}\n    for i, n in enumerate(nums):\n        if target - n in seen:\n            return [seen[target - n], i]\n        seen[n] = i\n`;
  const pass = await runChallenge('two_sum', good);
  assert.equal(pass.passed, 6);
  assert.equal(pass.total, 6);
  const blocked = await runChallenge('two_sum', `import os\ndef two_sum(nums, target): return []`);
  assert.notEqual(blocked.passed, 6);
  console.log('sandbox tests passed: reference solution 6/6; imports rejected');
})().catch(e => { console.error(e); process.exit(1); });

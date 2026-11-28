const { trustScore } = require('../server/analyze'); const assert = require('assert');
assert.strictEqual(trustScore({ attestations: .5 }).score, null);
assert.strictEqual(trustScore({ issuerBacked: 1, practical: 1, attestations: 1, evidenceQuality: 1, chainIntegrity: 1 }).score, 100);
console.log('trustScore tests passed');

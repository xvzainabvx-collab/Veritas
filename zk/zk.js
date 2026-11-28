const snarkjs = require('snarkjs'), { buildPoseidon } = require('circomlibjs'), fs = require('fs'), path = require('path');
const B = path.join(__dirname, 'build'); let P;
const vkey = () => JSON.parse(fs.readFileSync(path.join(B, 'vkey.json')));
async function commit(cgpaX100, salt) { P = P || await buildPoseidon(); return P.F.toString(P([BigInt(cgpaX100), BigInt(salt)])); }
async function prove(cgpaX100, salt, threshold) {
  const commitment = await commit(cgpaX100, salt);
  return snarkjs.groth16.fullProve({ cgpaX100: String(cgpaX100), salt: String(salt), threshold: String(threshold), commitment }, path.join(B, 'cgpa_js/cgpa.wasm'), path.join(B, 'cgpa.zkey'));
}
const verify = (proof, publicSignals) => snarkjs.groth16.verify(vkey(), publicSignals, proof);
module.exports = { commit, prove, verify };

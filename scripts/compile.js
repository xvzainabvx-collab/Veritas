const solc = require('solc'), fs = require('fs');
const src = fs.readFileSync('contracts/VeritasRegistry.sol', 'utf8');
const out = JSON.parse(solc.compile(JSON.stringify({ language: 'Solidity', sources: { 'V.sol': { content: src } }, settings: { optimizer: { enabled: true, runs: 200 }, outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } } } })));
(out.errors || []).forEach(e => console.log(e.severity, e.formattedMessage));
if (out.errors?.some(e => e.severity === 'error')) process.exit(1);
const c = out.contracts['V.sol'].VeritasRegistry; fs.mkdirSync('build', { recursive: true });
fs.writeFileSync('build/VeritasRegistry.json', JSON.stringify({ abi: c.abi, bytecode: '0x' + c.evm.bytecode.object }));
console.log('compiled OK, bytecode bytes:', c.evm.bytecode.object.length / 2);

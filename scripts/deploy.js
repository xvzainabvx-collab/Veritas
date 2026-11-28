// Real Fuji deployment. Needs DEPLOYER_PRIVATE_KEY funded with test AVAX (https://core.app/tools/testnet-faucet/)
const { ethers } = require('ethers'), a = require('../build/VeritasRegistry.json');
(async () => {
  if (!process.env.DEPLOYER_PRIVATE_KEY) { console.error('Set DEPLOYER_PRIVATE_KEY (Fuji test wallet).'); process.exit(1); }
  const p = new ethers.JsonRpcProvider('https://api.avax-test.network/ext/bc/C/rpc');
  if ((await p.getNetwork()).chainId !== 43113n) throw new Error('Not Fuji');
  const f = new ethers.ContractFactory(a.abi, a.bytecode, new ethers.Wallet(process.env.DEPLOYER_PRIVATE_KEY.trim().replace(/^(0x)?/, '0x'), p));
  const c = await f.deploy(); const r = await c.deploymentTransaction().wait();
  console.log('VERITAS_CONTRACT=' + await c.getAddress(), '\ntx: https://testnet.snowtrace.io/tx/' + r.hash);
})();

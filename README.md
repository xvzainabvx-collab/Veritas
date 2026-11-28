# VERITAS — Stop Claiming Skills. Start Proving Them.
## Live on Avalanche Fuji (C-Chain testnet)

- Contract: `0xaF8B9763823C59Ac995D69bEBB8Ab86732e26027`
- Explorer: https://testnet.snowtrace.io/address/0xaF8B9763823C59Ac995D69bEBB8Ab86732e26027
- Deploy transaction: https://testnet.snowtrace.io/tx/0xd71c5ddbe87586d82b5428bd709f61083a687c3fbe0790d843ed7baf20ea4a42
- Chain ID: 43113
- Source: `contracts/VeritasRegistry.sol`
VERITAS is an evidence-first skills identity demo. It combines public GitHub repository signals, a restricted Python practical challenge, human review, private-by-default skill claims, an evidence-strength score, an Avalanche C-Chain credential registry, and a Circom/Groth16 academic-threshold proof.

## What is implemented

| Feature | State |
|---|---|
| Student registration/login with scrypt password hashing and sessions | Implemented; local API workflow tested |
| Private skill claims and user-controlled public visibility | Implemented; local API workflow tested |
| GitHub repository metadata/language/tree/README analysis | Implemented; depends on GitHub API availability/rate limits |
| Restricted Python Two Sum challenge | Implemented; 6/6 reference solution tests pass |
| Mentor approval through administrator-granted roles | Implemented; local API workflow tested |
| Trust Evidence Score with missing-evidence handling | Implemented; unit tests pass |
| Recruiter requirement matching | Implemented; decision support only |
| Circom/Groth16 CGPA threshold proof | Circuit and generated proving artifacts included; requires npm dependencies |
| Solidity credential registry | Source and ABI/bytecode artifact included; in-process contract tests require npm dependencies |
| Avalanche Fuji deployment | Requires a funded test wallet and a configured RPC connection; not deployed by this source archive |
| Public credential lookup | Read-only contract verification is available when a deployed address is configured |

Not implemented: production-grade issuer onboarding, OCR, full employment/internship workflow, marketplace, production LLM assessment, multi-language coding sandbox, production identity proofing, and a deployed ZK verifier contract. Do not present these as completed features.

## Requirements

- Node.js 22.13 or newer (uses the built-in `node:sqlite` module)
- npm
- Python 3 on Linux/WSL2 for the restricted practical challenge runner
- An internet connection for npm dependencies and GitHub API requests
- Optional: an injected wallet such as Core or MetaMask for Fuji transactions

## Setup

```bash
npm ci
cp .env.example .env
```

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` to seed the first administrator. Keep `.env` private; never commit wallet keys or API tokens.

For the ZK flow, install dependencies first and then run:

```bash
npm run zk:setup
```

This script creates a local development Groth16 setup. It is **not** a production trusted setup. Production requires a properly conducted multi-party ceremony and independent circuit review.

Run checks:

```bash
npm run test:unit
npm run test:contract
npm run test:zk
npm run test:e2e
```

Start the app:

```bash
npm start
```

Open `http://localhost:4000`.

## Demo workflow

1. Create a student account on the landing page.
2. Submit a skill claim. A claim is private by default.
3. Add a public GitHub repository to attach automated repository signals.
4. Complete the Python Two Sum practical challenge.
5. Sign in as the seeded admin and grant a second account the `mentor` role using the issuer/mentor portal.
6. Sign in as that mentor, review the queue, and approve or reject a claim.
7. Make a claim public from the student identity panel.
8. Sign in with a recruiter account and compare public evidence against role requirements.
9. Configure and deploy the registry to Fuji to demonstrate real on-chain issuance and revocation.

## Avalanche Fuji deployment

The app uses Avalanche C-Chain only for credential transactions:

- Fuji chain ID: `43113`
- Fuji RPC: `https://api.avax-test.network/ext/bc/C/rpc`
- Explorer: `https://testnet.snowtrace.io/`

1. Create a dedicated Fuji test wallet and fund it with test AVAX.
2. Put its private key in `.env` as `DEPLOYER_PRIVATE_KEY`.
3. Run `npm run compile` and then `npm run deploy:fuji`.
4. Copy the printed contract address into `.env` as `VERITAS_CONTRACT`.
5. Restart the server. The deployment wallet is the contract owner; it must authorize issuer wallets with `setIssuer(address,true)`.

Never use a real wallet key in a public repository or frontend bundle. The deploy script sends a real Fuji transaction only when a key is supplied. No transaction hash is fabricated when deployment is unavailable.

## Security and accuracy notes

- Candidate claims are private by default; public profiles expose claim labels/statuses, not submitted evidence or repository URLs.
- Automated repository heuristics and practical test results are not formal qualifications.
- GitHub repository ownership does not establish individual authorship.
- A candidate-uploaded certificate is not issuer-verified merely because it was uploaded.
- Blockchain proves that a hash/record was written and remains in the registry; it does not prove the underlying claim is true.
- The Python runner applies an AST allow-list, process limits and network namespace isolation when available. This is a defensive demo runner, **not** a production sandbox. Production execution should use disposable containers or microVMs with seccomp, read-only filesystems, cgroups and no credentials.
- The ZK proof endpoint in this demo receives the private CGPA witness on the backend. The recruiter-facing verification receives only the proof and public signals. For production privacy, move proof generation to the candidate's device and bind the commitment to an issuer-signed credential.
- The included ZK setup is a development ceremony, not production-safe.
- Issuer and mentor accounts are granted by the seeded administrator; this is not equivalent to institutional identity verification.
- Rate limiting is in-memory and intended for a local demo, not horizontally scaled production.

## Troubleshooting

- If `npm ci` fails, verify Node/npm versions and network access to `registry.npmjs.org`.
- If `/api/zk/prove` reports missing dependencies/artifacts, run `npm ci` and `npm run zk:setup`.
- If the blockchain panel says the registry is not configured, deploy to Fuji and set `VERITAS_CONTRACT`.
- If GitHub analysis returns 403, wait for the unauthenticated rate limit to reset or configure `GITHUB_TOKEN`.
- If the practical challenge runner reports Python unavailable, install Python 3 and ensure `python3` is on the server PATH.

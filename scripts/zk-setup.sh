#!/bin/bash
# Compiles circuit, runs a LOCAL powers-of-tau + Groth16 setup (dev ceremony only), exports vkey + Solidity verifier.
set -e; cd "$(dirname "$0")/.."; B=zk/build; mkdir -p $B; S="npx snarkjs"
npx circom2 zk/cgpa.circom --r1cs --wasm --sym -l node_modules -o $B
$S powersoftau new bn128 12 $B/p0.ptau -v >/dev/null
$S powersoftau contribute $B/p0.ptau $B/p1.ptau --name=dev -e="$(head -c 32 /dev/urandom | base64)" >/dev/null
$S powersoftau prepare phase2 $B/p1.ptau $B/pot.ptau >/dev/null
$S groth16 setup $B/cgpa.r1cs $B/pot.ptau $B/c0.zkey >/dev/null
$S zkey contribute $B/c0.zkey $B/cgpa.zkey --name=dev -e="$(head -c 32 /dev/urandom | base64)" >/dev/null
$S zkey export verificationkey $B/cgpa.zkey $B/vkey.json
$S zkey export solidityverifier $B/cgpa.zkey contracts/CgpaVerifier.sol
rm -f $B/p0.ptau $B/p1.ptau $B/c0.zkey; echo "ZK setup OK"

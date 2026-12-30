// SKIN Day 2: ML-DSA-65 throwaway keypair + signed sample terms hash.
//
// Library: @noble/post-quantum (paulmillr, FIPS 204 ML-DSA), ml_dsa65.
// OKX's own xlayer-sdk JS package (xlayer-pqc) is not published on npm,
// so noble is the maintained JS route; the signature format is standard
// FIPS 204 pure ML-DSA (no context string, no prehash), which is what the
// X Layer precompile verifies.
//
// Run: npm i && node scripts/pq-sign.mjs
//
// The keypair is a THROWAWAY TEST KEY. The secret key is stored only in
// .keys/throwaway-test-creator.json (gitignored, mode 0600) and is never
// printed. Public outputs (public key, signature, message) are written to
// evidence/day2-signature.json for the live precompile check (eth_call,
// read-only, no transaction) described in evidence/day2-pq.md.
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { keccak_256 } from '@noble/hashes/sha3.js';
import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const keyPath = join(root, '.keys', 'throwaway-test-creator.json');
const outPath = join(root, 'evidence', 'day2-signature.json');

const hex = (b) => '0x' + Buffer.from(b).toString('hex');
const unhex = (h) => Uint8Array.from(Buffer.from(h.replace(/^0x/, ''), 'hex'));

// --- load or create throwaway test keypair ---
let keys;
if (existsSync(keyPath)) {
  const saved = JSON.parse(readFileSync(keyPath, 'utf8'));
  keys = { publicKey: unhex(saved.publicKey), secretKey: unhex(saved.secretKey) };
  console.log('loaded existing throwaway test key from .keys/ (secret not printed)');
} else {
  keys = ml_dsa65.keygen();
  mkdirSync(dirname(keyPath), { recursive: true });
  writeFileSync(keyPath, JSON.stringify({
    warning: 'THROWAWAY TEST KEY for SKIN Day 2 PQ prep. Never fund, never reuse in production.',
    publicKey: hex(keys.publicKey),
    secretKey: hex(keys.secretKey),
  }, null, 2) + '\n', { mode: 0o600 });
  chmodSync(keyPath, 0o600);
  console.log('generated new throwaway test keypair, secret saved to .keys/ (gitignored, 0600)');
}

// --- sample 32-byte terms hash ---
// In SkinVault.createLaunch the signed message is
//   termsHash = keccak256(abi.encode(creator, token, allocation, saleSupply,
//     tokensPerWei, coverageBps, maxSellBps, lockUntil, bond))
// Here we sign a stand-in 32-byte keccak hash of sample terms text; the
// precompile only sees 32 message bytes either way.
const sampleTerms = 'SKIN sample terms: coverageBps=5000 maxSellBps=1000 lockDays=7 bond=0.1 OKB';
const termsHash = keccak_256(new TextEncoder().encode(sampleTerms));

// --- sign + verify locally (pure ML-DSA, empty context, no prehash) ---
const signature = ml_dsa65.sign(termsHash, keys.secretKey);
const valid = ml_dsa65.verify(signature, termsHash, keys.publicKey);
const tampered = Uint8Array.from(signature); tampered[0] ^= 1;
const tamperedValid = ml_dsa65.verify(tampered, termsHash, keys.publicKey);

// --- packed precompile call input: pk(1952) || sig(3309) || message(32) ---
const packed = new Uint8Array(keys.publicKey.length + signature.length + termsHash.length);
packed.set(keys.publicKey, 0);
packed.set(signature, keys.publicKey.length);
packed.set(termsHash, keys.publicKey.length + signature.length);

console.log('publicKey bytes :', keys.publicKey.length, '(expect 1952)');
console.log('secretKey bytes :', keys.secretKey.length, '(expect 4032, never printed)');
console.log('signature bytes :', signature.length, '(expect 3309)');
console.log('message bytes   :', termsHash.length, '(32-byte terms hash)');
console.log('packed input    :', packed.length, 'bytes = 1952 + 3309 + 32');
console.log('termsHash       :', hex(termsHash));
console.log('pqKeyHash       :', hex(keccak_256(keys.publicKey)), '(keccak256(publicKey), the on-chain identity)');
console.log('local verify    :', valid);
console.log('tampered verify :', tamperedValid, '(must be false)');

if (keys.publicKey.length !== 1952 || signature.length !== 3309 || !valid || tamperedValid) {
  console.error('DAY2 PQ CHECK FAILED');
  process.exit(1);
}

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify({
  note: 'Public data only. Feed packedInput as eth_call data to the ML-DSA-65 precompile; expect 32-byte word = 1. See evidence/day2-pq.md.',
  precompile: '0x786c617965720000000000000000000000000100',
  sampleTerms,
  termsHash: hex(termsHash),
  publicKey: hex(keys.publicKey),
  signature: hex(signature),
  packedInput: hex(packed),
  packedLength: packed.length,
}, null, 2) + '\n');
console.log('wrote public signature bundle to evidence/day2-signature.json');
console.log('DAY2 PQ LOCAL CHECK PASSED');

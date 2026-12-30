// SKIN — live ML-DSA-65 precompile verification (READ-ONLY).
//
// Sends only eth_chainId / eth_blockNumber / eth_call. No transaction,
// no wallet, no private key, no gas, no spending — on testnet or mainnet.
//
// Input: evidence/day2-signature.json packedInput
//        = publicKey(1952) || signature(3309) || message(32) = 5293 bytes
// Precompile: 0x786c617965720000000000000000000000000100
// Expected: valid bundle -> 32-byte word 1; one flipped signature byte -> 0.
//
// RPC source (official OKX X Layer docs, checked 2026-12-30):
//   https://web3.okx.com/onchainos/dev-docs/xlayer/developer/rpc-endpoints/rpc-endpoints
//   Testnet chain 1952 (0x7a0): https://testrpc.xlayer.tech/terigon
//                               https://xlayertestrpc.okx.com/terigon (alt)
//   Mainnet chain 196  (0xc4):  https://rpc.xlayer.tech
//                               https://xlayerrpc.okx.com (alt)
//
// Run: node scripts/precompile-check.mjs [--no-write]
// Writes evidence/testnet-precompile.md unless --no-write is given.
// Mainnet is only checked (read-only) if testnet passes.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const bundle = JSON.parse(readFileSync(join(root, 'evidence/day2-signature.json'), 'utf8'));

const PRECOMPILE = '0x786c617965720000000000000000000000000100';
const PK_LEN = 1952, SIG_LEN = 3309, MSG_LEN = 32;
const FLIP_OFFSET = PK_LEN + 1000; // inside signature region 1952..5260 inclusive

if (bundle.precompile?.toLowerCase() !== PRECOMPILE) throw new Error('precompile mismatch in bundle');
const packedHex = bundle.packedInput.toLowerCase();
if (!/^0x[0-9a-f]+$/.test(packedHex)) throw new Error('packedInput is not hex');
const packed = Buffer.from(packedHex.slice(2), 'hex');
if (packed.length !== PK_LEN + SIG_LEN + MSG_LEN) throw new Error(`packed length ${packed.length}, expect 5293`);
if (bundle.packedLength !== packed.length) throw new Error('packedLength field mismatch');

const tampered = Buffer.from(packed);
const origByte = tampered[FLIP_OFFSET];
tampered[FLIP_OFFSET] ^= 0x01;
const tamperedHex = '0x' + tampered.toString('hex');

const truncate = (h) => `${h.slice(0, 66)}…${h.slice(-64)} (${(h.length - 2) / 2} bytes)`;
const now = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

let rpcId = 0;
async function rpc(url, method, params) {
  const startedAt = now();
  const t0 = Date.now();
  let httpStatus = null, body = null, error = null;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method, params }),
      signal: AbortSignal.timeout(30_000),
    });
    httpStatus = res.status;
    body = await res.json().catch(async () => ({ raw: await res.text().catch(() => '') }));
    if (body?.error) error = body.error;
  } catch (e) {
    error = { message: String(e?.cause?.message || e?.message || e) };
  }
  return { method, startedAt, ms: Date.now() - t0, httpStatus, result: body?.result ?? null, error };
}

const WORD_1 = '0x' + '0'.repeat(63) + '1';
const WORD_0 = '0x' + '0'.repeat(64);

async function checkNetwork({ label, expectedChain, rpcs }) {
  const attempts = [];
  for (const url of rpcs) {
    const chain = await rpc(url, 'eth_chainId', []);
    const chainDec = chain.result ? parseInt(chain.result, 16) : null;
    const attempt = { label, url, chain, chainDec, block: null, valid: null, tamperedCall: null, pass: false };
    attempts.push(attempt);
    if (chainDec !== expectedChain) continue; // wrong/dead RPC -> try official alternative
    attempt.block = await rpc(url, 'eth_blockNumber', []);
    attempt.valid = await rpc(url, 'eth_call', [{ to: PRECOMPILE, data: packedHex }, 'latest']);
    attempt.tamperedCall = await rpc(url, 'eth_call', [{ to: PRECOMPILE, data: tamperedHex }, 'latest']);
    attempt.pass =
      attempt.valid.result?.toLowerCase() === WORD_1 &&
      attempt.tamperedCall.result?.toLowerCase() === WORD_0;
    return { attempts, chosen: attempt, pass: attempt.pass };
  }
  return { attempts, chosen: null, pass: false };
}

const startedAt = now();
console.log(`SKIN precompile check (READ-ONLY eth_call) started ${startedAt}`);
console.log('precompile   :', PRECOMPILE);
console.log('packedInput  :', truncate(packedHex));
console.log(`tamper       : byte offset ${FLIP_OFFSET} (signature region ${PK_LEN}..${PK_LEN + SIG_LEN - 1}), ` +
  `0x${origByte.toString(16).padStart(2, '0')} -> 0x${tampered[FLIP_OFFSET].toString(16).padStart(2, '0')} (XOR 0x01)`);

const testnet = await checkNetwork({
  label: 'X Layer testnet', expectedChain: 1952,
  rpcs: ['https://testrpc.xlayer.tech/terigon', 'https://xlayertestrpc.okx.com/terigon'],
});
for (const a of testnet.attempts) {
  console.log(`\n[${a.label}] ${a.url}`);
  console.log(`  eth_chainId  ${a.chain.startedAt} -> ${a.chain.result} (${a.chainDec}) http=${a.chain.httpStatus} ${a.chain.ms}ms` +
    (a.chain.error ? ` error=${JSON.stringify(a.chain.error)}` : ''));
  if (a.block) console.log(`  eth_blockNumber ${a.block.startedAt} -> ${a.block.result} (${a.block.result ? parseInt(a.block.result, 16) : null})`);
  if (a.valid) console.log(`  eth_call valid    ${a.valid.startedAt} -> ${a.valid.result}` +
    (a.valid.error ? ` error=${JSON.stringify(a.valid.error)}` : ''));
  if (a.tamperedCall) console.log(`  eth_call tampered ${a.tamperedCall.startedAt} -> ${a.tamperedCall.result}` +
    (a.tamperedCall.error ? ` error=${JSON.stringify(a.tamperedCall.error)}` : ''));
}
console.log(`\nTESTNET: ${testnet.pass ? 'PASS (valid=1, tampered=0)' : 'FAIL'}`);

let mainnet = null;
if (testnet.pass) {
  mainnet = await checkNetwork({
    label: 'X Layer mainnet (READ-ONLY)', expectedChain: 196,
    rpcs: ['https://rpc.xlayer.tech', 'https://xlayerrpc.okx.com'],
  });
  for (const a of mainnet.attempts) {
    console.log(`\n[${a.label}] ${a.url}`);
    console.log(`  eth_chainId  ${a.chain.startedAt} -> ${a.chain.result} (${a.chainDec}) http=${a.chain.httpStatus} ${a.chain.ms}ms` +
      (a.chain.error ? ` error=${JSON.stringify(a.chain.error)}` : ''));
    if (a.block) console.log(`  eth_blockNumber ${a.block.startedAt} -> ${a.block.result} (${a.block.result ? parseInt(a.block.result, 16) : null})`);
    if (a.valid) console.log(`  eth_call valid    ${a.valid.startedAt} -> ${a.valid.result}` +
      (a.valid.error ? ` error=${JSON.stringify(a.valid.error)}` : ''));
    if (a.tamperedCall) console.log(`  eth_call tampered ${a.tamperedCall.startedAt} -> ${a.tamperedCall.result}` +
      (a.tamperedCall.error ? ` error=${JSON.stringify(a.tamperedCall.error)}` : ''));
  }
  console.log(`\nMAINNET READ-ONLY: ${mainnet.pass ? 'PASS (valid=1, tampered=0)' : 'FAIL'}`);
} else {
  console.log('MAINNET: skipped (testnet did not pass)');
}
const finishedAt = now();

// ---- evidence file ----
function attemptMd(net, expectedChain) {
  if (!net) return '_Not run._\n';
  let s = '';
  for (const a of net.attempts) {
    s += `- RPC \`${a.url}\`\n`;
    s += `  - \`eth_chainId\` at ${a.chain.startedAt} → \`${a.chain.result}\` (${a.chainDec}, expected ${expectedChain} = 0x${expectedChain.toString(16)}), HTTP ${a.chain.httpStatus}, ${a.chain.ms} ms` +
      (a.chain.error ? `, error \`${JSON.stringify(a.chain.error)}\`` : '') + '\n';
    if (a.block) s += `  - \`eth_blockNumber\` at ${a.block.startedAt} → \`${a.block.result}\` (${a.block.result ? parseInt(a.block.result, 16) : 'n/a'})\n`;
    if (a.valid) s += `  - \`eth_call\` valid bundle at ${a.valid.startedAt} → \`${a.valid.result}\`` +
      (a.valid.error ? ` error \`${JSON.stringify(a.valid.error)}\`` : '') + ' (expected 32-byte word `1`)\n';
    if (a.tamperedCall) s += `  - \`eth_call\` tampered bundle at ${a.tamperedCall.startedAt} → \`${a.tamperedCall.result}\`` +
      (a.tamperedCall.error ? ` error \`${JSON.stringify(a.tamperedCall.error)}\`` : '') + ' (expected 32-byte word `0`)\n';
  }
  return s;
}

const md = `# Live ML-DSA-65 precompile verification — testnet + mainnet read-only

Run: ${startedAt} → ${finishedAt} (UTC). Script: \`scripts/precompile-check.mjs\`
(\`node scripts/precompile-check.mjs\` re-runs and rewrites this file).

**READ-ONLY ONLY.** Methods used: \`eth_chainId\`, \`eth_blockNumber\`,
\`eth_call\`. No transaction was sent on testnet or mainnet, no wallet or
private key was used, no gas was spent, nothing was deployed.

## RPC source
Official OKX X Layer docs — RPC endpoints:
https://web3.okx.com/onchainos/dev-docs/xlayer/developer/rpc-endpoints/rpc-endpoints
(checked 2026-12-30; same list in okx/xlayer-docs on GitHub).

- Testnet (chain 1952, 0x7a0): \`https://testrpc.xlayer.tech/terigon\`,
  alternative \`https://xlayertestrpc.okx.com/terigon\`.
  Note: \`https://testnet.xlayer.tech\` (suggested in day2-pq.md) is NOT the
  documented RPC host; the documented host is \`testrpc.xlayer.tech/terigon\`.
- Mainnet (chain 196, 0xc4): \`https://rpc.xlayer.tech\`,
  alternative \`https://xlayerrpc.okx.com\`.

## Method
- Precompile: \`${PRECOMPILE}\` (ML-DSA-65 verify).
- Input: \`packedInput\` from \`evidence/day2-signature.json\` =
  publicKey(1952) || signature(3309) || message(32) = 5293 bytes, sent as
  \`eth_call\` data with no function selector / length prefixes / padding —
  exactly what \`SkinVault.verifyPQ\` staticcalls.
- packedInput (truncated): \`${truncate(packedHex)}\`
- termsHash (message): \`${bundle.termsHash}\`
- Tamper control: flip one signature byte at packed offset ${FLIP_OFFSET}
  (signature region 1952..5260), 0x${origByte.toString(16).padStart(2, '0')} → 0x${tampered[FLIP_OFFSET].toString(16).padStart(2, '0')} (XOR 0x01);
  tampered input (truncated; flipped byte is mid-input, so truncated
  head/tail match the valid bundle): \`${truncate(tamperedHex)}\`
- Expected: valid → \`${WORD_1}\`; tampered → \`${WORD_0}\`.

## X Layer testnet (chain 1952) — ${testnet.pass ? 'PASS ✅' : 'FAIL ❌'}
${attemptMd(testnet, 1952)}
## X Layer mainnet (chain 196) — READ-ONLY — ${mainnet ? (mainnet.pass ? 'PASS ✅' : 'FAIL ❌') : 'SKIPPED (testnet did not pass)'}
${mainnet ? attemptMd(mainnet, 196) : '_Not run: mainnet read-only check only runs after a testnet pass._\n'}
## Verdict
- Testnet: **${testnet.pass ? 'PASS' : 'FAIL'}** — valid bundle returns 1, tampered returns 0${testnet.pass ? '' : ' (see exact results above)'}.
- Mainnet (read-only eth_call, no transaction): **${mainnet ? (mainnet.pass ? 'PASS' : 'FAIL') : 'SKIPPED'}**${mainnet?.pass ? ' — the ML-DSA-65 precompile verifies the noble FIPS 204 signature live on X Layer mainnet, and rejects the tampered one.' : ''}

This closes the Day 2 live-precompile step: the packed format in
\`SkinVault.verifyPQ\` matches the live precompile. It does not deploy
anything; mainnet deployment still needs explicit user approval + gas.
`;

if (!process.argv.includes('--no-write')) {
  writeFileSync(join(root, 'evidence/testnet-precompile.md'), md);
  console.log('\nwrote evidence/testnet-precompile.md');
}
console.log(`finished ${finishedAt}`);
process.exit(testnet.pass && (!mainnet || mainnet.pass) ? 0 : 1);

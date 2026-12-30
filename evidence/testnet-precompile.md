# Live ML-DSA-65 precompile verification — testnet + mainnet read-only

Run: 2026-12-30T15:18:43Z → 2026-12-30T15:19:12Z (UTC). Script: `scripts/precompile-check.mjs`
(`node scripts/precompile-check.mjs` re-runs and rewrites this file).

**READ-ONLY ONLY.** Methods used: `eth_chainId`, `eth_blockNumber`,
`eth_call`. No transaction was sent on testnet or mainnet, no wallet or
private key was used, no gas was spent, nothing was deployed.

## RPC source
Official OKX X Layer docs — RPC endpoints:
https://web3.okx.com/onchainos/dev-docs/xlayer/developer/rpc-endpoints/rpc-endpoints
(checked 2026-12-30; same list in okx/xlayer-docs on GitHub).

- Testnet (chain 1952, 0x7a0): `https://testrpc.xlayer.tech/terigon`,
  alternative `https://xlayertestrpc.okx.com/terigon`.
  Note: `https://testnet.xlayer.tech` (suggested in day2-pq.md) is NOT the
  documented RPC host; the documented host is `testrpc.xlayer.tech/terigon`.
- Mainnet (chain 196, 0xc4): `https://rpc.xlayer.tech`,
  alternative `https://xlayerrpc.okx.com`.

## Method
- Precompile: `0x786c617965720000000000000000000000000100` (ML-DSA-65 verify).
- Input: `packedInput` from `evidence/day2-signature.json` =
  publicKey(1952) || signature(3309) || message(32) = 5293 bytes, sent as
  `eth_call` data with no function selector / length prefixes / padding —
  exactly what `SkinVault.verifyPQ` staticcalls.
- packedInput (truncated): `0x3670ec0988ca0e5d53f6b3792addfab51b5860e06ed4b8f3256419fcf1eae833…beb337e2b79947085c158b8fac078052fab315cc7e4a45315dcc7b4ccf3fd3d3 (5293 bytes)`
- termsHash (message): `0xbeb337e2b79947085c158b8fac078052fab315cc7e4a45315dcc7b4ccf3fd3d3`
- Tamper control: flip one signature byte at packed offset 2952
  (signature region 1952..5260), 0xf9 → 0xf8 (XOR 0x01);
  tampered input (truncated; flipped byte is mid-input, so truncated
  head/tail match the valid bundle): `0x3670ec0988ca0e5d53f6b3792addfab51b5860e06ed4b8f3256419fcf1eae833…beb337e2b79947085c158b8fac078052fab315cc7e4a45315dcc7b4ccf3fd3d3 (5293 bytes)`
- Expected: valid → `0x0000000000000000000000000000000000000000000000000000000000000001`; tampered → `0x0000000000000000000000000000000000000000000000000000000000000000`.

## X Layer testnet (chain 1952) — PASS ✅
- RPC `https://testrpc.xlayer.tech/terigon`
  - `eth_chainId` at 2026-12-30T15:18:43Z → `0x7a0` (1952, expected 1952 = 0x7a0), HTTP 200, 25186 ms
  - `eth_blockNumber` at 2026-12-30T15:19:08Z → `0x2fdc398` (50185112)
  - `eth_call` valid bundle at 2026-12-30T15:19:09Z → `0x0000000000000000000000000000000000000000000000000000000000000001` (expected 32-byte word `1`)
  - `eth_call` tampered bundle at 2026-12-30T15:19:09Z → `0x0000000000000000000000000000000000000000000000000000000000000000` (expected 32-byte word `0`)

## X Layer mainnet (chain 196) — READ-ONLY — PASS ✅
- RPC `https://rpc.xlayer.tech`
  - `eth_chainId` at 2026-12-30T15:19:09Z → `0xc4` (196, expected 196 = 0xc4), HTTP 200, 958 ms
  - `eth_blockNumber` at 2026-12-30T15:19:10Z → `0x4c2cb63` (79874915)
  - `eth_call` valid bundle at 2026-12-30T15:19:11Z → `0x0000000000000000000000000000000000000000000000000000000000000001` (expected 32-byte word `1`)
  - `eth_call` tampered bundle at 2026-12-30T15:19:11Z → `0x0000000000000000000000000000000000000000000000000000000000000000` (expected 32-byte word `0`)

## Verdict
- Testnet: **PASS** — valid bundle returns 1, tampered returns 0.
- Mainnet (read-only eth_call, no transaction): **PASS** — the ML-DSA-65 precompile verifies the noble FIPS 204 signature live on X Layer mainnet, and rejects the tampered one.

This closes the Day 2 live-precompile step: the packed format in
`SkinVault.verifyPQ` matches the live precompile. It does not deploy
anything; mainnet deployment still needs explicit user approval + gas.

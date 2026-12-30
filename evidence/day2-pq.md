# Day 2 PQ prep — ML-DSA-65 signing (local only, 2026-12-30)

No deployment, no transaction, no money spent. Local keygen/sign/verify only.

## Library chosen
- **`@noble/post-quantum` v0.8.2** (paulmillr/noble-post-quantum), `ml_dsa65`
  from `@noble/post-quantum/ml-dsa.js` — maintained, auditable JS
  implementation of FIPS 204 ML-DSA. Plus `@noble/hashes` v2.5.1 for
  keccak-256 (the terms hash).
- Why not OKX's SDK: OKX's `xlayer-sdk` JS package (`xlayer-pqc`) is not
  published on npm (404) and its README still describes the precompiles as
  testnet-only, even though the ML-DSA-65 precompile is reported live on
  X Layer mainnet since 23–24 Dec 2026 (activation block 79,227,000).
  Noble produces standard FIPS 204 signatures, which is what the
  precompile verifies, so it is the usable route today.
- Caveat: noble-post-quantum states it has not been independently audited.
  Fine for a hackathon test key; re-evaluate before holding real value.

## What was run
`npm i && node scripts/pq-sign.mjs` — passed twice (fresh keygen, then
key reuse from `.keys/`):

```
publicKey bytes : 1952 (expect 1952)
secretKey bytes : 4032 (expect 4032, never printed)
signature bytes : 3309 (expect 3309)
message bytes   : 32 (32-byte terms hash)
packed input    : 5293 bytes = 1952 + 3309 + 32
termsHash       : 0xbeb337e2b79947085c158b8fac078052fab315cc7e4a45315dcc7b4ccf3fd3d3
pqKeyHash       : 0xe87b67ad88a5774e11acc8c52827b6d714a49b6e27158e1028354465df3ff1fb
local verify    : true
tampered verify : false (must be false)
DAY2 PQ LOCAL CHECK PASSED
```

(Signature bytes differ between runs because noble uses hedged signing
randomness by default; every produced signature verifies. Pass
`{ extraEntropy: false }` to `sign` if a deterministic signature is ever
needed for reproducibility.)

## Key handling
- Throwaway test keypair only. Secret key lives solely in
  `.keys/throwaway-test-creator.json` (mode 0600), `.keys/` and
  `node_modules/` are in `.gitignore`. The secret is never printed.
- Public bundle (public key, signature, terms hash, packed input) is in
  `evidence/day2-signature.json` — safe to share, contains no secret.

## How the packed precompile call is formed
SkinVault signs the 32-byte `termsHash`:
`keccak256(abi.encode(creator, token, allocation, saleSupply, tokensPerWei,
coverageBps, maxSellBps, lockUntil, bond))`.
The sample script signs a stand-in 32-byte keccak hash of sample terms text;
the precompile only sees 32 message bytes either way.

Precompile `0x786c617965720000000000000000000000000100` input is packed
bytes, no function selector, no length prefixes, no padding:

```
publicKey (1952) || signature (3309) || message (32)  =  5293 bytes
```

Output is a 32-byte word: `1` = valid, `0` = invalid (including wrong
input length). Solidity side already matches:
`MLDSA65_PRECOMPILE.staticcall(abi.encodePacked(publicKey, signature, messageHash))`
in `SkinVault.verifyPQ`, with length guards 1952/3309.

Signing must be **pure ML-DSA with empty context and no prehash** — a
context string or HashML-DSA signature will not verify on the precompile.
Noble's default `ml_dsa65.sign(msg, secretKey)` is exactly that.

## Exact next step: live precompile verification (read-only, free)
Send `packedInput` from `evidence/day2-signature.json` as `eth_call` data
to the precompile — no transaction, no gas, no wallet needed:

```bash
# X Layer testnet first (chain 1952), then mainnet (chain 196)
curl -s https://testnet.xlayer.tech -H 'content-type: application/json' -d "{
  \"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"eth_call\",
  \"params\":[{\"to\":\"0x786c617965720000000000000000000000000100\",
              \"data\":\"$(node -p "require('./evidence/day2-signature.json').packedInput")\"},
             \"latest\"]}"
# expect result 0x000...001 ; flip one signature byte and expect 0x000...000
```

Repeat against mainnet RPC `https://rpc.xlayer.tech`. If mainnet returns
`1` for the valid bundle and `0` for the tampered one, Day 2 is fully
closed and Day 4 deploy can set `pqRequired=true` with confidence.
This step was intentionally NOT run in this prep task (no network calls
to chain RPCs were authorized beyond local verification).

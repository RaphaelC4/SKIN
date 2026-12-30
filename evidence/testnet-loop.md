# SKIN testnet loop — BLOCKED on faucet funding

Updated: 2026-12-30T15:20:28.807Z

## Network (testnet only)
- RPC: https://testrpc.xlayer.tech/terigon (official docs: testrpc.xlayer.tech/terigon, chain 1952)
- eth_chainId: 1952 (0x7a0), block 50185188, gasPrice 20000001 wei

## ML-DSA-65 precompile read-only check (eth_call, no tx)
- Precompile: 0x786c617965720000000000000000000000000100, packed input 5293 bytes (pk1952||sig3309||msg32)
- Valid signature result: 0x0000000000000000000000000000000000000000000000000000000000000001 (expect ...01)
- Tampered signature result: 0x0000000000000000000000000000000000000000000000000000000000000000 (expect ...00)
- pqRequired decision: **true** (true only because precompile verified live on testnet)

## Throwaway testnet wallets (keys in .keys/testnet-wallets.json, 0600, never printed)
- Creator: 0x6Cd5e07D7d67fa6C2dbdff60B1A13d2e20AE040a — 0 test OKB
- Buyer:   0xCDb63Ac149a0492075a0aEF67CEb8467d9128bB7 — 0 test OKB
- Needed: creator >= 0.04 OKB (0.01 bond + gas + optional buyer top-up), buyer >= 0.025 OKB (0.02 buy + gas). One 0.2 OKB faucet claim to the creator covers everything; script tops buyer up from creator.

## BLOCKED: insufficient test OKB — deploy leg stopped cleanly, no tx sent by this run (except any top-up above)
- Official faucet: https://web3.okx.com/xlayer/faucet (claim page: https://web3.okx.com/xlayer/faucet/xlayerfaucet)
- Official docs (okx/xlayer-docs, get-testnet-okb-from-faucet): max 0.2 OKB per user per day; head to faucet, click Get for "Get OKB from X Layer testnet", input wallet address, click "Get 0.2 OKB".
- Why not claimed programmatically: the faucet is a JS web app (OKX Wallet); no documented public API/form endpoint was found, and OKX faucet pages require connecting an OKX Wallet / completing claim tasks in a browser (human step). No captcha/account bypass attempted, no user credentials used.
- Human action: claim 0.2 test OKB to creator 0x6Cd5e07D7d67fa6C2dbdff60B1A13d2e20AE040a (that alone suffices), then re-run: node scripts/testnet-loop.mjs
- Amounts: bond 0.01 + buy 0.02 OKB; gas at 20000001 wei is negligible (~0.0001 OKB total estimated).

## Pre-funding verification done 2026-12-30 (no tx sent)
- Compile: solc 0.8.26 viaIR, 0 errors. SkinVault 6242 bytes, MockToken
  (contracts/MockToken.sol, added for this loop) 2014 bytes.
  `node scripts/compile.mjs` OK; `node test/skin-logic.test.mjs` 11/11.
- Dry-run of exact createLaunch signing path (creator address above, dummy
  token 0x0000000000000000000000000000000000001234, allocation/saleSupply
  1 SKINT, tokensPerWei 1, coverageBps 5000, maxSellBps 1000, bond 0.01 OKB):
  termsHash 0x794bea024bb3b6d8c05db2fe12b7e00d0e437b158be1091b0670eef516a9c888,
  local ML-DSA verify true, pqKeyHash
  0xe87b67ad88a5774e11acc8c52827b6d714a49b6e27158e1028354465df3ff1fb,
  live testnet precompile eth_call returned ...01. Signing path proven;
  only funding blocks the deploy loop.
- Loop script ready: scripts/testnet-loop.mjs (viem + solc added to
  package.json). Fund creator, re-run it, it does deploy -> PQ createLaunch
  -> buy 0.02 (full capacity) -> near-miss exactly at floor 7.2 SKINT
  (termsBroken false, slash tx reverts) -> dump to 7.1 (termsBroken true)
  -> slash -> claim (expect 0.01 OKB = 50% of contribution) ->
  historyOf rugged=1, recording every tx hash in this file.
- No mainnet transaction, no GitHub push, no submission. Testnet only.

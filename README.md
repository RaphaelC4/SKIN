# SKIN

**Put money where your mouth is.**

X Layer × Pump.fun Post-Quantum Season. Closes 2027-01-06 23:59 UTC.
100K USDT split 70K / 20K / 10K. Working X Layer mainnet build required.

## Problem
Pump.fun creators dump on buyers in seconds, then reset identity with a
fresh wallet. 599-coin sample (6 Dec 2026): 84% of creators who bought at
launch sold everything within 10 minutes. CATFI: creators sold 54% of
supply at once, ~200 investors lost ~$673k.

## Product
Creator locks a money bond + allocation on X Layer, ML-DSA-65-signs the
launch terms (precompile `0x786c617965720000000000000000000000000100`,
packed pk1952||sig3309||message). Buys are capacity-capped so the stated
coverage % is backed by real bond money. Break terms inside the window
(side-balance drop beyond maxSellBps, or voluntary break) and anyone can
slash: bond pays buyers pro-rata automatically, soulbound PQ identity
marked RUGGED forever. Survive the window: bond returns, identity marked
SURVIVED. History follows the PQ key, not the wallet. No reset.

## Two buyers, one rug (CATFI replay)
| Buyer | Put in | Plain | Bonded at 50% coverage |
|---|---|---|---|
| A | $1,000 | ~$0 | $500 back automatically |

## Judge path (90 seconds, once deployed)
1. Open the site, press "Rug it": launch -> buy -> creator dumps -> slash
   -> buyer paid, badge marked RUGGED. Hashes listed.
2. Read `contracts/SkinVault.sol`: `createLaunch`, `buy` (capacity cap),
   `termsBroken`, `slash`, `claim`, `finalizeSurvived`, `historyOf`.
3. Run `node test/skin-logic.test.mjs` — 11/11.

## Honest limits
- Bond covers a stated % of buyer money, never silently 100%.
- Creator side-wallets bought separately are not locked; the registered
  wallet's balance drop is the observable break trigger.
- A bond proves money at risk, not that a coin is good or will profit.
- Not deployed yet. Live precompile verified testnet + mainnet read-only
  (see below); testnet loop blocked only on faucet test OKB; mainnet loop
  happens with the user present (their standing instruction).

## Status 2026-12-30 (Day 1)
SkinVault.sol written and compiled (solc 0.8.26, viaIR, 6242-byte bytecode).
JS economics mirror 11/11 (capacity, pro-rata payout cap, near-miss quiet,
dump triggers, after-window quiet). Foundry tests written, not run (no
forge in VM). See PLAN.md for the 7-day sprint.

## Status Day 2 (local PQ, 2026-12-30)
ML-DSA-65 keypair + signed sample terms hash with `@noble/post-quantum`
v0.8.2 (OKX xlayer-pqc not on npm; noble not independently audited — noted).
Local verify true, tampered signature false. Lengths exact: pk 1952,
sig 3309, packed precompile input 5293 bytes. Evidence in
`evidence/day2-pq.md` + `evidence/day2-signature.json`; script
`scripts/pq-sign.mjs`.

## Status Day 2b/3 — live precompile + UI + testnet loop prep (2026-12-30)
- **Live precompile PASS, testnet and mainnet read-only.** Official testnet
  RPC `https://testrpc.xlayer.tech/terigon` (chain 1952), mainnet
  `https://rpc.xlayer.tech` (chain 196). Valid bundle `eth_call` → `...01`,
  tampered → `...00` on both. No transaction sent anywhere. Evidence:
  `evidence/testnet-precompile.md`; rerun `node scripts/precompile-check.mjs`.
  Deploy can use `pqRequired=true`.
- **Mobile UI done:** `ui/index.html`, self-contained, demo states
  launch→buy→dump→slash→paid+RUGGED, two-buyer table, CATFI verified stats
  with discrepancy note, labelled demo/not-mainnet, no fake hashes.
- **Testnet loop ready, BLOCKED on faucet funding only.** Throwaway wallets
  created (keys in `.keys/`, gitignored); exact createLaunch signing path
  dry-run verified against live testnet precompile. Official faucet
  (web3.okx.com/xlayer/faucet, 0.2 test OKB/day) needs a human browser
  claim — no captcha/account bypass attempted. Claim 0.2 test OKB to
  creator `0x6Cd5e07D7d67fa6C2dbdff60B1A13d2e20AE040a`, then
  `node scripts/testnet-loop.mjs` runs deploy→PQ launch→buy→near-miss
  quiet→dump→slash→claim 50%→history RUGGED, recording all hashes in
  `evidence/testnet-loop.md`.
- CATFI verification note: `evidence/catfi-verified.md` (~200 counted
  investors appellate vs 256 initial; won figures primary).

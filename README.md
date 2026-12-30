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
- Live on X Layer testnet (full loop PASS, see below); not on mainnet yet.
  Mainnet loop happens with the user present (their standing instruction).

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
- **Testnet loop PASS (2026-12-30).** SkinVault `0x685abe606e701c4bb2c98ce04bbb700a695165e2`
  deployed pqRequired=true on X Layer testnet; PQ-signed launch (bond
  0.01 OKB, 50% coverage), buyer filled capacity 0.02, near-miss at floor
  stayed quiet (slash reverted on-chain), dump beyond maxSell triggered
  slash, buyer claimed exactly 0.01 OKB (50%), history launches=1
  rugged=1. All hashes in `evidence/testnet-loop.md`; rerun
  `node scripts/testnet-loop.mjs`.
- **Creator Passport PASS (2026-12-30).** Same PQ identity launched a
  second coin on the same vault, did not dump, survived the window:
  historyOf = 2 launches, 1 rugged, 1 survived. UI passport section reads
  history/outcomes live from testnet RPC with verified fallback. Price:
  BOTH sources — OKX DEX Market API primary (serverless `api/price.js`,
  HMAC-signed, keys from hosting env only), CoinMarketCap DEX fallback
  (free key optional, keyless otherwise), source labelled in UI, honest
  "not listed yet" when neither has a price. Enable OKX: create a free
  OKX Developer Portal API key, set OKX_API_KEY / OKX_SECRET_KEY /
  OKX_PASSPHRASE (and optional CMC_API_KEY) as hosting env vars — see
  `.env.example`. Evidence: `evidence/passport.md`; rerun
  `node scripts/passport-loop.mjs`.
- CATFI verification note: `evidence/catfi-verified.md` (~200 counted
  investors appellate vs 256 initial; won figures primary).

# SKIN

**Put money where your mouth is.**

X Layer × Pump.fun Post-Quantum Season. Closes 2027-01-06 23:59 UTC.
100K USDT split 70K / 20K / 10K. Working X Layer mainnet build required.

## Judge evidence (90 seconds) — X Layer TESTNET, mainnet pending
SkinVault: [0x685abe606e701c4bb2c98ce04bbb700a695165e2](https://www.okx.com/web3/explorer/xlayer-test/address/0x685abe606e701c4bb2c98ce04bbb700a695165e2) (pqRequired=true)
- Deploy SkinVault (pqRequired=true): [0x685ccf73…](https://www.okx.com/web3/explorer/xlayer-test/tx/0x685ccf7395ca1627d7430ff3ccf052432b83d9c71f2603976b150f9af5b9ef03)
- PQ-signed launch #1 (bond 0.01 OKB, 50%): [0xd6d7158f…](https://www.okx.com/web3/explorer/xlayer-test/tx/0xd6d7158f1b6ef7da2f61fcf80898768691a0eef4f8180853e337623f65be9276)
- Buyer buys 0.02 (fills capacity): [0x548fd786…](https://www.okx.com/web3/explorer/xlayer-test/tx/0x548fd7863543ed73c9249741d7a13597abdfe9909e5a7f80e1f1e3664531b16a)
- Near-miss: slash at floor REVERTED: [0x2c2af484…](https://www.okx.com/web3/explorer/xlayer-test/tx/0x2c2af484184aefb63d47e31e7d98d6d106898948822744d23232489f0c8d0834)
- Creator dumps below floor: [0x305086ce…](https://www.okx.com/web3/explorer/xlayer-test/tx/0x305086ce530e992e72846ee80ddcdec38bcaadad3363a1f970a7dce58c85af17)
- Slash: [0x64e3a546…](https://www.okx.com/web3/explorer/xlayer-test/tx/0x64e3a5463cdd37473e56cb4c31ad28110d4f2501e1a08d8cd936ca0dae532713)
- Buyer claims exactly 0.01 (50%): [0x2ce089ec…](https://www.okx.com/web3/explorer/xlayer-test/tx/0x2ce089ece0eed61eadeacf6da937ef63930e23ed1667068bcf56e8a3429a5240)
- Launch #2, same identity: [0x2f32ef0c…](https://www.okx.com/web3/explorer/xlayer-test/tx/0x2f32ef0cd592a8a817b887545629e993c16963ccbea2584a7559ce92de4c1321)
- Launch #2 SURVIVED: [0x2e73251b…](https://www.okx.com/web3/explorer/xlayer-test/tx/0x2e73251bd2fbb3fb449a6ed73da8033147d2c4c43e3cc2ef9a41b4686db63d20)
Result: historyOf = 2 launches, 1 rugged, 1 survived. Mainnet loop next,
with the founder present — hashes will replace these at the top.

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
SURVIVED. History follows the PQ key, not the wallet. A new identity
starts from zero trust — no history, no survived launches; trust must be
earned again, and buyers can see a blank passport for what it is. The
badge itself is soulbound (non-transferable).

## Two buyers, one rug (CATFI replay)
| Buyer | Put in | Plain | Bonded at 50% coverage |
|---|---|---|---|
| A | $1,000 | ~$0 | $500 back automatically |

## Coverage formula (exact)
- Capacity (max buyer inflow) = bond / coverage%. Bond 0.01 OKB at 50%
  => at most 0.02 OKB of buys accepted. Creator tops up bond to sell more.
- Payout per buyer = bond x (their contribution / total bought), capped
  at their contribution.
- Coverage is a % of money paid in through SKIN at buy time — NOT current
  price or gains. Coin goes 10x then rugs: bond still repays 50% of the
  original buys, not 50% of peak value.
| Bond | Coverage | Max buys | You buy | Rug payout to you |
|---|---|---|---|---|
| 0.01 OKB | 50% | 0.02 OKB | 0.02 OKB | 0.01 OKB |
| $500 | 50% | $1,000 | $200 of $1,000 total | $100 |

## Commercialization
Creators pay a small fee / % of bond for a bonded launch; buyers go where
protection exists. Every launch brings its own buyers — growth rides on
creators, not on begging users one by one.

## Users & Agents
Two doors, same bond: people use the launch page, agents read the
contract. Both see the same money at risk.

### Real users
**Creator:** connect OKX Wallet on X Layer, create the coin, choose bond
size + coverage % + lock window. A post-quantum identity is generated
in-browser and the creator ML-DSA-65-signs the launch terms — "you
signed it, you cannot deny it." Bond + allocation lock in SkinVault and
the launch goes live with a Creator Passport page. Survive the window:
bond returns, identity marked SURVIVED. Dump beyond the signed floor:
bond pays buyers pro-rata, identity marked RUGGED.

**Buyer:** open the launch page and check the Passport first — past
launches, survived/rugged, bond size, coverage %. Buy through SKIN;
buys are capacity-capped (capacity = bond / coverage%) so the stated
coverage is backed by real bond money, not a promise. If the creator
dumps, anyone can call `slash()` and each buyer claims their % back
automatically. No court, no begging in a group chat.

### AI agents
SKIN is one contract with clean reads, so agents can use it natively:
- **Trading agent:** before buying any launch, reads `historyOf(creator)`
  + bond + coverage. Example rule: only buy if coverage >= 50% and the
  passport shows a survived launch. Blank passport = zero trust — skip
  it, or size small.
- **Watchdog agent:** monitors the creator's registered wallet balance
  against the signed floor (`termsBroken`) and calls the permissionless
  `slash()` the moment terms break, protecting buyers fast.
- **Creator agent:** launches bonded coins programmatically
  (`createLaunch`), tops up the bond (`topUpBond`) as demand grows, and
  manages lock windows.
- **Research agent:** ranks creators from Passport history plus
  OKX/CoinMarketCap display prices, and warns users about blank or
  rugged passports. Prices stay display-only; no agent action depends
  on a price oracle.

The contract already exposes the reads agents need: `historyOf`,
`launches`, `termsBroken`, `capacityLeft`.

**Honest status:** the full loop is proven on X Layer testnet via
scripts (see Judge evidence above). The wallet-connect creator/buyer
flow and an agent SDK/API wrapper with agent-readable launch data
(JSON) are the next build layer, after the mainnet loop.

## Judge path (90 seconds, once deployed)
1. Open the site, press "Rug it": launch -> buy -> creator dumps -> slash
   -> buyer paid, badge marked RUGGED. Hashes listed.
2. Read `contracts/SkinVault.sol`: `createLaunch`, `buy` (capacity cap),
   `termsBroken`, `slash`, `claim`, `finalizeSurvived`, `historyOf`.
3. Run `node test/skin-logic.test.mjs` — 11/11.

## Honest limits
- Bond covers a stated % of buyer money, never silently 100%.
- Creator allocation + sale supply are locked in the vault; the registered
  wallet's token balance drop below the signed floor is the slash trigger.
  Tokens held or bought in separate wallets outside SKIN are NOT locked
  and can be sold on a DEX — stated limit. Roadmap mitigation: lock ALL
  creator allocation at launch and make the SKIN launch the only credible
  route, so outside supply is visible and untrusted by default.
- A new PQ identity starts from zero trust (blank passport). We do not
  claim identity cannot be abandoned; we claim trust cannot be carried
  to a fresh identity.
- Price display vs trigger: OKX/CoinMarketCap prices in the Passport are
  DISPLAY ONLY. The slash trigger uses no price oracle at all — it reads
  the creator's registered wallet token balance vs the signed floor
  on-chain, so price lag/manipulation cannot trigger or block a slash.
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

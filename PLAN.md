# SKIN — Put money where your mouth is

Decision 2026-12-30: user rejected Truth (clone checker) as weak/crowded and
asked for ELSEWHERE-standard builds: one sharp problem, one real incident,
money kept vs money lost, live on mainnet, judge verifies in 90 seconds.

## Problem
Pump.fun creators dump on buyers in seconds and reset identity with a fresh
wallet. Evidence: 599-coin sample (6 Dec 2026) — 84% of creators who bought
at launch sold everything within 10 minutes, 69% within 1 minute. CATFI
incident: creators sold 54% of supply at once, ~200 investors lost ~$673k,
creator got 4 years (Seoul High Court, 18 Dec 2026).

## Product (one sentence)
A creator who wants buyers' trust locks a real money bond and their own
allocation on X Layer, post-quantum-signs the terms, and if they break them
the bond pays buyers automatically — and their soulbound history follows
them to the next launch.

## Mechanism
1. Creator PQ-signs launch terms (ML-DSA-65, X Layer precompile
   0x786c617965720000000000000000000000000100, packed pk1952||sig3309||msg):
   token, allocation %, lock window, max sell, bond size.
2. Bond (USDT/OKB) + creator allocation locked in SkinVault on X Layer
   mainnet (chain 196). Bonded capacity: buys accepted only up to a multiple
   of the bond (e.g. bond = 50% coverage), so recovery is real, not promised.
   Creator tops up bond to raise capacity.
3. Buyers buy through the bonded pool; positions registered on-chain.
4. Break = creator exits allocation early / pulls liquidity / sells beyond
   terms inside window. Anyone can trigger slash: bond distributed pro-rata
   to buyers automatically, creator SBT marked RUGGED permanently.
5. Survive window = bond + vested allocation returned, SBT marked SURVIVED.
   Next launch shows the same PQ identity's full history. A new identity
   starts from zero trust — blank passport, trust earned again (honest
   claim; badge is soulbound, identity can be abandoned but not carried).

## ELSEWHERE-style proof
- Replay table (CATFI): plain buyer $1,000 -> ~$0. Bonded buyer at 50%
  coverage -> $500 back automatically, before any court, in seconds.
- Live mainnet loop: launch bonded coin -> buyer in -> creator breaks ->
  slash pays buyer -> SBT marked. All hashes listed, judge re-runs in 90s.
- False-trigger proof: normal creator activity inside terms never slashes;
  near-miss tests (sell exactly at limit, window expiry) stay quiet.

## Honest limits
- Bond covers a stated % of buyer money, never 100% unless bond is 1:1.
  Coverage % is shown before buying; capacity cap enforces it.
- Side wallets the creator bought from separately are not locked; allocation
  lock + identity history + bond are the protection, stated plainly.
- Seal/bond proves creator has money at risk, not that the coin is good.

## 7-day sprint (closes 2027-01-06 23:59 UTC)
- [x] Day 1: SkinVault contract (bond, capacity, slash, SBT history, PQ
  verify reused from TruthRegistry fix) + tests. Compiled 6242 B, JS 11/11.
- [x] Day 2: PQ keypair + signed terms verified against live precompile —
  PASS testnet (1952) and mainnet read-only (196), valid 1 / tampered 0.
  Evidence: evidence/testnet-precompile.md.
- [x] Day 3: Mobile UI — launch, buy, break, payout; two-buyer table.
  ui/index.html, self-contained, demo-labelled.
- [x] Testnet loop PASS 2026-12-30: SkinVault
  0x685abe606e701c4bb2c98ce04bbb700a695165e2, PQ launch, buy, near-miss
  quiet, dump, slash, claim 50%, RUGGED. Evidence: evidence/testnet-loop.md.
- [ ] Day 4: Mainnet deploy — user present for this (standing instruction:
  finish testnet first, user back for mainnet) + OKB gas, live launch, slash.
- [x] Day 5 (part): CATFI verification note evidence/catfi-verified.md +
  README judge path. Replay page can reuse UI table.
- [x] Creator Passport: second surviving launch, history 2/1/1, UI live-read + CMC price attempt w/ honest fallback, OKX API documented as production path. Evidence: evidence/passport.md.
- [ ] Day 6: 60s film: creator dumps, buyer gets paid, history marked.
- [x] GitHub repo: github.com/RaphaelC4/SKIN, commits pushed 2026-12-30.
- [ ] Day 7: submission, buffer. (No submission without user.)

Name SKIN is a working name pending user approval (human, not AI-sounding).
Truth MVP stays parked in ~/workspace/xlayer-pq-launch-check/.

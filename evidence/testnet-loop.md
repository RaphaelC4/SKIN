# SKIN testnet loop — PASS

Updated: 2026-12-30T19:41:54.075Z

## Network (testnet only)
- RPC: https://testrpc.xlayer.tech/terigon (official docs: testrpc.xlayer.tech/terigon, chain 1952)
- eth_chainId: 1952 (0x7a0), block 50200827, gasPrice 20000001 wei

## ML-DSA-65 precompile read-only check (eth_call, no tx)
- Precompile: 0x786c617965720000000000000000000000000100, packed input 5293 bytes (pk1952||sig3309||msg32)
- Valid signature result: 0x0000000000000000000000000000000000000000000000000000000000000001 (expect ...01)
- Tampered signature result: 0x0000000000000000000000000000000000000000000000000000000000000000 (expect ...00)
- pqRequired decision: **true** (true only because precompile verified live on testnet)

## Throwaway testnet wallets (keys in .keys/testnet-wallets.json, 0600, never printed)
- Creator: 0x6Cd5e07D7d67fa6C2dbdff60B1A13d2e20AE040a — 0.094842754692137735 test OKB
- Buyer:   0xCDb63Ac149a0492075a0aEF67CEb8467d9128bB7 — 0.044990359439517972 test OKB
- Needed: creator >= 0.04 OKB (0.01 bond + gas + optional buyer top-up), buyer >= 0.025 OKB (0.02 buy + gas). One 0.2 OKB faucet claim to the creator covers everything; script tops buyer up from creator.

## Compile (solc 0.8.26, viaIR, optimizer 200)
- SkinVault bytecode 6242 bytes; MockToken 2014 bytes

## Deploy + loop (all amounts tiny testnet OKB)
- deploy MockToken: tx 0x7cc6771c5bb2462028d69cee6fbc178d71f6f175b56eda7be67e94b67a0dc79a block 50200838 status success gasUsed 488081 gasCost 0.000009761620488081 OKB 2026-12-30T19:41:15.910Z
  MockToken: 0xa1b636abcf54dca5008d1d8c732b692508eca48a
- deploy SkinVault(pqRequired=true): tx 0x685ccf7395ca1627d7430ff3ccf052432b83d9c71f2603976b150f9af5b9ef03 block 50200842 status success gasUsed 1395291 gasCost 0.000027905821395291 OKB 2026-12-30T19:41:19.845Z
  SkinVault: 0x685abe606e701c4bb2c98ce04bbb700a695165e2
- mint 10 SKINT to creator: tx 0xc91ed34a9ee2894e30271811a58025dcb56a41bfc3690fef460dda1ffdd9e2ce block 50200845 status success gasUsed 68152 gasCost 0.000001363040068152 OKB 2026-12-30T19:41:21.524Z
- approve vault allocation+saleSupply: tx 0x8a3790c00dda869f0970c5ab1e573278dbb08dafc996e9925d48bafd5b55b72d block 50200847 status success gasUsed 45937 gasCost 0.000000918740045937 OKB 2026-12-30T19:41:23.588Z
- Terms: allocation 1, saleSupply 1, tokensPerWei 1, coverageBps 5000, maxSellBps 1000, lockUntil 1798663282 (2026-12-30T20:41:22.000Z), bond 0.01 OKB
- termsHash 0x2bb6de45404dd228e659bdc82b8522620c95d1196afbfa9bebf539af34956a90; pqKeyHash 0xe87b67ad88a5774e11acc8c52827b6d714a49b6e27158e1028354465df3ff1fb; local ML-DSA verify true
- Precompile eth_call on actual launch terms: 0x0000000000000000000000000000000000000000000000000000000000000001 (expect ...01)
- createLaunch (bond 0.01 OKB, PQ-signed): tx 0xd6d7158f1b6ef7da2f61fcf80898768691a0eef4f8180853e337623f65be9276 block 50200850 status success gasUsed 545358 gasCost 0.000010907160545358 OKB 2026-12-30T19:41:26.912Z
- Launch id 1; creator side balance 8 SKINT (expect 8); floor 7.2
- buyer buy 0.02 OKB (fills 50%-coverage capacity): tx 0x548fd7863543ed73c9249741d7a13597abdfe9909e5a7f80e1f1e3664531b16a block 50200858 status success gasUsed 119938 gasCost 0.000002398760119938 OKB 2026-12-30T19:41:34.932Z

## Near-miss: sell exactly to floor
- creator side transfer 0.8 SKINT to dead address (= exactly floor): tx 0x531203f6ae5eb80f1601745312c63e1eb4fea6e1edcdbbcbd86b120f53957abe block 50200861 status success gasUsed 51213 gasCost 0.000001024260051213 OKB 2026-12-30T19:41:38.983Z
- termsBroken at exactly floor: false (expect false)
- buyer slash attempt at floor (expect REVERT TermsNotBroken): tx 0x2c2af484184aefb63d47e31e7d98d6d106898948822744d23232489f0c8d0834 block 50200865 status reverted gasUsed 58298 gasCost 0.000001165960058298 OKB 2026-12-30T19:41:41.571Z
- Slash-at-floor receipt status: reverted (expect reverted)

## Break: dump beyond maxSell
- creator side transfer extra 0.1 SKINT (below floor): tx 0x305086ce530e992e72846ee80ddcdec38bcaadad3363a1f970a7dce58c85af17 block 50200867 status success gasUsed 34113 gasCost 0.000000682260034113 OKB 2026-12-30T19:41:42.988Z
- termsBroken after dump: true (expect true)
- buyer slash: tx 0x64e3a5463cdd37473e56cb4c31ad28110d4f2501e1a08d8cd936ca0dae532713 block 50200873 status success gasUsed 58261 gasCost 0.000001165220058261 OKB 2026-12-30T19:41:50.690Z
- buyer claim: tx 0x2ce089ece0eed61eadeacf6da937ef63930e23ed1667068bcf56e8a3429a5240 block 50200876 status success gasUsed 67295 gasCost 0.000001345900067295 OKB 2026-12-30T19:41:52.625Z
- Buyer balance before claim 0.024985629499281475, after 0.024985629499281475, claim gas 0.000001345900067295 OKB
- Payout (Claimed event): 0.01 OKB; expected 0.01 = 50% of 0.02 contribution; match: true
- historyOf(pqKeyHash): launches=1 rugged=1 survived=0 (expect 1/1/0)
- Final balances: creator 0.08479019178950959, buyer 0.024985629499281475 test OKB
- Explorer: https://www.okx.com/web3/explorer/xlayer-test (search tx hashes / addresses above)

## RESULT: PASS — full testnet loop completed

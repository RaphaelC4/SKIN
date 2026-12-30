# SKIN Creator Passport — PASS

Updated: 2026-12-30T19:59:47.361Z

## Second launch on same vault — designed to SURVIVE (testnet only)
- Vault: 0x685abe606e701c4bb2c98ce04bbb700a695165e2
- Token: 0xa1b636abcf54dca5008d1d8c732b692508eca48a
- Creator: 0x6Cd5e07D7d67fa6C2dbdff60B1A13d2e20AE040a
- Buyer: 0xCDb63Ac149a0492075a0aEF67CEb8467d9128bB7
- Balances: creator 0.08479019178950959, buyer 0.03498428359921418 test OKB
- mint 10 SKINT to creator: tx 0xfb64be48793b9a7982d76686b4342294bd549a520b506bd031364fe8f4e581ce block 50201850 status success gasUsed 33952 2026-12-30T19:58:06.721Z
- approve vault allocation+saleSupply: tx 0xbd336d52aaaac2d6783231317be409995ab21e131dbfe850c5d8b288df3af051 block 50201852 status success gasUsed 45937 2026-12-30T19:58:08.907Z
- Terms: bond 0.01 OKB, coverageBps 5000, maxSellBps 1000, lockUntil 1798660778 (2026-12-30T19:59:38.000Z)
- pqKeyHash 0xe87b67ad88a5774e11acc8c52827b6d714a49b6e27158e1028354465df3ff1fb (same identity as rugged launch 1)
- createLaunch #2 (bond 0.01 OKB, PQ-signed): tx 0x2f32ef0cd592a8a817b887545629e993c16963ccbea2584a7559ce92de4c1321 block 50201855 status success gasUsed 381561 2026-12-30T19:58:11.529Z
- Launch id 2
- buyer buy 0.02 OKB (fills 50%-coverage capacity): tx 0x63c3a28e941b886d32d5ef49965cef41548d33a56f0d6fe078982300a15cd2d5 block 50201862 status success gasUsed 102838 2026-12-30T19:58:18.937Z
- Creator does NOT dump. Waiting past lockUntil...
- finalizeSurvived: tx 0x2e73251bd2fbb3fb449a6ed73da8033147d2c4c43e3cc2ef9a41b4686db63d20 block 50201949 status success gasUsed 84759 2026-12-30T19:59:46.720Z
- historyOf(pqKeyHash): launches=2 rugged=1 survived=1 (expect 2/1/1)

## RESULT: PASS — history follows creator: 2 launches, 1 rugged, 1 survived

## Creator Passport UI + price layer (honest status)
- UI section in ui/index.html reads historyOf + launches(1)/(2) live from
  testnet RPC (selectors 0x82dcb42b / 0x7b443a76, state word 12), verified
  2026-12-30: history 2/1/1, launch1 state=1 BROKEN, launch2 state=2 SURVIVED.
  Static verified fallback if fetch fails. Note: finalizeSurvived zeroes
  bond/totalBought in storage, so bond/bought shown are the verified launch
  values from evidence, outcome/history are live-read.
- Price: UI attempts CoinMarketCap DEX keyless endpoint
  pro-api.coinmarketcap.com/public-api/v1/dex/token/price?platform=xlayer&address=<token>.
  From this VM it returned error 1022 (keyless rate limit) on 2026-12-30, so
  the X Layer platform slug could NOT be verified here; UI falls back to
  "Price: not listed / unavailable yet — record above is on-chain."
  Testnet token has no market price regardless. No price is ever faked.
- BOTH sources implemented (user decision 2026-12-30, OKX primary for
  ecosystem alignment, CMC fallback): serverless `api/price.js`
  (GET ?address=&chain=196) tries OKX DEX Market API
  (web3.okx.com/api/v6/dex/market/price, chainIndex 196, HMAC-SHA256
  signed with env OKX_API_KEY/OKX_SECRET_KEY/OKX_PASSPHRASE), then
  CoinMarketCap DEX API (CMC_API_KEY header if set, else keyless
  public-api). Returns {priceUsd, source, note}; UI tries /api/price,
  then direct CMC keyless, else honest unavailable text; source labelled
  "via OKX" / "via CoinMarketCap". No secrets in repo (.env.example names
  only). To enable OKX live: create free OKX Developer Portal API key and
  set the three env vars on the hosting project; optional free CMC key
  raises CMC limits. Pump.fun covers Solana, not X Layer tokens.

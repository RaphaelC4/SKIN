// SKIN price API — both sources, honest labels, never a fake price.
// Primary: OKX DEX Market API (X Layer ecosystem), server-side signed.
// Fallback: CoinMarketCap DEX API (keyed if CMC_API_KEY set, else keyless).
// Secrets come only from environment variables; none live in this repo.
// GET /api/price?address=0x...&chain=196
// -> { priceUsd: string|null, source: 'OKX'|'CoinMarketCap'|null, note }
import { createHmac } from 'node:crypto';

const OKX_PATH = '/api/v6/dex/market/price';

async function okxPrice(address, chain) {
  const key = process.env.OKX_API_KEY;
  const secret = process.env.OKX_SECRET_KEY;
  const passphrase = process.env.OKX_PASSPHRASE;
  if (!key || !secret || !passphrase) return null;
  const body = JSON.stringify([{ chainIndex: String(chain), tokenContractAddress: address }]);
  const timestamp = new Date().toISOString();
  const sign = createHmac('sha256', secret)
    .update(timestamp + 'POST' + OKX_PATH + body)
    .digest('base64');
  const r = await fetch('https://web3.okx.com' + OKX_PATH, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'OK-ACCESS-KEY': key,
      'OK-ACCESS-SIGN': sign,
      'OK-ACCESS-PASSPHRASE': passphrase,
      'OK-ACCESS-TIMESTAMP': timestamp,
    },
    body,
  });
  const j = await r.json().catch(() => null);
  const price = j && j.code === '0' && Array.isArray(j.data) && j.data[0] && j.data[0].price;
  return price ? String(price) : null;
}

async function cmcPrice(address) {
  const key = process.env.CMC_API_KEY;
  // NOTE: platform slug 'xlayer' is unverified (keyless rate limit blocked
  // verification from our VM); if CMC uses another slug, change it here.
  const base = key
    ? 'https://pro-api.coinmarketcap.com/v1/dex/token/price'
    : 'https://pro-api.coinmarketcap.com/public-api/v1/dex/token/price';
  const r = await fetch(`${base}?platform=xlayer&address=${address}`, {
    headers: key ? { 'X-CMC_PRO_API_KEY': key } : {},
  });
  const j = await r.json().catch(() => null);
  const d = j && j.data;
  const price = d && (d.price || d.price_usd || (d.quote && d.quote.USD && d.quote.USD.price));
  return price ? String(price) : null;
}

export default async function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const address = (url.searchParams.get('address') || '').toLowerCase();
  const chain = url.searchParams.get('chain') || '196';
  res.setHeader('Content-Type', 'application/json');
  if (!/^0x[0-9a-f]{40}$/.test(address)) {
    res.statusCode = 400;
    return res.end(JSON.stringify({ priceUsd: null, source: null, note: 'invalid address' }));
  }
  try {
    const okx = await okxPrice(address, chain).catch(() => null);
    if (okx) return res.end(JSON.stringify({ priceUsd: okx, source: 'OKX', note: 'live via OKX DEX Market API' }));
    const cmc = await cmcPrice(address).catch(() => null);
    if (cmc) return res.end(JSON.stringify({ priceUsd: cmc, source: 'CoinMarketCap', note: 'live via CoinMarketCap DEX API' }));
    return res.end(JSON.stringify({
      priceUsd: null, source: null,
      note: 'not listed / unavailable yet — OKX key not configured or no market; record on-chain stands',
    }));
  } catch {
    return res.end(JSON.stringify({ priceUsd: null, source: null, note: 'price sources unavailable' }));
  }
}

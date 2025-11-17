const https = require('https');

// Simple cached EUR->UZS rate fetcher using free providers
// Cache for 10 minutes to avoid frequent outbound calls
let CACHE = { rate: null, fetchedAt: 0 };
const TTL_MS = 10 * 60 * 1000;

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { headers: { 'User-Agent': 'card-payment-demo/1.0' } }, (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            resolve(json);
          } catch (e) {
            reject(e);
          }
        });
      })
      .on('error', reject);
  });
}

async function tryFrankfurter() {
  // https://www.frankfurter.app/docs — free, no API key
  const url = 'https://api.frankfurter.app/latest?from=EUR&to=UZS';
  const json = await fetchJson(url);
  const rate = json && json.rates && Number(json.rates.UZS);
  return Number.isFinite(rate) && rate > 0 ? rate : null;
}

async function tryCbuUz() {
  // Central Bank of Uzbekistan API (JSON), returns array with Rate as string
  // Docs: https://cbu.uz/ru/arkhiv-kursov-valyut/
  const url = 'https://cbu.uz/ru/arkhiv-kursov-valyut/json/EUR/latest/';
  const json = await fetchJson(url);
  const first = Array.isArray(json) && json[0] ? json[0] : null;
  const rate = first && first.Rate ? Number(String(first.Rate).replace(',', '.')) : null;
  return Number.isFinite(rate) && rate > 0 ? rate : null;
}

async function getEurToUzsRate() {
  // env override takes precedence
  const envRate = Number(process.env.RATE_EUR_TO_UZS);
  if (Number.isFinite(envRate) && envRate > 0) return envRate;

  const now = Date.now();
  if (CACHE.rate && now - CACHE.fetchedAt < TTL_MS) return CACHE.rate;

  const providers = [tryFrankfurter, tryCbuUz];
  for (const p of providers) {
    try {
      const rate = await p();
      if (rate) {
        CACHE = { rate, fetchedAt: now };
        return rate;
      }
    } catch (_e) {
      // try next provider
    }
  }

  // Fallback default (can be overridden by env)
  return 13000;
}

module.exports = { getEurToUzsRate };

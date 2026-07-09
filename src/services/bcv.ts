const USD_API_URL = "https://pydolarve.org/api/v1/dollar?page=bcv";
const EUR_API_URL = "https://pydolarve.org/api/v1/euro?page=bcv";

interface CacheEntry {
  rates: Record<string, number>;
  timestamp: number;
}

let cache: CacheEntry | null = null;
const CACHE_TTL_MS = 5 * 60 * 1000;

function parseRate(data: Record<string, unknown>): number | null {
  if (typeof data.price === "number") return data.price;
  if (typeof data.price === "string") return parseFloat(data.price);
  if (typeof data.usd === "number") return data.usd;
  if (typeof data.usd === "string") return parseFloat(data.usd);
  if (typeof data.USD === "number") return data.USD;
  if (typeof data.eur === "number") return data.eur;
  if (typeof data.EUR === "number") return data.EUR;
  if (typeof data.promedio === "number") return data.promedio;
  if (typeof data.rate === "number") return data.rate;
  if (typeof data.transfer === "number") return data.transfer;
  if (typeof data.en_paralelo === "number") return data.en_paralelo;
  if (typeof data.paralelo === "number") return data.paralelo;
  if (typeof data.oficial === "number") return data.oficial;
  return null;
}

async function fetchRate(url: string, retries = 3): Promise<number | null> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) {
        console.warn(`BCV API attempt ${attempt}/${retries}: HTTP ${res.status}`);
        await sleep(2000 * attempt);
        continue;
      }
      const data = (await res.json()) as Record<string, unknown>;
      const rate = parseRate(data);
      if (rate !== null && rate > 0) return rate;
    } catch (err) {
      console.warn(`BCV API attempt ${attempt}/${retries} failed:`, err);
      await sleep(2000 * attempt);
    }
  }
  return null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function getBCVRates(force = false): Promise<Record<string, number>> {
  const now = Date.now();
  if (!force && cache && now - cache.timestamp < CACHE_TTL_MS) {
    return { ...cache.rates };
  }

  const [usdRate, eurRate] = await Promise.all([
    fetchRate(USD_API_URL),
    fetchRate(EUR_API_URL),
  ]);

  const rates: Record<string, number> = {};
  if (usdRate !== null) rates.USD = usdRate;
  if (eurRate !== null) rates.EUR = eurRate;

  if (Object.keys(rates).length > 0) {
    cache = { rates, timestamp: now };
  } else if (cache) {
    console.warn("Using stale cache — BCV API unavailable");
  } else {
    console.error("No cached rates available");
  }

  return { ...(cache?.rates ?? rates) };
}

export function getCachedRates(): Record<string, number> {
  return cache ? { ...cache.rates } : {};
}

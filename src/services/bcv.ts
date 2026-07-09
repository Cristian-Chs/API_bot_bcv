const DOLARES_API = "https://ve.dolarapi.com/v1/dolares";
const EUROS_API = "https://ve.dolarapi.com/v1/euros";

interface CacheEntry {
  rates: Record<string, number>;
  timestamp: number;
}

let cache: CacheEntry | null = null;
const CACHE_TTL_MS = 5 * 60 * 1000;

export async function getBCVRates(force = false): Promise<Record<string, number>> {
  const now = Date.now();
  if (!force && cache && now - cache.timestamp < CACHE_TTL_MS) {
    return { ...cache.rates };
  }

  const [usdRes, eurRes] = await Promise.all([
    fetch(DOLARES_API, { signal: AbortSignal.timeout(15000) }),
    fetch(EUROS_API, { signal: AbortSignal.timeout(15000) }),
  ]);

  const rates: Record<string, number> = {};

  if (usdRes.ok) {
    const data = await usdRes.json() as Array<{ fuente: string; promedio: number }>;
    const oficial = data.find((d) => d.fuente === "oficial");
    if (oficial?.promedio) rates.USD = oficial.promedio;
  }

  if (eurRes.ok) {
    const data = await eurRes.json() as Array<{ fuente: string; promedio: number }>;
    const oficial = data.find((d) => d.fuente === "oficial");
    if (oficial?.promedio) rates.EUR = oficial.promedio;
  }

  if (Object.keys(rates).length > 0) {
    cache = { rates, timestamp: now };
  } else if (cache) {
    console.warn("Using stale cache — API unavailable");
  } else {
    console.error("No cached rates available");
  }

  return { ...(cache?.rates ?? rates) };
}

export function getCachedRates(): Record<string, number> {
  return cache ? { ...cache.rates } : {};
}
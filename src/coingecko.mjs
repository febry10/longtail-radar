// Minimal CoinGecko API client (zero dependencies, Node >= 18 fetch).
//
// Key handling: the key is read ONLY from the COINGECKO_API_KEY environment
// variable. It is never hardcoded, logged, or written to disk by this code.
// Plan selection via COINGECKO_API_PLAN:
//   demo    -> https://api.coingecko.com/api/v3      + x-cg-demo-api-key
//   analyst -> https://pro-api.coingecko.com/api/v3  + x-cg-pro-api-key
//   pro     -> https://pro-api.coingecko.com/api/v3  + x-cg-pro-api-key
// Analyst is a paid-plan tier on CoinGecko, so it uses the pro host/header.

export function clientFromEnv(env = process.env) {
  const key = env.COINGECKO_API_KEY;
  if (!key) return null;
  const plan = (env.COINGECKO_API_PLAN || "analyst").toLowerCase();
  const isDemo = plan === "demo";
  return createClient({
    baseUrl: isDemo
      ? "https://api.coingecko.com/api/v3"
      : "https://pro-api.coingecko.com/api/v3",
    headers: isDemo ? { "x-cg-demo-api-key": key } : { "x-cg-pro-api-key": key },
  });
}

export function createClient({ baseUrl, headers = {}, fetchImpl = fetch }) {
  async function get(path, params = {}) {
    const url = new URL(baseUrl + path);
    for (const [k, v] of Object.entries(params)) {
      if (v != null) url.searchParams.set(k, String(v));
    }
    const res = await fetchImpl(url, { headers: { accept: "application/json", ...headers } });
    if (res.status === 429) throw new Error("CoinGecko rate limit (429) — wait and retry");
    if (!res.ok) throw new Error(`CoinGecko ${path} failed: HTTP ${res.status}`);
    return res.json();
  }

  return {
    // Top trending coins (CoinGecko search/trending).
    trending: () => get("/search/trending"),
    // Solana-ecosystem markets, ordered by market cap.
    solanaMarkets: (perPage = 100) =>
      get("/coins/markets", {
        vs_currency: "usd",
        category: "solana-ecosystem",
        order: "market_cap_desc",
        per_page: perPage,
        page: 1,
        price_change_percentage: "24h,7d",
      }),
    // On-chain (GeckoTerminal-powered) trending pools on Solana.
    solanaTrendingPools: () => get("/onchain/networks/solana/trending_pools"),
    // On-chain pools for one token contract address on Solana.
    solanaTokenPools: (address) =>
      get(`/onchain/networks/solana/tokens/${encodeURIComponent(address)}/pools`),
  };
}

// --- Normalizers: CoinGecko payloads -> the token shape score.mjs expects ---

export function normalizeMarkets(markets, trendingRanks = new Map()) {
  return (markets || []).map((m) => ({
    id: m.id,
    symbol: (m.symbol || "").toUpperCase(),
    name: m.name,
    marketCapUsd: m.market_cap ?? null,
    fdvUsd: m.fully_diluted_valuation ?? null,
    volume24hUsd: m.total_volume ?? null,
    priceChange24hPct: m.price_change_percentage_24h_in_currency ?? m.price_change_percentage_24h ?? null,
    priceChange7dPct: m.price_change_percentage_7d_in_currency ?? null,
    trendingRank: trendingRanks.get(m.id) ?? null,
    source: "coingecko-markets",
  }));
}

export function trendingRankMap(trendingPayload) {
  const map = new Map();
  (trendingPayload?.coins || []).forEach((entry, i) => {
    const id = entry?.item?.id;
    if (id) map.set(id, i + 1);
  });
  return map;
}

// Merge the deepest Solana pool per base token into market tokens.
// Pool payload shape follows CoinGecko onchain API (attributes.*).
export function mergePools(tokens, poolsPayload) {
  const pools = poolsPayload?.data || [];
  const bestBySymbol = new Map();
  for (const pool of pools) {
    const a = pool.attributes || {};
    const symbol = (a.name || "").split("/")[0]?.trim().toUpperCase();
    const reserve = Number(a.reserve_in_usd);
    if (!symbol || !Number.isFinite(reserve)) continue;
    const prev = bestBySymbol.get(symbol);
    if (!prev || reserve > prev.reserve) {
      bestBySymbol.set(symbol, {
        reserve,
        buys: a.transactions?.h24?.buys ?? null,
        sells: a.transactions?.h24?.sells ?? null,
      });
    }
  }
  return tokens.map((t) => {
    const pool = bestBySymbol.get(t.symbol);
    if (!pool) return t;
    return {
      ...t,
      poolReserveUsd: pool.reserve,
      poolBuys24h: pool.buys,
      poolSells24h: pool.sells,
      source: t.source + "+onchain-pools",
    };
  });
}

// SAMPLE FIXTURE — invented, labeled demo data so the agent runs with no
// API key. These are NOT live prices and NOT real tokens. Live mode
// (COINGECKO_API_KEY set) replaces this entirely with CoinGecko data.
export const SAMPLE_TOKENS = [
  { id: "sample-alpha", symbol: "ALPHA", name: "Sample Alpha", marketCapUsd: 42_000_000, fdvUsd: 55_000_000, volume24hUsd: 3_800_000, priceChange24hPct: 6.2, priceChange7dPct: 14, trendingRank: 3, poolReserveUsd: 1_900_000, poolBuys24h: 4200, poolSells24h: 3600, source: "sample-fixture" },
  { id: "sample-beta", symbol: "BETA", name: "Sample Beta", marketCapUsd: 8_500_000, fdvUsd: 40_000_000, volume24hUsd: 210_000, priceChange24hPct: -4.1, priceChange7dPct: -18, trendingRank: null, poolReserveUsd: 320_000, poolBuys24h: 640, poolSells24h: 910, source: "sample-fixture" },
  { id: "sample-gamma", symbol: "GAMMA", name: "Sample Gamma", marketCapUsd: 1_200_000, fdvUsd: 1_300_000, volume24hUsd: 890_000, priceChange24hPct: 112, priceChange7dPct: 240, trendingRank: 1, poolReserveUsd: 95_000, poolBuys24h: 9800, poolSells24h: 1200, source: "sample-fixture" },
  { id: "sample-delta", symbol: "DELTA", name: "Sample Delta", marketCapUsd: 65_000_000, fdvUsd: 70_000_000, volume24hUsd: 1_100_000, priceChange24hPct: 1.8, priceChange7dPct: 3.5, trendingRank: null, poolReserveUsd: 4_200_000, poolBuys24h: 2100, poolSells24h: 1950, source: "sample-fixture" },
  { id: "sample-epsilon", symbol: "EPS", name: "Sample Epsilon", marketCapUsd: 300_000, fdvUsd: null, volume24hUsd: 900, priceChange24hPct: -41, priceChange7dPct: -63, trendingRank: null, poolReserveUsd: 8_000, poolBuys24h: 12, poolSells24h: 140, source: "sample-fixture" },
  { id: "sample-zeta", symbol: "ZETA", name: "Sample Zeta", marketCapUsd: 18_000_000, fdvUsd: 22_000_000, volume24hUsd: 2_400_000, priceChange24hPct: 9.4, priceChange7dPct: 21, trendingRank: 7, poolReserveUsd: 860_000, poolBuys24h: 3300, poolSells24h: 2700, source: "sample-fixture" },
  { id: "sample-eta", symbol: "ETA", name: "Sample Eta", marketCapUsd: null, fdvUsd: null, volume24hUsd: null, priceChange24hPct: null, priceChange7dPct: null, trendingRank: 12, poolReserveUsd: null, poolBuys24h: null, poolSells24h: null, source: "sample-fixture" },
  { id: "sample-theta", symbol: "THETA", name: "Sample Theta", marketCapUsd: 5_600_000, fdvUsd: 6_100_000, volume24hUsd: 640_000, priceChange24hPct: 4.7, priceChange7dPct: -2.0, trendingRank: null, poolReserveUsd: 540_000, poolBuys24h: 1500, poolSells24h: 1300, source: "sample-fixture" },
];

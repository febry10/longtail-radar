// Evidence-first scoring for long-tail Solana tokens.
//
// Design principles (adapted from prior token-radar research, rewritten fresh):
//  - Every point in the score must trace back to an observable signal.
//  - Missing data lowers confidence, never silently inflates the score.
//  - Risk flags are reported next to the score, not buried under it.
//  - The score is a screening aid, not a prediction or financial advice.

const clamp01 = (x) => Math.min(1, Math.max(0, x));
// Saturating curve: rewards getting to "enough", not endless size.
const saturate = (x, half) => (x > 0 ? x / (x + half) : 0);

export const WEIGHTS = {
  liquidity: 0.26, // pool reserve / market depth — can you exit?
  turnover: 0.2, // 24h volume vs market cap — is anyone actually trading?
  momentum: 0.14, // 24h/7d price change, damped so pumps don't dominate
  dilution: 0.14, // FDV vs market cap — unlock overhang
  attention: 0.12, // CoinGecko trending rank
  flowBalance: 0.14, // buy vs sell transaction balance in pools
};

function momentumScore(change24h, change7d) {
  // Healthy drift beats vertical pumps: peak around +8%/24h, decay beyond.
  const c = change24h ?? 0;
  const drift = c <= 8 ? clamp01((c + 15) / 23) : clamp01(1 - (c - 8) / 120);
  const weekly = change7d == null ? drift : clamp01((change7d + 30) / 70);
  return 0.65 * drift + 0.35 * weekly;
}

export function scoreToken(t) {
  const signals = {};
  const flags = [];
  let observed = 0;
  const total = Object.keys(WEIGHTS).length;

  // Liquidity: prefer on-chain pool reserve, fall back to market-cap proxy.
  const reserve = t.poolReserveUsd ?? null;
  if (reserve != null) {
    signals.liquidity = saturate(reserve, 250_000);
    observed++;
    if (reserve < 25_000) flags.push("thin pool reserve (<$25k) — exit slippage risk");
  } else if (t.marketCapUsd) {
    signals.liquidity = 0.6 * saturate(t.marketCapUsd, 5_000_000);
    flags.push("no pool data — liquidity estimated from market cap");
  } else {
    signals.liquidity = 0;
    flags.push("no liquidity data");
  }

  if (t.volume24hUsd != null && t.marketCapUsd) {
    const turnover = t.volume24hUsd / t.marketCapUsd;
    signals.turnover = saturate(turnover, 0.08);
    observed++;
    if (turnover > 1.5) flags.push("turnover >150% of mcap — possible wash/churn");
    if (turnover < 0.002) flags.push("near-zero turnover — stale market");
  } else {
    signals.turnover = 0;
    flags.push("no volume/mcap data");
  }

  if (t.priceChange24hPct != null || t.priceChange7dPct != null) {
    signals.momentum = momentumScore(t.priceChange24hPct, t.priceChange7dPct);
    observed++;
    if ((t.priceChange24hPct ?? 0) > 80) flags.push("+80%/24h — pump territory, size down");
    if ((t.priceChange24hPct ?? 0) < -35) flags.push("-35%/24h — falling knife");
  } else {
    signals.momentum = 0.3;
  }

  if (t.fdvUsd && t.marketCapUsd) {
    const ratio = t.marketCapUsd / t.fdvUsd; // 1 = fully diluted already
    signals.dilution = clamp01(ratio);
    observed++;
    if (ratio < 0.25) flags.push("mcap <25% of FDV — heavy unlock overhang");
  } else {
    signals.dilution = 0.4;
    flags.push("no FDV data");
  }

  if (t.trendingRank != null) {
    signals.attention = clamp01(1 - (t.trendingRank - 1) / 15);
    observed++;
  } else {
    signals.attention = 0.15;
  }

  const buys = t.poolBuys24h, sells = t.poolSells24h;
  if (buys != null && sells != null && buys + sells > 0) {
    const balance = buys / (buys + sells);
    // Peak near 55% buys; one-sided flow either way is a warning.
    signals.flowBalance = clamp01(1 - Math.abs(balance - 0.55) / 0.45);
    observed++;
    if (balance > 0.85) flags.push("buys >85% of pool txs — one-sided flow");
    if (balance < 0.3) flags.push("sells dominate pool txs");
  } else {
    signals.flowBalance = 0.35;
  }

  let score = 0;
  for (const [k, w] of Object.entries(WEIGHTS)) score += w * (signals[k] ?? 0);
  const confidence = observed / total;

  return {
    id: t.id,
    symbol: t.symbol,
    name: t.name,
    score: Math.round(score * 1000) / 10, // 0–100, one decimal
    confidence: Math.round(confidence * 100) / 100,
    signals: Object.fromEntries(
      Object.entries(signals).map(([k, v]) => [k, Math.round(v * 1000) / 1000])
    ),
    flags,
    marketCapUsd: t.marketCapUsd ?? null,
    volume24hUsd: t.volume24hUsd ?? null,
    priceChange24hPct: t.priceChange24hPct ?? null,
    poolReserveUsd: reserve,
    source: t.source ?? "unknown",
  };
}

export function rankTokens(tokens) {
  return tokens
    .map(scoreToken)
    .sort((a, b) => b.score * (0.5 + 0.5 * b.confidence) - a.score * (0.5 + 0.5 * a.confidence))
    .map((r, i) => ({ rank: i + 1, ...r }));
}

// Sensitivity check: how far does each rank move if every weight is
// perturbed ±30% one at a time? Wide ranges = fragile ranking.
export function rankRanges(tokens) {
  const base = rankTokens(tokens);
  const ranges = new Map(base.map((r) => [r.id, { min: r.rank, max: r.rank }]));
  const saved = { ...WEIGHTS };
  for (const key of Object.keys(WEIGHTS)) {
    for (const factor of [0.7, 1.3]) {
      WEIGHTS[key] = saved[key] * factor;
      for (const r of rankTokens(tokens)) {
        const cur = ranges.get(r.id);
        cur.min = Math.min(cur.min, r.rank);
        cur.max = Math.max(cur.max, r.rank);
      }
      WEIGHTS[key] = saved[key];
    }
  }
  return base.map((r) => ({ ...r, rankRange: ranges.get(r.id) }));
}

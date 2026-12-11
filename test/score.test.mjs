import { test } from "node:test";
import assert from "node:assert/strict";
import { scoreToken, rankTokens, rankRanges } from "../src/score.mjs";
import { normalizeMarkets, trendingRankMap, mergePools, clientFromEnv } from "../src/coingecko.mjs";
import { SAMPLE_TOKENS } from "../fixtures/sample-tokens.mjs";

test("healthy token outscores thin, one-sided pump", () => {
  const ranked = rankTokens(SAMPLE_TOKENS);
  const alpha = ranked.find((r) => r.symbol === "ALPHA");
  const gamma = ranked.find((r) => r.symbol === "GAMMA");
  assert.ok(alpha.rank < gamma.rank, `ALPHA #${alpha.rank} should beat GAMMA #${gamma.rank}`);
  assert.ok(gamma.flags.some((f) => f.includes("pump")));
});

test("missing data lowers confidence, not silently zero-risk", () => {
  const eta = scoreToken(SAMPLE_TOKENS.find((t) => t.symbol === "ETA"));
  assert.ok(eta.confidence <= 0.2);
  assert.ok(eta.flags.length >= 2);
});

test("scores stay within 0-100 and ranks are unique", () => {
  const ranked = rankRanges(SAMPLE_TOKENS);
  for (const r of ranked) {
    assert.ok(r.score >= 0 && r.score <= 100);
    assert.ok(r.rankRange.min <= r.rank && r.rank <= r.rankRange.max);
  }
  assert.equal(new Set(ranked.map((r) => r.rank)).size, ranked.length);
});

test("normalizers map CoinGecko payloads", () => {
  const ranks = trendingRankMap({ coins: [{ item: { id: "bonk" } }, { item: { id: "jup" } }] });
  assert.equal(ranks.get("jup"), 2);
  const [t] = normalizeMarkets(
    [{ id: "bonk", symbol: "bonk", name: "Bonk", market_cap: 1e9, fully_diluted_valuation: 1.1e9, total_volume: 5e7, price_change_percentage_24h_in_currency: 3.2 }],
    ranks
  );
  assert.equal(t.symbol, "BONK");
  assert.equal(t.trendingRank, 1);
  const [merged] = mergePools([t], {
    data: [{ attributes: { name: "BONK / SOL", reserve_in_usd: "750000", transactions: { h24: { buys: 900, sells: 700 } } } }],
  });
  assert.equal(merged.poolReserveUsd, 750000);
  assert.equal(merged.poolBuys24h, 900);
});

test("no key in env -> no client (fixture mode), key never hardcoded", () => {
  assert.equal(clientFromEnv({}), null);
  assert.ok(clientFromEnv({ COINGECKO_API_KEY: "test-only-not-real" }));
});

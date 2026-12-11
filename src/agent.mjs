#!/usr/bin/env node
// LongTail Radar — AI screening agent for long-tail Solana tokens.
// Live mode: COINGECKO_API_KEY set -> CoinGecko trending + Solana-ecosystem
// markets + Solana on-chain trending pools. No key -> labeled sample fixture.
import { writeFileSync } from "node:fs";
import { clientFromEnv, normalizeMarkets, trendingRankMap, mergePools } from "./coingecko.mjs";
import { rankRanges } from "./score.mjs";
import { SAMPLE_TOKENS } from "../fixtures/sample-tokens.mjs";

const args = process.argv.slice(2);
const topN = Number(args[args.indexOf("--top") + 1]) || 15;
const wantJson = args.includes("--json");
const htmlPath = args.includes("--html") ? args[args.indexOf("--html") + 1] : null;
const maxMcap = Number(args[args.indexOf("--max-mcap") + 1]) || 250_000_000; // long-tail ceiling

async function loadTokens() {
  const client = clientFromEnv();
  if (!client) return { tokens: SAMPLE_TOKENS, mode: "SAMPLE FIXTURE (no API key — invented demo data)" };
  const [trending, markets] = await Promise.all([client.trending(), client.solanaMarkets(100)]);
  let tokens = normalizeMarkets(markets, trendingRankMap(trending));
  try {
    tokens = mergePools(tokens, await client.solanaTrendingPools());
  } catch (e) {
    console.error(`note: on-chain pools unavailable (${e.message}); continuing with markets data`);
  }
  // Long-tail filter: skip mega-caps, keep the tail the hackathon is about.
  tokens = tokens.filter((t) => !t.marketCapUsd || t.marketCapUsd <= maxMcap);
  return { tokens, mode: "LIVE CoinGecko data" };
}

const fmtUsd = (v) =>
  v == null ? "—" : v >= 1e6 ? `$${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `$${(v / 1e3).toFixed(0)}k` : `$${v.toFixed(0)}`;

function brief(ranked, mode) {
  const lines = [
    `LongTail Radar — ${mode}`,
    `Screened ${ranked.length} long-tail Solana tokens · evidence-first score 0–100 · not financial advice`,
    "",
  ];
  for (const r of ranked.slice(0, topN)) {
    lines.push(
      `#${r.rank} ${r.symbol} (${r.name}) — score ${r.score}, confidence ${r.confidence}, rank range ${r.rankRange.min}–${r.rankRange.max}`
    );
    lines.push(
      `    mcap ${fmtUsd(r.marketCapUsd)} · vol24h ${fmtUsd(r.volume24hUsd)} · pool ${fmtUsd(r.poolReserveUsd)} · 24h ${r.priceChange24hPct ?? "—"}%`
    );
    if (r.flags.length) lines.push(`    ⚠ ${r.flags.join("; ")}`);
  }
  lines.push("", "Data: CoinGecko (https://www.coingecko.com). Verify before acting — long-tail tokens are high risk.");
  return lines.join("\n");
}

function htmlReport(ranked, mode) {
  const rows = ranked.slice(0, topN).map((r) => `<tr><td>${r.rank}</td><td><b>${r.symbol}</b> ${r.name}</td>
<td>${r.score}</td><td>${r.confidence}</td><td>${r.rankRange.min}–${r.rankRange.max}</td>
<td>${fmtUsd(r.marketCapUsd)}</td><td>${fmtUsd(r.poolReserveUsd)}</td><td>${r.flags.join("; ") || "—"}</td></tr>`).join("\n");
  return `<!doctype html><meta charset="utf-8"><title>LongTail Radar</title>
<style>body{font-family:system-ui;margin:2rem;background:#0b1020;color:#e8ecf8}table{border-collapse:collapse;width:100%}
td,th{border-bottom:1px solid #2a3358;padding:.5rem;text-align:left}</style>
<h1>🛰 LongTail Radar</h1><p>${mode} · evidence-first screening · not financial advice</p>
<table><tr><th>#</th><th>Token</th><th>Score</th><th>Conf.</th><th>Rank range</th><th>Mcap</th><th>Pool</th><th>Risk flags</th></tr>
${rows}</table><p>Data by <a href="https://www.coingecko.com" style="color:#8ab4ff">CoinGecko</a>.</p>`;
}

const { tokens, mode } = await loadTokens();
const ranked = rankRanges(tokens);
if (wantJson) console.log(JSON.stringify({ mode, generatedAt: new Date().toISOString(), ranked: ranked.slice(0, topN) }, null, 2));
else console.log(brief(ranked, mode));
if (htmlPath) { writeFileSync(htmlPath, htmlReport(ranked, mode)); console.error(`HTML report written to ${htmlPath}`); }

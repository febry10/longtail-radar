# 🛰 LongTail Radar

**An AI screening agent for long-tail Solana tokens, powered by CoinGecko data.**
Built for the CoinGecko "Long Tail" hackathon on Superteam Earn (AI Agents track).

Long-tail tokens are where the upside — and the rugs — live. LongTail Radar
screens them with an **evidence-first score**: every point traces back to an
observable signal, missing data lowers *confidence* instead of silently
inflating the score, and risk flags are printed next to the ranking, not
buried under it. It also reports a **rank range** from weight-sensitivity
analysis, so a fragile #3 doesn't pretend to be a solid #3.

> Screening aid only — not financial advice, not a price prediction.

## Quick start

Requires Node.js ≥ 18. Zero dependencies.

```bash
git clone https://github.com/febry10/longtail-radar
cd longtail-radar

# Demo mode — labeled sample fixture, no key needed:
node src/agent.mjs

# Live mode — real CoinGecko data:
export COINGECKO_API_KEY=your-key-here
export COINGECKO_API_PLAN=analyst   # demo | analyst | pro
node src/agent.mjs --top 15
node src/agent.mjs --json           # machine-readable brief for other agents
node src/agent.mjs --html report.html
node --test                         # 5 tests
```

The API key is read **only** from the `COINGECKO_API_KEY` environment
variable — never hardcoded, logged, or committed (`.env` is gitignored;
see `.env.example`).

## How it works

```
CoinGecko trending ──┐
CoinGecko markets ───┼─► normalize ─► long-tail filter (mcap ≤ $250M)
On-chain SOL pools ──┘                     │
                                           ▼
                          evidence-first scoring (src/score.mjs)
                          liquidity · turnover · momentum (pump-damped)
                          dilution (mcap/FDV) · attention · flow balance
                                           │
                                           ▼
                     ranked brief + confidence + rank ranges + risk flags
```

### CoinGecko API usage

| Endpoint | What it feeds |
|---|---|
| `GET /search/trending` | attention signal (trending rank) |
| `GET /coins/markets?category=solana-ecosystem&price_change_percentage=24h,7d` | mcap, FDV, volume, momentum |
| `GET /onchain/networks/solana/trending_pools` | pool reserve (liquidity), buy/sell tx balance |

Plan handling: `demo` uses `api.coingecko.com` + `x-cg-demo-api-key`;
`analyst`/`pro` use `pro-api.coingecko.com` + `x-cg-pro-api-key`.
If on-chain pools are unavailable on the key's plan, the agent degrades
gracefully to markets data and says so.

### Solana usage

The screened universe is Solana-ecosystem tokens; liquidity and flow come
from Solana DEX pools via CoinGecko's on-chain (GeckoTerminal-powered) API.
No wallet, no trading, no funds — read-only screening.

### Scoring design

Adapted from the author's prior token-radar research (walk-forward and
leave-one-out validated value models; logistic-odds AUC 0.8305 / Brier
0.1563 on that dataset), rewritten fresh for CoinGecko signals:

- **Liquidity (26%)** — saturating curve on pool reserve; thin pools flagged.
- **Turnover (20%)** — volume/mcap; >150% flagged as possible churn.
- **Momentum (14%)** — peaks at healthy drift, *decays* into pump territory.
- **Dilution (14%)** — mcap/FDV; unlock overhang flagged.
- **Attention (12%)** — CoinGecko trending rank.
- **Flow balance (14%)** — buy share of pool txs; one-sided flow flagged.

## Screenshots

Live terminal brief (real CoinGecko data, 51 long-tail Solana tokens screened):

![Live terminal brief](docs/terminal-live.png)

HTML report (score, confidence, rank range, risk flags):

![HTML report](docs/html-report.png)

Fixture mode — a +112%/24h pump flagged and ranked below a healthy token:

![Fixture pump flag](docs/fixture-pump-flag.png)

Sample-fixture output (invented demo data, no key):

```
#1 ALPHA (Sample Alpha) — score 79.8, confidence 1, rank range 1–1
#4 GAMMA (Sample Gamma) — score 59.6, confidence 1, rank range 3–5
    ⚠ +80%/24h — pump territory, size down; buys >85% of pool txs
```

## Honest limitations

- Scores are a screening heuristic, not validated on live long-tail outcomes yet.
- Pool-to-token matching in live mode is by symbol from trending pools;
  contract-address matching is the next step.
- Trending-pool coverage is partial — tokens without pool data get lower
  confidence, by design.
- Long-tail tokens can go to zero regardless of score. Verify everything.

## Attribution

Market and on-chain data by [CoinGecko](https://www.coingecko.com).
Built by Febri Yudila (solo) for the CoinGecko Long Tail hackathon,
Superteam Earn — AI Agents track. MIT licensed.

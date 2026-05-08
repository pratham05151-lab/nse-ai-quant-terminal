# NSE AI Quant Terminal

A research-oriented dashboard for analyzing NSE (National Stock Exchange) stocks using technical indicators, macro data, ML-based predictions, and sentiment analysis.

![Dashboard](https://img.shields.io/badge/status-live-brightgreen) ![Node](https://img.shields.io/badge/node-18%2B-blue) ![License](https://img.shields.io/badge/license-MIT-green)

## Features

- **Real-time Data** — Live OHLCV prices from Yahoo Finance for 9 NSE blue-chip stocks
- **25-Feature ML Model** — Walk-forward validated logistic + ridge regression ensemble
- **10-Factor Scoring** — Technical, sentiment, macro, fundamentals, institutional, global, microstructure, calendar, alternative, and behavioral factors
- **Confidence-Gated Predictions** — Only trades high-conviction signals, filters out noise
- **Paper Trading Simulator** — Backtests predictions with realistic slippage and transaction costs
- **7 Dashboard Tabs** — Dashboard, Factor Lab, Analyst, Charts, Readiness, Paper, Model

## Quick Start

### Local Development

```bash
# Install dependencies
npm install

# Start development server (opens at http://127.0.0.1:5173)
npm run dev
```

### Production Build

```bash
# Build the frontend
npm run build

# Start the production server (serves at http://localhost:8080)
npm start
```

### ML Pipeline (Optional)

```bash
# Install Python dependencies
pip install -r requirements-ml.txt

# Train models with 5 years of data
python scripts/ml_pipeline.py --range 5y --backend baseline
```

## Deploy to Vercel

1. Push to GitHub
2. Import the repo in [vercel.com](https://vercel.com)
3. Set environment variables in Vercel dashboard (see below)
4. Deploy — Vercel will auto-detect the `vercel.json` config

### Environment Variables

Set these in your hosting platform's dashboard:

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | Server port (default: 8080) |
| `ALLOWED_ORIGIN` | No | CORS origin (default: `*`) |
| `NEWS_API_KEY` | No | [NewsAPI.org](https://newsapi.org) key for live news |
| `ALPHA_VANTAGE_API_KEY` | No | Alpha Vantage key for fundamentals |
| `FINNHUB_API_KEY` | No | Finnhub key for additional data |
| `FINBERT_ENDPOINT` | No | URL to a hosted FinBERT sentiment service |

> The app works without any API keys — it falls back to Yahoo Finance data + derived proxies.

## Tech Stack

- **Frontend**: React 19, Recharts, Lucide Icons, Vanilla CSS
- **Backend**: Node.js (pure `http` module, no Express)
- **ML Pipeline**: Python 3.10+ (pure Python, no sklearn required)
- **Build**: Vite 6
- **Deployment**: Vercel (serverless) or any Node.js host

## Project Structure

```
├── src/                    # React frontend
│   ├── App.jsx             # Main app with 7 tabs
│   ├── factors.js          # 25-feature ML model + 10-factor scoring
│   ├── marketData.js       # Yahoo Finance data fetching
│   └── index.css           # Dark theme styles
├── server/                 # Production Node.js server
│   ├── production-server.js
│   ├── ml-store.js
│   └── research-store.js
├── scripts/                # Python ML pipeline
│   └── ml_pipeline.py      # Walk-forward training + backtesting
├── data/ml/                # Model outputs (auto-generated)
├── vercel.json             # Vercel deployment config
└── vite.config.js          # Dev server with API proxy
```

## License

MIT

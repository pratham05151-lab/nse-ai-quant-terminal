import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { existsSync, readFileSync } from "node:fs";
import { mlSummary, runMlTraining } from "./server/ml-store.js";
import { logResearchSnapshot, researchSummary } from "./server/research-store.js";

function loadLocalEnv() {
  if (!existsSync(".env")) return;
  const text = readFileSync(".env", "utf8");
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf("=");
    if (index === -1) continue;
    const key = trimmed.slice(0, index).trim();
    const value = trimmed.slice(index + 1).trim();
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadLocalEnv();

const ALLOWED_RANGES = new Set([
  "5d",
  "1mo",
  "3mo",
  "6mo",
  "1y",
  "2y",
  "5y",
  "ytd",
  "max",
]);

const ALLOWED_INTERVALS = new Set(["1d", "5d", "1wk", "1mo"]);

function writeJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 8_000_000) {
        reject(new Error("Request body too large."));
        req.destroy();
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

const POSITIVE_WORDS = [
  "profit",
  "growth",
  "beat",
  "surge",
  "upgrade",
  "buyback",
  "dividend",
  "record",
  "approval",
  "bullish",
];

const NEGATIVE_WORDS = [
  "loss",
  "fall",
  "miss",
  "downgrade",
  "debt",
  "lawsuit",
  "fraud",
  "default",
  "weak",
  "bearish",
];

const SCRAPE_HEADERS = {
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,application/json;q=0.8,*/*;q=0.7",
  "Accept-Language": "en-US,en;q=0.9",
  "Cache-Control": "no-cache",
  Pragma: "no-cache",
  Referer: "https://www.nseindia.com/",
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
    "(KHTML, like Gecko) Chrome/124.0 Safari/537.36",
};

function lexicalSentiment(text) {
  const normalized = String(text || "").toLowerCase();
  const positive = POSITIVE_WORDS.reduce((total, word) => total + (normalized.includes(word) ? 1 : 0), 0);
  const negative = NEGATIVE_WORDS.reduce((total, word) => total + (normalized.includes(word) ? 1 : 0), 0);
  const total = positive + negative;
  const score = total ? (positive - negative) / total : 0;

  return {
    score,
    label: score > 0.15 ? "positive" : score < -0.15 ? "negative" : "neutral",
    confidence: total ? Math.min(0.85, 0.48 + total * 0.08) : 0.35,
    provider: "Lexicon fallback",
  };
}

async function finbertSentiment(text) {
  if (!process.env.FINBERT_ENDPOINT) return lexicalSentiment(text);

  try {
    const response = await fetch(process.env.FINBERT_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(process.env.FINBERT_API_KEY ? { Authorization: `Bearer ${process.env.FINBERT_API_KEY}` } : {}),
      },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) throw new Error(`FinBERT endpoint failed: ${response.status}`);
    const data = await response.json();
    return {
      score: Number(data.score || 0),
      label: data.label || "neutral",
      confidence: Number(data.confidence || 0.5),
      provider: data.model || "FinBERT endpoint",
    };
  } catch (error) {
    return {
      ...lexicalSentiment(text),
      provider: "Lexicon fallback; FinBERT unavailable",
      error: error.message,
    };
  }
}

function sectorFromText(text) {
  const value = String(text || "").toLowerCase();
  if (/(bank|rbi|repo|credit|loan|deposit|nbfc)/.test(value)) return "bank";
  if (/(it|tech|software|ai|cloud|nasdaq|semiconductor|dollar)/.test(value)) return "it";
  if (/(oil|gas|crude|brent|energy|refinery|ongc)/.test(value)) return "oil";
  if (/(auto|vehicle|ev|car|tractor|monsoon|subsidy)/.test(value)) return "auto";
  return "market";
}

async function loadNewsItems(symbols) {
  if (process.env.NEWS_API_KEY) {
    const query = encodeURIComponent(`India stock market NSE ${symbols.slice(0, 4).join(" OR ")}`);
    const url = `https://newsapi.org/v2/everything?q=${query}&language=en&pageSize=12&sortBy=publishedAt&apiKey=${process.env.NEWS_API_KEY}`;
    const response = await fetch(url);

    if (!response.ok) throw new Error(`News provider failed: ${response.status}`);

    const payload = await response.json();
    return {
      provider: "NewsAPI",
      configured: true,
      items: (payload.articles || []).map((article) => ({
        title: article.title,
        source: article.source?.name || "NewsAPI",
        url: article.url,
        publishedAt: article.publishedAt,
        summary: article.description || "",
        sector: sectorFromText(`${article.title} ${article.description}`),
      })),
    };
  }

  const now = new Date().toISOString();
  return {
    provider: "Demo research feed",
    configured: false,
    items: [
      {
        title: "RBI policy expectations keep rate-sensitive sectors in focus",
        source: "Demo research feed",
        url: "",
        publishedAt: now,
        sector: "bank",
        summary: "Banking names may react to policy-rate and liquidity expectations.",
      },
      {
        title: "Crude oil move may affect energy and auto margins",
        source: "Demo research feed",
        url: "",
        publishedAt: now,
        sector: "oil",
        summary: "Crude strength supports upstream producers but can pressure auto and import-heavy names.",
      },
      {
        title: "Global technology sentiment remains tied to Nasdaq and USD/INR",
        source: "Demo research feed",
        url: "",
        publishedAt: now,
        sector: "it",
        summary: "A firmer dollar can help IT exporters while global tech risk appetite drives multiples.",
      },
      {
        title: "Auto demand watch continues around rates, fuel, and rural indicators",
        source: "Demo research feed",
        url: "",
        publishedAt: now,
        sector: "auto",
        summary: "Autos remain sensitive to financing costs, fuel prices, EV policy, and monsoon conditions.",
      },
    ],
  };
}

async function loadFundamentals(symbols) {
  if (!process.env.ALPHA_VANTAGE_API_KEY) {
    return { provider: "No provider configured", configured: false, items: [] };
  }

  const items = [];
  for (const rawSymbol of symbols.slice(0, 5)) {
    const symbol = rawSymbol.replace(".NS", ".BSE");
    try {
      const url = `https://www.alphavantage.co/query?function=OVERVIEW&symbol=${encodeURIComponent(symbol)}&apikey=${process.env.ALPHA_VANTAGE_API_KEY}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (data.Symbol) {
        items.push({
          symbol: rawSymbol,
          pe: Number(data.PERatio) || null,
          eps: Number(data.EPS) || null,
          roe: Number(data.ReturnOnEquityTTM) || null,
          profitMargin: Number(data.ProfitMargin) || null,
          marketCap: Number(data.MarketCapitalization) || null,
          sourceSymbol: symbol,
        });
      }
    } catch {
      // Keep signals endpoint resilient when Alpha Vantage throttles or lacks an NSE mapping.
    }
  }

  return { provider: "Alpha Vantage", configured: true, items };
}

function parseMoney(value) {
  if (value === null || value === undefined) return null;
  const cleaned = String(value).replace(/[₹,\s]/g, "");
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function stripHtml(html) {
  return String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseFiiDiiText(text, provider, sourceUrl) {
  const rows = [];
  const regex =
    /(\d{2}-\d{2}-\d{4})\s+₹?(-?[\d,.]+)\s+₹?(-?[\d,.]+)\s+₹?(-?[\d,.]+)\s+₹?(-?[\d,.]+)\s+₹?(-?[\d,.]+)\s+₹?(-?[\d,.]+)/g;
  let match = regex.exec(text);

  while (match) {
    rows.push({
      date: match[1],
      fiiBuy: parseMoney(match[2]),
      fiiSell: parseMoney(match[3]),
      fiiNet: parseMoney(match[4]),
      diiBuy: parseMoney(match[5]),
      diiSell: parseMoney(match[6]),
      diiNet: parseMoney(match[7]),
      source: provider,
      sourceUrl,
    });
    match = regex.exec(text);
  }

  return rows;
}

async function fetchText(url) {
  const response = await fetch(url, {
    headers: SCRAPE_HEADERS,
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

async function scrapeFiiDii() {
  const sources = [
    { provider: "NSE FII/DII report", url: "https://www.nseindia.com/reports/fii-dii" },
    { provider: "Upstox FII/DII page", url: "https://upstox.com/fii-dii-data/" },
  ];

  for (const source of sources) {
    try {
      const html = await fetchText(source.url);
      const rows = parseFiiDiiText(stripHtml(html), source.provider, source.url);
      if (rows.length) {
        return {
          provider: source.provider,
          status: "live_scrape",
          rows: rows.slice(0, 30),
          latest: rows[0],
          error: "",
        };
      }
    } catch {
      // Try the next public source.
    }
  }

  return {
    provider: "No live FII/DII source",
    status: "unavailable",
    rows: [],
    latest: null,
    error: "Unable to parse FII/DII pages.",
  };
}

async function fetchNseJson(apiUrl) {
  const home = await fetch("https://www.nseindia.com/", {
    headers: SCRAPE_HEADERS,
    signal: AbortSignal.timeout(15_000),
  });
  const cookie = home.headers.get("set-cookie") || "";
  const response = await fetch(apiUrl, {
    headers: {
      ...SCRAPE_HEADERS,
      Accept: "application/json,text/plain,*/*",
      Cookie: cookie,
    },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`NSE API HTTP ${response.status}`);
  return response.json();
}

function summarizeOptionChain(payload, provider) {
  const records = payload?.records?.data || payload?.filtered?.data || [];
  const spot = Number(payload?.records?.underlyingValue || payload?.underlyingValue || 0);
  let callOi = 0;
  let putOi = 0;
  let callVolume = 0;
  let putVolume = 0;
  let atmStrike = null;
  let atmDistance = Number.POSITIVE_INFINITY;

  for (const row of records) {
    callOi += Number(row.CE?.openInterest || row.CE?.oi || 0);
    putOi += Number(row.PE?.openInterest || row.PE?.oi || 0);
    callVolume += Number(row.CE?.totalTradedVolume || row.CE?.volume || 0);
    putVolume += Number(row.PE?.totalTradedVolume || row.PE?.volume || 0);
    const strike = Number(row.strikePrice || row.sp || 0);
    const distance = Math.abs(strike - spot);
    if (strike && distance < atmDistance) {
      atmDistance = distance;
      atmStrike = strike;
    }
  }

  return {
    provider,
    status: records.length ? "live_scrape" : "empty",
    symbol: payload?.records?.underlying || "NIFTY",
    spot,
    atmStrike,
    callOi,
    putOi,
    callVolume,
    putVolume,
    pcr: callOi ? putOi / callOi : null,
    strikes: records.length,
    loadedAt: new Date().toISOString(),
  };
}

async function optionChainFromPackage(symbol = "NIFTY") {
  try {
    const mod = await import("nse-bse-api");
    const nse = new mod.NSE(".cache/nse-bse-api", { server: true, timeout: 10_000 });
    const payload = await nse.options.getOptionChain(symbol);
    await nse.exit?.();
    return summarizeOptionChain(payload, "nse-bse-api package");
  } catch {
    return null;
  }
}

async function scrapeOptionChain(symbol = "NIFTY") {
  const fromPackage = await optionChainFromPackage(symbol);
  if (fromPackage?.strikes) return fromPackage;

  try {
    const payload = await fetchNseJson(
      `https://www.nseindia.com/api/option-chain-indices?symbol=${encodeURIComponent(symbol)}`,
    );
    return summarizeOptionChain(payload, "NSE option-chain scrape");
  } catch (error) {
    return {
      provider: "No live option-chain source",
      status: "unavailable",
      symbol,
      spot: null,
      atmStrike: null,
      callOi: 0,
      putOi: 0,
      callVolume: 0,
      putVolume: 0,
      pcr: null,
      strikes: 0,
      loadedAt: new Date().toISOString(),
      error: error.message,
    };
  }
}

async function signalPayload(symbols) {
  const [news, fundamentals, institutional, options] = await Promise.all([
    loadNewsItems(symbols),
    loadFundamentals(symbols),
    scrapeFiiDii(),
    scrapeOptionChain("NIFTY"),
  ]);
  const items = await Promise.all(
    news.items.map(async (item) => ({
      ...item,
      sentiment: await finbertSentiment(`${item.title}. ${item.summary || ""}`),
    })),
  );
  const sectorImpact = {};

  for (const item of items) {
    const sector = item.sector || "market";
    sectorImpact[sector] ||= { sector, count: 0, score: 0, positive: 0, negative: 0 };
    sectorImpact[sector].count += 1;
    sectorImpact[sector].score += item.sentiment.score;
    if (item.sentiment.score > 0.15) sectorImpact[sector].positive += 1;
    if (item.sentiment.score < -0.15) sectorImpact[sector].negative += 1;
  }

  return {
    loadedAt: new Date().toISOString(),
    providers: {
      news: {
        name: news.provider,
        configured: news.configured,
        status: news.configured ? "live" : "missing_api_key",
      },
      sentiment: {
        name: process.env.FINBERT_ENDPOINT ? "Local FinBERT service" : "Lexicon fallback",
        configured: Boolean(process.env.FINBERT_ENDPOINT),
        status: items.some((item) => {
          const provider = item.sentiment.provider.toLowerCase();
          return provider.includes("finbert") && !provider.includes("unavailable");
        })
          ? "live"
          : "fallback",
      },
      fundamentals: {
        name: fundamentals.provider,
        configured: Boolean(process.env.ALPHA_VANTAGE_API_KEY),
        status: process.env.ALPHA_VANTAGE_API_KEY
          ? fundamentals.items.length
            ? "live"
            : "configured_no_rows"
          : "missing_api_key",
      },
      institutional: {
        name: institutional.provider,
        configured: true,
        status: institutional.status,
      },
      options: {
        name: options.provider,
        configured: true,
        status: options.status,
      },
    },
    news: items,
    fundamentals: fundamentals.items,
    institutional,
    options,
    sectorImpact: Object.values(sectorImpact).map((row) => ({
      ...row,
      score: row.count ? row.score / row.count : 0,
    })),
  };
}

function yahooProxyMiddleware(req, res, next) {
  const requestUrl = new URL(req.url, "http://localhost");

  if (requestUrl.pathname !== "/api/yahoo/chart") {
    next();
    return;
  }

  const symbol = requestUrl.searchParams.get("symbol");
  const range = requestUrl.searchParams.get("range") || "1y";
  const interval = requestUrl.searchParams.get("interval") || "1d";

  if (!symbol || !/^[A-Z0-9.^=&-]{1,30}$/i.test(symbol)) {
    writeJson(res, 400, { error: "Invalid or missing symbol." });
    return;
  }

  if (!ALLOWED_RANGES.has(range) || !ALLOWED_INTERVALS.has(interval)) {
    writeJson(res, 400, { error: "Unsupported Yahoo range or interval." });
    return;
  }

  const yahooUrl = new URL(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}`,
  );
  yahooUrl.searchParams.set("range", range);
  yahooUrl.searchParams.set("interval", interval);
  yahooUrl.searchParams.set("includePrePost", "false");
  yahooUrl.searchParams.set("events", "div,splits");

  fetch(yahooUrl, {
    headers: {
      Accept: "application/json",
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
        "(KHTML, like Gecko) Chrome/124.0 Safari/537.36",
    },
  })
    .then(async (response) => {
      const body = await response.text();
      res.statusCode = response.status;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=60");
      res.end(body);
    })
    .catch((error) => {
      writeJson(res, 502, {
        error: "Yahoo Finance request failed.",
        detail: error.message,
      });
    });
}

function signalProxyMiddleware(req, res, next) {
  const requestUrl = new URL(req.url, "http://localhost");

  if (requestUrl.pathname === "/api/health") {
    writeJson(res, 200, {
      ok: true,
      providers: {
        yahoo: "public chart endpoint",
        news: process.env.NEWS_API_KEY ? "configured" : "missing NEWS_API_KEY",
        finbert: process.env.FINBERT_ENDPOINT ? "configured" : "missing FINBERT_ENDPOINT",
        fundamentals: process.env.ALPHA_VANTAGE_API_KEY ? "configured" : "missing ALPHA_VANTAGE_API_KEY",
        institutional: process.env.FINNHUB_API_KEY ? "configured" : "missing FINNHUB_API_KEY",
      },
    });
    return;
  }

  if (requestUrl.pathname === "/api/research/summary") {
    writeJson(res, 200, researchSummary());
    return;
  }

  if (requestUrl.pathname === "/api/research/snapshot" && req.method === "POST") {
    readRequestBody(req)
      .then((body) => {
        const payload = body ? JSON.parse(body) : {};
        writeJson(res, 200, logResearchSnapshot(payload));
      })
      .catch((error) =>
        writeJson(res, 500, {
          error: "Research snapshot logging failed.",
          detail: error.message,
        }),
      );
    return;
  }

  if (requestUrl.pathname === "/api/ml/summary") {
    writeJson(res, 200, mlSummary());
    return;
  }

  if (requestUrl.pathname === "/api/ml/train" && req.method === "POST") {
    readRequestBody(req)
      .then((body) => {
        const payload = body ? JSON.parse(body) : {};
        return runMlTraining(payload);
      })
      .then((payload) => writeJson(res, 200, payload))
      .catch((error) =>
        writeJson(res, 500, {
          error: "ML training failed.",
          detail: error.message,
        }),
      );
    return;
  }

  if (requestUrl.pathname !== "/api/signals") {
    next();
    return;
  }

  const symbols = (requestUrl.searchParams.get("symbols") || "")
    .split(",")
    .map((symbol) => symbol.trim())
    .filter(Boolean)
    .slice(0, 20);

  signalPayload(symbols)
    .then((payload) => writeJson(res, 200, payload))
    .catch((error) =>
      writeJson(res, 500, {
        error: "Signal request failed.",
        detail: error.message,
      }),
    );
}

function yahooProxyPlugin() {
  return {
    name: "yahoo-finance-chart-proxy",
    configureServer(server) {
      server.middlewares.use(signalProxyMiddleware);
      server.middlewares.use(yahooProxyMiddleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(signalProxyMiddleware);
      server.middlewares.use(yahooProxyMiddleware);
    },
  };
}

export default defineConfig({
  plugins: [react(), yahooProxyPlugin()],
  server: {
    port: 5173,
    strictPort: false,
  },
  preview: {
    port: 4173,
    strictPort: false,
  },
});

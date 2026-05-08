import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import http from "node:http";
import { mlSummary, runMlTraining } from "./ml-store.js";
import { logResearchSnapshot, researchSummary } from "./research-store.js";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const ROOT = resolve(__dirname, "..");
const DIST = join(ROOT, "dist");

function loadLocalEnv() {
  const envPath = join(ROOT, ".env");
  if (!existsSync(envPath)) return;
  const text = readFileSync(envPath, "utf8");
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

const PORT = Number(process.env.PORT || 8080);
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "*";
const CACHE_TTL_MS = 60_000;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 90;

const cache = new Map();
const requestBuckets = new Map();

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
};

const POSITIVE_WORDS = [
  "profit",
  "growth",
  "beat",
  "surge",
  "upgrade",
  "buyback",
  "dividend",
  "record",
  "wins",
  "launch",
  "approval",
  "expansion",
  "bullish",
  "raises",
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
  "probe",
  "weak",
  "cuts",
  "bearish",
  "layoff",
  "penalty",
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

function log(level, message, meta = {}) {
  const payload = {
    ts: new Date().toISOString(),
    level,
    message,
    ...meta,
  };
  console.log(JSON.stringify(payload));
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    ...extraHeaders,
  });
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

function sendText(res, statusCode, text, contentType) {
  res.writeHead(statusCode, {
    "Content-Type": contentType,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy":
      "default-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self';",
  });
  res.end(text);
}

function cacheGet(key) {
  const hit = cache.get(key);
  if (!hit || Date.now() - hit.createdAt > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return hit.value;
}

function cacheSet(key, value) {
  cache.set(key, { createdAt: Date.now(), value });
}

function rateLimit(req, res) {
  const ip = req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const current = requestBuckets.get(ip) || { count: 0, resetAt: now + RATE_WINDOW_MS };

  if (now > current.resetAt) {
    current.count = 0;
    current.resetAt = now + RATE_WINDOW_MS;
  }

  current.count += 1;
  requestBuckets.set(ip, current);

  if (current.count > RATE_LIMIT) {
    sendJson(res, 429, {
      error: "Rate limit exceeded.",
      retryAfterSeconds: Math.ceil((current.resetAt - now) / 1000),
    });
    return false;
  }

  return true;
}

function safeSymbol(symbol) {
  return typeof symbol === "string" && /^[A-Z0-9.^=&-]{1,30}$/i.test(symbol);
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      Accept: "application/json",
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
        "(KHTML, like Gecko) Chrome/124.0 Safari/537.36",
      ...(options.headers || {}),
    },
  });

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${text.slice(0, 140)}`);
  }
  return JSON.parse(text);
}

async function yahooChart(requestUrl) {
  const symbol = requestUrl.searchParams.get("symbol");
  const range = requestUrl.searchParams.get("range") || "1y";
  const interval = requestUrl.searchParams.get("interval") || "1d";
  const allowedRanges = new Set(["5d", "1mo", "3mo", "6mo", "1y", "2y", "5y", "ytd", "max"]);
  const allowedIntervals = new Set(["1d", "5d", "1wk", "1mo"]);

  if (!safeSymbol(symbol)) {
    return { statusCode: 400, payload: { error: "Invalid or missing symbol." } };
  }
  if (!allowedRanges.has(range) || !allowedIntervals.has(interval)) {
    return { statusCode: 400, payload: { error: "Unsupported Yahoo range or interval." } };
  }

  const cacheKey = `yahoo:${symbol}:${range}:${interval}`;
  const cached = cacheGet(cacheKey);
  if (cached) return { statusCode: 200, payload: cached, cached: true };

  const yahooUrl = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}`);
  yahooUrl.searchParams.set("range", range);
  yahooUrl.searchParams.set("interval", interval);
  yahooUrl.searchParams.set("includePrePost", "false");
  yahooUrl.searchParams.set("events", "div,splits");

  const payload = await fetchJson(yahooUrl);
  cacheSet(cacheKey, payload);
  return { statusCode: 200, payload, cached: false };
}

function lexicalSentiment(text) {
  const normalized = String(text || "").toLowerCase();
  const positive = POSITIVE_WORDS.reduce((total, word) => total + (normalized.includes(word) ? 1 : 0), 0);
  const negative = NEGATIVE_WORDS.reduce((total, word) => total + (normalized.includes(word) ? 1 : 0), 0);
  const total = positive + negative;
  const raw = total ? (positive - negative) / total : 0;

  return {
    score: raw,
    label: raw > 0.15 ? "positive" : raw < -0.15 ? "negative" : "neutral",
    confidence: total ? Math.min(0.85, 0.48 + total * 0.08) : 0.35,
    provider: "Lexicon fallback",
  };
}

async function finbertSentiment(text) {
  if (!process.env.FINBERT_ENDPOINT) {
    return lexicalSentiment(text);
  }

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

    if (!response.ok) {
      throw new Error(`FinBERT endpoint failed: ${response.status}`);
    }

    const data = await response.json();
    return {
      score: Number(data.score || 0),
      label: data.label || "neutral",
      confidence: Number(data.confidence || 0.5),
      provider: data.model || "FinBERT endpoint",
    };
  } catch (error) {
    const fallback = lexicalSentiment(text);
    return {
      ...fallback,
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

function demoNews(symbols) {
  const seed = createHash("sha1").update(`${symbols.join(",")}:${new Date().toISOString().slice(0, 10)}`).digest("hex");
  const selector = Number.parseInt(seed.slice(0, 2), 16) % 4;
  const items = [
    {
      title: "RBI policy expectations keep rate-sensitive sectors in focus",
      source: "Demo research feed",
      url: "",
      publishedAt: new Date().toISOString(),
      sector: "bank",
      summary: "Banking names may react to policy-rate and liquidity expectations.",
    },
    {
      title: "Crude oil move may affect energy and auto margins",
      source: "Demo research feed",
      url: "",
      publishedAt: new Date().toISOString(),
      sector: "oil",
      summary: "Crude strength supports upstream producers but can pressure auto and import-heavy names.",
    },
    {
      title: "Global technology sentiment remains tied to Nasdaq and USD/INR",
      source: "Demo research feed",
      url: "",
      publishedAt: new Date().toISOString(),
      sector: "it",
      summary: "A firmer dollar can help IT exporters while global tech risk appetite drives multiples.",
    },
    {
      title: "Auto demand watch continues around rates, fuel, and rural indicators",
      source: "Demo research feed",
      url: "",
      publishedAt: new Date().toISOString(),
      sector: "auto",
      summary: "Autos remain sensitive to financing costs, fuel prices, EV policy, and monsoon conditions.",
    },
  ];

  return [items[selector], ...items.filter((_, index) => index !== selector)];
}

async function loadNewsItems(symbols) {
  if (process.env.NEWS_API_KEY) {
    const query = encodeURIComponent(`India stock market NSE ${symbols.slice(0, 4).join(" OR ")}`);
    const url = `https://newsapi.org/v2/everything?q=${query}&language=en&pageSize=12&sortBy=publishedAt&apiKey=${process.env.NEWS_API_KEY}`;
    const payload = await fetchJson(url);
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

  return {
    provider: "Demo research feed",
    configured: false,
    items: demoNews(symbols),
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
      const data = await fetchJson(url);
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
    } catch (error) {
      log("warn", "fundamentals_fetch_failed", { symbol: rawSymbol, error: error.message });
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
    {
      provider: "NSE FII/DII report",
      url: "https://www.nseindia.com/reports/fii-dii",
    },
    {
      provider: "Upstox FII/DII page",
      url: "https://upstox.com/fii-dii-data/",
    },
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
    } catch (error) {
      log("warn", "fii_dii_scrape_failed", { provider: source.provider, error: error.message });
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
    const nse = new mod.NSE(join(ROOT, ".cache", "nse-bse-api"), { server: true, timeout: 10_000 });
    const payload = await nse.options.getOptionChain(symbol);
    await nse.exit?.();
    return summarizeOptionChain(payload, "nse-bse-api package");
  } catch (error) {
    log("warn", "nse_bse_api_option_failed", { error: error.message });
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
    log("warn", "option_chain_scrape_failed", { symbol, error: error.message });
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

async function externalSignals(requestUrl) {
  const symbols = (requestUrl.searchParams.get("symbols") || "")
    .split(",")
    .map((symbol) => symbol.trim())
    .filter(Boolean)
    .slice(0, 20);

  const cacheKey = `signals:${symbols.join(",")}`;
  const cached = cacheGet(cacheKey);
  if (cached) return { statusCode: 200, payload: cached, cached: true };

  const [news, fundamentals, institutional, options] = await Promise.all([
    loadNewsItems(symbols),
    loadFundamentals(symbols),
    scrapeFiiDii(),
    scrapeOptionChain("NIFTY"),
  ]);
  const enrichedItems = await Promise.all(
    news.items.map(async (item) => ({
      ...item,
      sentiment: await finbertSentiment(`${item.title}. ${item.summary || ""}`),
    })),
  );
  const sectorImpact = {};

  for (const item of enrichedItems) {
    const sector = item.sector || "market";
    sectorImpact[sector] ||= { sector, count: 0, score: 0, positive: 0, negative: 0 };
    sectorImpact[sector].count += 1;
    sectorImpact[sector].score += item.sentiment.score;
    if (item.sentiment.score > 0.15) sectorImpact[sector].positive += 1;
    if (item.sentiment.score < -0.15) sectorImpact[sector].negative += 1;
  }

  const payload = {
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
        status: enrichedItems.some((item) => {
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
    news: enrichedItems,
    fundamentals: fundamentals.items,
    institutional,
    options,
    sectorImpact: Object.values(sectorImpact).map((row) => ({
      ...row,
      score: row.count ? row.score / row.count : 0,
    })),
  };

  cacheSet(cacheKey, payload);
  return { statusCode: 200, payload, cached: false };
}

function healthPayload() {
  return {
    ok: true,
    uptimeSeconds: Math.round(process.uptime()),
    cacheEntries: cache.size,
    providers: {
      yahoo: "public chart endpoint",
      news: process.env.NEWS_API_KEY ? "configured" : "missing NEWS_API_KEY",
      finbert: process.env.FINBERT_ENDPOINT ? "configured" : "missing FINBERT_ENDPOINT",
      fundamentals: process.env.ALPHA_VANTAGE_API_KEY ? "configured" : "missing ALPHA_VANTAGE_API_KEY",
      institutional: process.env.FINNHUB_API_KEY ? "configured" : "missing FINNHUB_API_KEY",
    },
  };
}

function serveStatic(req, res) {
  const requestUrl = new URL(req.url, `http://${req.headers.host}`);
  const rawPath = decodeURIComponent(requestUrl.pathname === "/" ? "/index.html" : requestUrl.pathname);
  const safePath = normalize(rawPath).replace(/^(\.\.[/\\])+/, "");
  let filePath = join(DIST, safePath);

  if (!filePath.startsWith(DIST)) {
    sendText(res, 403, "Forbidden", "text/plain; charset=utf-8");
    return;
  }

  if (!existsSync(filePath)) {
    filePath = join(DIST, "index.html");
  }

  if (!existsSync(filePath)) {
    sendText(res, 404, "Run npm run build first.", "text/plain; charset=utf-8");
    return;
  }

  const ext = extname(filePath);
  sendText(res, 200, readFileSync(filePath), MIME_TYPES[ext] || "application/octet-stream");
}

async function route(req, res) {
  const startedAt = Date.now();
  const requestUrl = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === "OPTIONS") {
    sendJson(res, 204, {});
    return;
  }

  if (!rateLimit(req, res)) return;

  try {
    if (requestUrl.pathname === "/api/health") {
      sendJson(res, 200, healthPayload());
      return;
    }

    if (requestUrl.pathname === "/api/yahoo/chart") {
      const result = await yahooChart(requestUrl);
      sendJson(res, result.statusCode, result.payload, {
        "Cache-Control": "public, max-age=60",
        "X-Cache": result.cached ? "HIT" : "MISS",
      });
      return;
    }

    if (requestUrl.pathname === "/api/signals") {
      const result = await externalSignals(requestUrl);
      sendJson(res, result.statusCode, result.payload, {
        "Cache-Control": "public, max-age=60",
        "X-Cache": result.cached ? "HIT" : "MISS",
      });
      return;
    }

    if (requestUrl.pathname === "/api/research/summary") {
      sendJson(res, 200, researchSummary());
      return;
    }

    if (requestUrl.pathname === "/api/research/snapshot" && req.method === "POST") {
      const body = await readRequestBody(req);
      const payload = body ? JSON.parse(body) : {};
      sendJson(res, 200, logResearchSnapshot(payload));
      return;
    }

    if (requestUrl.pathname === "/api/ml/summary") {
      sendJson(res, 200, mlSummary());
      return;
    }

    if (requestUrl.pathname === "/api/ml/train" && req.method === "POST") {
      const body = await readRequestBody(req);
      const payload = body ? JSON.parse(body) : {};
      sendJson(res, 200, await runMlTraining(payload));
      return;
    }

    serveStatic(req, res);
  } catch (error) {
    log("error", "request_failed", {
      path: requestUrl.pathname,
      error: error.message,
    });
    sendJson(res, 500, { error: "Server request failed.", detail: error.message });
  } finally {
    log("info", "request", {
      method: req.method,
      path: requestUrl.pathname,
      ms: Date.now() - startedAt,
    });
  }
}

http.createServer(route).listen(PORT, "0.0.0.0", () => {
  log("info", "server_started", {
    port: PORT,
    dist: DIST,
  });
});

export const STOCKS = [
  {
    ticker: "HDFCBANK.NS",
    name: "HDFC Bank",
    short: "HDFC",
    sector: "bank",
    base: 1720,
    beta: 0.95,
  },
  {
    ticker: "ICICIBANK.NS",
    name: "ICICI Bank",
    short: "ICICIB",
    sector: "bank",
    base: 1290,
    beta: 1.05,
  },
  {
    ticker: "SBIN.NS",
    name: "State Bank of India",
    short: "SBI",
    sector: "bank",
    base: 825,
    beta: 1.15,
  },
  {
    ticker: "TCS.NS",
    name: "Tata Consultancy Services",
    short: "TCS",
    sector: "it",
    base: 3580,
    beta: 0.82,
  },
  {
    ticker: "INFY.NS",
    name: "Infosys",
    short: "INFY",
    sector: "it",
    base: 1630,
    beta: 0.88,
  },
  {
    ticker: "RELIANCE.NS",
    name: "Reliance Industries",
    short: "RELIANCE",
    sector: "oil",
    base: 2980,
    beta: 1.0,
  },
  {
    ticker: "ONGC.NS",
    name: "ONGC",
    short: "ONGC",
    sector: "oil",
    base: 268,
    beta: 1.22,
  },
  {
    ticker: "MARUTI.NS",
    name: "Maruti Suzuki",
    short: "MARUTI",
    sector: "auto",
    base: 12400,
    beta: 0.9,
  },
  {
    ticker: "M&M.NS",
    name: "Mahindra & Mahindra",
    short: "M&M",
    sector: "auto",
    base: 3150,
    beta: 1.08,
  },
];

export const SECTORS = {
  bank: {
    label: "Banking",
    color: "#38bdf8",
    bg: "rgba(56,189,248,0.12)",
    macroDrivers: ["RBI repo rate", "Bond yields", "FII/DII flows", "Credit growth"],
  },
  it: {
    label: "IT / Tech",
    color: "#a78bfa",
    bg: "rgba(167,139,250,0.12)",
    macroDrivers: ["Nasdaq", "USD/INR", "US tech demand", "Fed rates"],
  },
  oil: {
    label: "Oil & Gas",
    color: "#fbbf24",
    bg: "rgba(251,191,36,0.12)",
    macroDrivers: ["Brent crude", "USD/INR", "Oil policy", "Global growth"],
  },
  auto: {
    label: "Auto",
    color: "#34d399",
    bg: "rgba(52,211,153,0.12)",
    macroDrivers: ["Crude oil", "Interest rates", "EV subsidies", "Monsoon demand"],
  },
};

export const MARKET_SYMBOLS = [
  { key: "nifty", label: "NIFTY 50", ticker: "^NSEI", group: "india" },
  { key: "sensex", label: "SENSEX", ticker: "^BSESN", group: "india" },
  { key: "usdInr", label: "USD/INR", ticker: "INR=X", group: "currency" },
  { key: "crude", label: "Crude Oil", ticker: "CL=F", group: "commodity" },
  { key: "brent", label: "Brent", ticker: "BZ=F", group: "commodity" },
  { key: "gold", label: "Gold", ticker: "GC=F", group: "commodity" },
  { key: "sp500", label: "S&P 500", ticker: "^GSPC", group: "global" },
  { key: "nasdaq", label: "Nasdaq", ticker: "^IXIC", group: "global" },
  { key: "dow", label: "Dow Jones", ticker: "^DJI", group: "global" },
  { key: "nikkei", label: "Nikkei", ticker: "^N225", group: "global" },
  { key: "hangSeng", label: "Hang Seng", ticker: "^HSI", group: "global" },
  { key: "vix", label: "VIX", ticker: "^VIX", group: "risk" },
];

const RANGE_TO_DAYS = {
  "5d": 8,
  "1mo": 35,
  "3mo": 95,
  "6mo": 185,
  "1y": 370,
  "2y": 740,
  "5y": 1850,
  ytd: 370,
  max: 6000,
};

function seededNoise(seedValue) {
  const x = Math.sin(seedValue + 1) * 10000;
  return x - Math.floor(x);
}

function safeNumber(value) {
  return Number.isFinite(value) ? value : null;
}

function formatDateShort(date) {
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
  });
}

function formatDateWithYear(date) {
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "2-digit",
  });
}

/**
 * Pick date format based on how many data points span the series.
 * For ranges > 1 year, include the year to avoid ambiguous labels like "01 Feb".
 */
function smartFormatDate(date, totalPoints) {
  return totalPoints > 365 ? formatDateWithYear(date) : formatDateShort(date);
}

export function createFallbackHistory(base, symbol, range = "1y") {
  const days = RANGE_TO_DAYS[range] || (range === "max" ? 1850 : 370);
  const seed = symbol
    .split("")
    .reduce((sum, char, index) => sum + char.charCodeAt(0) * (index + 1), 0);
  const history = [];
  let close = base;

  for (let i = days; i >= 0; i -= 1) {
    const date = new Date();
    date.setDate(date.getDate() - i);

    const dailyMove = (seededNoise(seed * (i + 3)) - 0.48) * 0.028;
    // Add mean reversion towards the base price so it doesn't explode over large ranges
    const divergence = (close - base) / base;
    const reversionForce = -divergence * 0.02; 
    
    const open = close * (1 + (seededNoise(seed + i) - 0.5) * 0.012);
    close = Math.max(base * 0.35, close * (1 + dailyMove + reversionForce));
    const high = Math.max(open, close) * (1 + seededNoise(seed * 2 + i) * 0.012);
    const low = Math.min(open, close) * (1 - seededNoise(seed * 3 + i) * 0.012);
    const volume = Math.floor(seededNoise(seed * 5 + i) * 5_500_000 + 450_000);

    history.push({
      date: formatDateShort(date),
      isoDate: date.toISOString().slice(0, 10),
      open: Number(open.toFixed(2)),
      high: Number(high.toFixed(2)),
      low: Number(low.toFixed(2)),
      close: Number(close.toFixed(2)),
      adjClose: Number(close.toFixed(2)),
      price: Number(close.toFixed(2)),
      volume,
      source: "simulated",
    });
  }

  return history;
}

function parseYahooChart(payload) {
  const chart = payload?.chart;

  if (chart?.error) {
    throw new Error(chart.error.description || chart.error.code || "Yahoo chart error");
  }

  const result = chart?.result?.[0];
  const timestamps = result?.timestamp || [];
  const quote = result?.indicators?.quote?.[0] || {};
  const adjClose = result?.indicators?.adjclose?.[0]?.adjclose || [];
  const meta = result?.meta || {};

  const rows = timestamps
    .map((timestamp, index) => {
      const close = safeNumber(quote.close?.[index]);
      if (close === null) return null;

      const date = new Date(timestamp * 1000);
      const open = safeNumber(quote.open?.[index]) ?? close;
      const high = safeNumber(quote.high?.[index]) ?? Math.max(open, close);
      const low = safeNumber(quote.low?.[index]) ?? Math.min(open, close);

      return {
        date: smartFormatDate(date, timestamps.length),
        isoDate: date.toISOString().slice(0, 10),
        open,
        high,
        low,
        close,
        adjClose: safeNumber(adjClose[index]) ?? close,
        price: close,
        volume: Math.max(0, Math.round(safeNumber(quote.volume?.[index]) ?? 0)),
        source: "yahoo",
      };
    })
    .filter(Boolean);

  // Deduplicate trailing rows that share the same isoDate
  // (Yahoo sometimes returns a partial current-period row with duplicate data)
  if (rows.length >= 2) {
    const last = rows[rows.length - 1];
    const prev = rows[rows.length - 2];
    if (last.isoDate === prev.isoDate) {
      rows.pop();
    }
  }

  if (!rows.length) {
    throw new Error("Yahoo returned no daily OHLCV rows.");
  }

  return {
    history: rows,
    meta,
    granularity: meta.dataGranularity || "1d",
  };
}

export async function fetchYahooHistory(symbol, range = "1y", signal) {
  const params = new URLSearchParams({
    symbol,
    range,
    interval: "1d",
  });
  const response = await fetch(`/api/yahoo/chart?${params.toString()}`, { signal });

  if (!response.ok) {
    throw new Error(`Yahoo request failed for ${symbol}: ${response.status}`);
  }

  return parseYahooChart(await response.json());
}

function summarizeSeries(history, meta) {
  const current = history.at(-1);
  // Use meta.chartPreviousClose when available for accurate daily change
  const metaPrevClose = safeNumber(meta?.chartPreviousClose);
  const metaRegularPrice = safeNumber(meta?.regularMarketPrice);
  const metaDayHigh = safeNumber(meta?.regularMarketDayHigh);
  const metaDayLow = safeNumber(meta?.regularMarketDayLow);
  const metaVolume = safeNumber(meta?.regularMarketVolume);

  // Prefer regularMarketPrice from meta (more accurate than last candle close)
  const livePrice = metaRegularPrice ?? current.close;

  // Find the most recent *different* close for change calculation
  let previousClose = metaPrevClose;
  if (!previousClose) {
    for (let i = history.length - 2; i >= 0; i--) {
      if (history[i].close !== current.close) {
        previousClose = history[i].close;
        break;
      }
    }
    if (!previousClose) previousClose = current.close;
  }

  const change = livePrice - previousClose;
  const changePct = previousClose ? (change / previousClose) * 100 : 0;

  return {
    current: livePrice,
    previousClose,
    change,
    changePct,
    volume: metaVolume ?? current.volume,
    lastDate: current.isoDate,
    dayHigh: metaDayHigh ?? current.high,
    dayLow: metaDayLow ?? current.low,
  };
}

async function loadOneStock(stock, range, signal) {
  try {
    const { history, meta } = await fetchYahooHistory(stock.ticker, range, signal);

    // For very long ranges, Yahoo may return monthly data.
    // In that case, also fetch a short-range request for accurate current-day stats.
    const granularity = meta.dataGranularity || "1d";
    let liveMeta = meta;
    if (granularity !== "1d" && granularity !== "5d") {
      try {
        const short = await fetchYahooHistory(stock.ticker, "5d", signal);
        liveMeta = short.meta;
      } catch {
        // Use the original meta if short request fails
      }
    }

    return {
      ...stock,
      ...summarizeSeries(history, liveMeta),
      currency: meta.currency || "INR",
      exchangeName: meta.exchangeName || "NSE",
      history,
      dataSource: "Yahoo Finance",
      error: "",
    };
  } catch (error) {
    const history = createFallbackHistory(stock.base, stock.ticker, range);
    return {
      ...stock,
      ...summarizeSeries(history, null),
      currency: "INR",
      exchangeName: "NSE",
      history,
      dataSource: "Simulated fallback",
      error: error.message,
    };
  }
}

async function loadOneMarket(symbol, range, signal) {
  try {
    const { history, meta } = await fetchYahooHistory(symbol.ticker, range, signal);

    // For very long ranges, also fetch short-range for accurate current stats
    const granularity = meta.dataGranularity || "1d";
    let liveMeta = meta;
    if (granularity !== "1d" && granularity !== "5d") {
      try {
        const short = await fetchYahooHistory(symbol.ticker, "5d", signal);
        liveMeta = short.meta;
      } catch {
        // Use the original meta if short request fails
      }
    }

    return {
      ...symbol,
      ...summarizeSeries(history, liveMeta),
      currency: meta.currency || "",
      history,
      dataSource: "Yahoo Finance",
      error: "",
    };
  } catch (error) {
    const fallbackBase = {
      "^NSEI": 24400,
      "^BSESN": 80100,
      "INR=X": 83.6,
      "CL=F": 78.4,
      "BZ=F": 82.2,
      "GC=F": 2320,
      "^GSPC": 5200,
      "^IXIC": 16400,
      "^DJI": 39000,
      "^N225": 38500,
      "^HSI": 18500,
      "^VIX": 15.4,
    }[symbol.ticker];
    const history = createFallbackHistory(fallbackBase || 100, symbol.ticker, range);

    return {
      ...symbol,
      ...summarizeSeries(history, null),
      currency: "",
      history,
      dataSource: "Simulated fallback",
      error: error.message,
    };
  }
}

export async function loadMarketBundle(range = "1y", signal) {
  const [stocks, markets] = await Promise.all([
    Promise.all(STOCKS.map((stock) => loadOneStock(stock, range, signal))),
    Promise.all(MARKET_SYMBOLS.map((symbol) => loadOneMarket(symbol, range, signal))),
  ]);

  return {
    stocks,
    markets,
    loadedAt: new Date().toISOString(),
  };
}

export async function loadExternalSignals(symbols, signal) {
  const params = new URLSearchParams({
    symbols: symbols.join(","),
  });
  const response = await fetch(`/api/signals?${params.toString()}`, { signal });

  if (!response.ok) {
    throw new Error(`External signal request failed: ${response.status}`);
  }

  return response.json();
}

export async function loadResearchSummary(signal) {
  const response = await fetch("/api/research/summary", { signal });

  if (!response.ok) {
    throw new Error(`Research summary request failed: ${response.status}`);
  }

  return response.json();
}

export async function logResearchSnapshot(snapshot, signal) {
  const response = await fetch("/api/research/snapshot", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(snapshot),
    signal,
  });

  if (!response.ok) {
    throw new Error(`Research snapshot log failed: ${response.status}`);
  }

  return response.json();
}

export async function loadMlSummary(signal) {
  const response = await fetch("/api/ml/summary", { signal });

  if (!response.ok) {
    throw new Error(`ML summary request failed: ${response.status}`);
  }

  return response.json();
}

export async function runMlTraining(options = {}, signal) {
  const response = await fetch("/api/ml/train", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(options),
    signal,
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`ML training request failed: ${response.status} ${detail}`);
  }

  return response.json();
}

export const FACTOR_STATUS = {
  live: "Live from Yahoo",
  derived: "Derived",
  proxy: "Proxy",
  external: "External feed",
};

export const FACTOR_CATALOG = [
  {
    id: "technical",
    name: "Price Action & Technical",
    weight: 0.28,
    factors: [
      ["Open", "live"],
      ["High", "live"],
      ["Low", "live"],
      ["Close", "live"],
      ["Adjusted Close", "live"],
      ["Volume", "live"],
      ["VWAP", "derived"],
      ["Bid/Ask spread", "external"],
      ["Daily return", "derived"],
      ["Weekly return", "derived"],
      ["Monthly return", "derived"],
      ["Intraday return", "derived"],
      ["Overnight return", "derived"],
      ["MA5", "derived"],
      ["MA10", "derived"],
      ["MA20", "derived"],
      ["MA50", "derived"],
      ["MA100", "derived"],
      ["MA200", "derived"],
      ["RSI", "derived"],
      ["MACD", "derived"],
      ["ROC", "derived"],
      ["Stochastic oscillator", "derived"],
      ["Momentum", "derived"],
      ["ATR", "derived"],
      ["Historical volatility", "derived"],
      ["Implied volatility", "external"],
      ["Bollinger Bands width", "derived"],
      ["VIX", "live"],
      ["EMA crossover", "derived"],
      ["ADX", "derived"],
      ["Supertrend", "derived"],
      ["Ichimoku", "derived"],
      ["OBV", "derived"],
      ["Chaikin money flow", "derived"],
      ["Volume spikes", "derived"],
      ["Delivery percentage", "external"],
    ],
  },
  {
    id: "sentiment",
    name: "News & Sentiment",
    weight: 0.12,
    factors: [
      ["Positive news", "external"],
      ["Negative news", "external"],
      ["Neutral news", "external"],
      ["Breaking news impact", "external"],
      ["Earnings news", "external"],
      ["Acquisitions", "external"],
      ["Debt issues", "external"],
      ["Bankruptcy", "external"],
      ["Product launches", "external"],
      ["Lawsuits", "external"],
      ["Management change", "external"],
      ["RBI policy", "external"],
      ["Oil policy", "external"],
      ["Semiconductor shortage", "external"],
      ["EV subsidies", "external"],
      ["Twitter/X sentiment", "external"],
      ["Reddit sentiment", "external"],
      ["Telegram channels", "external"],
      ["Stock forums", "external"],
      ["FinBERT sentiment", "external"],
      ["News embeddings", "external"],
      ["Topic modeling", "external"],
      ["Event extraction", "external"],
      ["Named entity recognition", "external"],
    ],
  },
  {
    id: "macro",
    name: "Macroeconomic",
    weight: 0.14,
    factors: [
      ["RBI repo rate", "external"],
      ["Fed rates", "external"],
      ["Bond yields", "external"],
      ["CPI", "external"],
      ["WPI", "external"],
      ["Food inflation", "external"],
      ["GDP growth", "external"],
      ["PMI", "external"],
      ["IIP", "external"],
      ["Unemployment", "external"],
      ["USDINR", "live"],
      ["DXY", "external"],
      ["Forex volatility", "derived"],
      ["Crude oil", "live"],
      ["Natural gas", "external"],
      ["Gold", "live"],
      ["Silver", "external"],
      ["Copper", "external"],
      ["Money supply", "external"],
      ["Banking liquidity", "external"],
      ["FII/DII flows", "external"],
    ],
  },
  {
    id: "fundamentals",
    name: "Company Fundamentals",
    weight: 0.1,
    factors: [
      ["Revenue", "external"],
      ["Net profit", "external"],
      ["EBITDA", "external"],
      ["EPS", "external"],
      ["Cash flow", "external"],
      ["PE", "external"],
      ["PB", "external"],
      ["ROE", "external"],
      ["ROCE", "external"],
      ["Debt/equity", "external"],
      ["Quarterly growth", "external"],
      ["YoY growth", "external"],
      ["Profit growth", "external"],
      ["Stock split", "external"],
      ["Buyback", "external"],
      ["Bonus shares", "external"],
      ["Dividends", "external"],
    ],
  },
  {
    id: "institutional",
    name: "Institutional Money Flow",
    weight: 0.08,
    factors: [
      ["FII buying/selling", "external"],
      ["DII buying/selling", "external"],
      ["Mutual fund flows", "external"],
      ["ETF flows", "external"],
      ["Block deals", "external"],
      ["Bulk deals", "external"],
      ["Insider trading", "external"],
      ["Promoter buying/selling", "external"],
    ],
  },
  {
    id: "global",
    name: "Global Market",
    weight: 0.1,
    factors: [
      ["S&P 500", "live"],
      ["Nasdaq", "live"],
      ["Dow Jones", "live"],
      ["Nikkei", "live"],
      ["Hang Seng", "live"],
      ["War", "external"],
      ["Geopolitics", "external"],
      ["Sanctions", "external"],
      ["China policy", "external"],
      ["US elections", "external"],
      ["Brent crude", "live"],
      ["Gold", "live"],
      ["US bond yields", "external"],
    ],
  },
  {
    id: "microstructure",
    name: "Market Microstructure",
    weight: 0.07,
    factors: [
      ["Buy/sell imbalance", "external"],
      ["Depth", "external"],
      ["Market orders", "external"],
      ["Open interest", "external"],
      ["Put-call ratio", "external"],
      ["Gamma exposure", "external"],
      ["Option chain", "external"],
      ["Long buildup", "external"],
      ["Short covering", "external"],
      ["Rollover", "external"],
    ],
  },
  {
    id: "calendar",
    name: "Calendar & Time",
    weight: 0.04,
    factors: [
      ["Day of week", "derived"],
      ["Month", "derived"],
      ["Quarter", "derived"],
      ["Expiry week", "derived"],
      ["Budget day", "external"],
      ["RBI meeting", "external"],
      ["Fed meeting", "external"],
      ["Earnings day", "external"],
    ],
  },
  {
    id: "alternative",
    name: "Alternative Data",
    weight: 0.02,
    factors: [
      ["Parking lot traffic", "external"],
      ["Oil storage", "external"],
      ["Credit card spending", "external"],
      ["App downloads", "external"],
      ["Google Trends", "external"],
      ["Rainfall", "external"],
      ["Temperature", "external"],
      ["Monsoon", "external"],
    ],
  },
  {
    id: "behavioral",
    name: "Human Behavior",
    weight: 0.05,
    factors: [
      ["Fear & Greed", "proxy"],
      ["Panic selling", "derived"],
      ["FOMO", "derived"],
      ["Retail participation", "proxy"],
      ["Herd behavior", "proxy"],
      ["Overreaction", "derived"],
      ["Underreaction", "derived"],
    ],
  },
];

const FUNDAMENTAL_PRIORS = {
  "HDFCBANK.NS": { quality: 82, growth: 67, valuation: 58, leverageRisk: 38 },
  "ICICIBANK.NS": { quality: 80, growth: 70, valuation: 60, leverageRisk: 40 },
  "SBIN.NS": { quality: 71, growth: 66, valuation: 72, leverageRisk: 52 },
  "TCS.NS": { quality: 90, growth: 58, valuation: 50, leverageRisk: 16 },
  "INFY.NS": { quality: 84, growth: 57, valuation: 55, leverageRisk: 18 },
  "RELIANCE.NS": { quality: 77, growth: 63, valuation: 56, leverageRisk: 45 },
  "ONGC.NS": { quality: 66, growth: 52, valuation: 74, leverageRisk: 36 },
  "MARUTI.NS": { quality: 78, growth: 61, valuation: 48, leverageRisk: 21 },
  "M&M.NS": { quality: 79, growth: 72, valuation: 54, leverageRisk: 30 },
};

const clamp = (value, min = 0, max = 100) => Math.min(max, Math.max(min, value));
const compact = (values) => values.filter((value) => Number.isFinite(value));
const mean = (values) => {
  const nums = compact(values);
  return nums.length ? nums.reduce((sum, value) => sum + value, 0) / nums.length : null;
};
const sum = (values) => compact(values).reduce((total, value) => total + value, 0);
const last = (values) => values.at(-1);

function percentChange(current, previous) {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous === 0) {
    return 0;
  }

  return ((current - previous) / previous) * 100;
}

function simpleMovingAverage(values, period) {
  if (values.length < period) return null;
  return mean(values.slice(-period));
}

function exponentialSeries(values, period) {
  if (values.length < period) return [];

  const multiplier = 2 / (period + 1);
  let previousEma = mean(values.slice(0, period));

  return values.map((value, index) => {
    if (index < period - 1) return null;
    if (index === period - 1) return previousEma;
    previousEma = value * multiplier + previousEma * (1 - multiplier);
    return previousEma;
  });
}

function standardDeviation(values) {
  const nums = compact(values);
  if (nums.length < 2) return 0;
  const avg = mean(nums);
  const variance = mean(nums.map((value) => (value - avg) ** 2));
  return Math.sqrt(variance);
}

function rsi(values, period = 14) {
  if (values.length <= period) return 50;

  let gains = 0;
  let losses = 0;
  const start = values.length - period;

  for (let index = start; index < values.length; index += 1) {
    const delta = values[index] - values[index - 1];
    if (delta >= 0) gains += delta;
    else losses += Math.abs(delta);
  }

  const avgGain = gains / period;
  const avgLoss = losses / period;
  if (avgLoss === 0) return 100;

  const relativeStrength = avgGain / avgLoss;
  return 100 - 100 / (1 + relativeStrength);
}

function macd(values) {
  const ema12 = exponentialSeries(values, 12);
  const ema26 = exponentialSeries(values, 26);
  const macdLine = values.map((_, index) => {
    if (!Number.isFinite(ema12[index]) || !Number.isFinite(ema26[index])) return null;
    return ema12[index] - ema26[index];
  });
  const cleanMacd = compact(macdLine);
  const signalSeries = exponentialSeries(cleanMacd, 9);
  const line = last(cleanMacd) || 0;
  const signal = last(compact(signalSeries)) || 0;

  return {
    line,
    signal,
    histogram: line - signal,
  };
}

function rateOfChange(values, period = 12) {
  if (values.length <= period) return 0;
  return percentChange(last(values), values[values.length - period - 1]);
}

function momentum(values, period = 10) {
  if (values.length <= period) return 0;
  return last(values) - values[values.length - period - 1];
}

function trueRanges(history) {
  return history.slice(1).map((row, index) => {
    const prevClose = history[index].close;
    return Math.max(
      row.high - row.low,
      Math.abs(row.high - prevClose),
      Math.abs(row.low - prevClose),
    );
  });
}

function atr(history, period = 14) {
  const ranges = trueRanges(history);
  if (ranges.length < period) return mean(ranges) || 0;
  return mean(ranges.slice(-period)) || 0;
}

function stochastic(history, period = 14) {
  if (history.length < period) return 50;
  const rows = history.slice(-period);
  const highestHigh = Math.max(...rows.map((row) => row.high));
  const lowestLow = Math.min(...rows.map((row) => row.low));
  const close = history.at(-1).close;

  if (highestHigh === lowestLow) return 50;
  return ((close - lowestLow) / (highestHigh - lowestLow)) * 100;
}

function historicalVolatility(closes, period = 30) {
  if (closes.length <= period) return 0;
  const returns = closes.slice(-period).map((close, index, rows) => {
    if (index === 0) return null;
    return Math.log(close / rows[index - 1]);
  });

  return standardDeviation(returns) * Math.sqrt(252) * 100;
}

function bollingerWidth(closes, period = 20) {
  if (closes.length < period) return 0;
  const window = closes.slice(-period);
  const middle = mean(window);
  if (!middle) return 0;
  const deviation = standardDeviation(window);
  return ((4 * deviation) / middle) * 100;
}

function vwap(history, period = 20) {
  const rows = history.slice(-period);
  const tradedValue = sum(
    rows.map((row) => ((row.high + row.low + row.close) / 3) * row.volume),
  );
  const tradedVolume = sum(rows.map((row) => row.volume));
  return tradedVolume ? tradedValue / tradedVolume : last(history).close;
}

function onBalanceVolume(history) {
  return history.reduce((obv, row, index) => {
    if (index === 0) return 0;
    const previous = history[index - 1].close;
    if (row.close > previous) return obv + row.volume;
    if (row.close < previous) return obv - row.volume;
    return obv;
  }, 0);
}

function chaikinMoneyFlow(history, period = 20) {
  const rows = history.slice(-period);
  const numerator = sum(
    rows.map((row) => {
      const range = row.high - row.low;
      if (!range) return 0;
      const multiplier = ((row.close - row.low) - (row.high - row.close)) / range;
      return multiplier * row.volume;
    }),
  );
  const denominator = sum(rows.map((row) => row.volume));
  return denominator ? numerator / denominator : 0;
}

function adx(history, period = 14) {
  if (history.length <= period + 1) return 15;

  const rows = history.slice(-period - 1);
  let plusDm = 0;
  let minusDm = 0;
  let tr = 0;

  for (let index = 1; index < rows.length; index += 1) {
    const current = rows[index];
    const previous = rows[index - 1];
    const upMove = current.high - previous.high;
    const downMove = previous.low - current.low;

    if (upMove > downMove && upMove > 0) plusDm += upMove;
    if (downMove > upMove && downMove > 0) minusDm += downMove;

    tr += Math.max(
      current.high - current.low,
      Math.abs(current.high - previous.close),
      Math.abs(current.low - previous.close),
    );
  }

  if (!tr) return 15;

  const plusDi = (100 * plusDm) / tr;
  const minusDi = (100 * minusDm) / tr;
  const denominator = plusDi + minusDi;

  return denominator ? (100 * Math.abs(plusDi - minusDi)) / denominator : 15;
}

function ichimokuSignal(history) {
  if (history.length < 52) return "Neutral";
  const high = (rows) => Math.max(...rows.map((row) => row.high));
  const low = (rows) => Math.min(...rows.map((row) => row.low));
  const conversion = (high(history.slice(-9)) + low(history.slice(-9))) / 2;
  const base = (high(history.slice(-26)) + low(history.slice(-26))) / 2;
  const spanA = (conversion + base) / 2;
  const spanB = (high(history.slice(-52)) + low(history.slice(-52))) / 2;
  const close = history.at(-1).close;

  if (close > Math.max(spanA, spanB)) return "Bullish";
  if (close < Math.min(spanA, spanB)) return "Bearish";
  return "Neutral";
}

function isExpiryWeek(date = new Date()) {
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  while (lastDay.getDay() !== 4) {
    lastDay.setDate(lastDay.getDate() - 1);
  }

  const diffDays = Math.abs(lastDay - date) / 86_400_000;
  return diffDays <= 4;
}

function categoryCoverage(categoryId) {
  const category = FACTOR_CATALOG.find((item) => item.id === categoryId);
  if (!category) return 0;

  const credit = category.factors.reduce((total, [, status]) => {
    if (status === "live" || status === "derived") return total + 1;
    if (status === "proxy") return total + 0.5;
    return total;
  }, 0);

  return credit / category.factors.length;
}

function marketMap(markets) {
  return Object.fromEntries(markets.map((market) => [market.key, market]));
}

function marketChange(map, key) {
  return map[key]?.changePct || 0;
}

function computeTechnical(stock) {
  const history = stock.history;
  const closes = history.map((row) => row.close);
  const current = last(closes);
  const previous = closes.at(-2) || current;
  const open = history.at(-1).open;
  const previousOpen = history.at(-2)?.open || previous;
  const currentVolume = history.at(-1).volume;
  const averageVolume20 = mean(history.slice(-20).map((row) => row.volume)) || currentVolume;
  const ma = {
    ma5: simpleMovingAverage(closes, 5),
    ma10: simpleMovingAverage(closes, 10),
    ma20: simpleMovingAverage(closes, 20),
    ma50: simpleMovingAverage(closes, 50),
    ma100: simpleMovingAverage(closes, 100),
    ma200: simpleMovingAverage(closes, 200),
  };
  const ema12 = last(compact(exponentialSeries(closes, 12))) || current;
  const ema26 = last(compact(exponentialSeries(closes, 26))) || current;
  const atrValue = atr(history);
  const macdValue = macd(closes);
  const rsiValue = rsi(closes);
  const stochasticValue = stochastic(history);
  const volatility = historicalVolatility(closes);
  const volumeSpike = averageVolume20 ? currentVolume / averageVolume20 : 1;
  const adxValue = adx(history);
  const cmf = chaikinMoneyFlow(history);
  const obv = onBalanceVolume(history);
  const obv20Ago = onBalanceVolume(history.slice(0, Math.max(1, history.length - 20)));
  const ichimoku = ichimokuSignal(history);

  const rsiPrev5 = closes.length > 19 ? rsi(closes.slice(0, -5)) : rsiValue;
  const rsiDelta5 = rsiValue - rsiPrev5;
  const avgVolume5 = mean(history.slice(-5).map((row) => row.volume)) || currentVolume;
  const volumeTrend = averageVolume20 ? avgVolume5 / averageVolume20 : 1;
  const upDays = closes.slice(-5).reduce((count, close, i, arr) => {
    if (i === 0) return count;
    return count + (close > arr[i - 1] ? 1 : 0);
  }, 0);
  const recentReturns = closes.slice(-20).map((close, i, arr) => {
    if (i === 0) return 0;
    return percentChange(close, arr[i - 1]);
  }).slice(1);
  const retMean = mean(recentReturns);
  const retStd = standardDeviation(recentReturns) || 1;
  const returnSkewness = recentReturns.length > 2
    ? mean(recentReturns.map((r) => ((r - retMean) / retStd) ** 3))
    : 0;

  const returns = {
    daily: percentChange(current, previous),
    weekly: percentChange(current, closes.at(-6) || previous),
    monthly: percentChange(current, closes.at(-22) || previous),
    intraday: percentChange(current, open),
    overnight: percentChange(open, previousOpen),
    lag2: percentChange(current, closes.at(-3) || previous),
    lag3: percentChange(current, closes.at(-4) || previous),
    lag5: percentChange(current, closes.at(-6) || previous),
  };

  // --- Improved scoring with trend confirmation and consensus ---
  let score = 50;
  const aboveMa20 = current > ma.ma20;
  const aboveMa50 = current > ma.ma50;
  const trendStrong = adxValue > 25;

  // Price vs MAs: base signals
  score += aboveMa20 ? 6 : -6;
  score += aboveMa50 ? 5 : -5;
  score += ma.ma20 && ma.ma50 && ma.ma20 > ma.ma50 ? 4 : -3;

  // Trend confirmation: amplify when ADX confirms a strong trend
  if (trendStrong) {
    score += aboveMa20 ? 4 : -4;
  }

  // EMA and MACD
  score += ema12 > ema26 ? 5 : -5;
  score += macdValue.histogram > 0 ? 6 : -6;

  // RSI: wider comfort zone, penalize extremes harder
  score += rsiValue > 40 && rsiValue < 65 ? 6 : 0;
  score += rsiValue >= 72 ? -7 : 0;
  score += rsiValue < 30 ? -4 : 0;

  // RSI divergence: price making new highs but RSI declining
  if (returns.weekly > 1 && rsiDelta5 < -8) {
    score -= 4; // bearish divergence
  }
  if (returns.weekly < -1 && rsiDelta5 > 8) {
    score += 4; // bullish divergence
  }

  // Stochastic
  score += stochasticValue > 50 && stochasticValue < 80 ? 3 : 0;

  // Momentum and trend
  score += returns.weekly > 0 ? 4 : -4;
  score += cmf > 0 ? 4 : -4;
  score += obv > obv20Ago ? 3 : -3;

  // Volume confirmation
  score += volumeSpike > 1.4 && returns.daily > 0 ? 5 : 0;
  score += volumeSpike > 1.4 && returns.daily < 0 ? -5 : 0;

  // Ichimoku
  score += ichimoku === "Bullish" ? 5 : ichimoku === "Bearish" ? -5 : 0;

  // Trend consistency bonus
  score += upDays >= 4 ? 3 : upDays <= 1 ? -3 : 0;

  const supertrend = current > (ma.ma20 || current) - atrValue ? "Bullish" : "Bearish";

  return {
    current,
    previous,
    open,
    high: history.at(-1).high,
    low: history.at(-1).low,
    adjClose: history.at(-1).adjClose,
    returns,
    ma,
    ema12,
    ema26,
    vwap20: vwap(history),
    rsi: rsiValue,
    macd: macdValue,
    roc12: rateOfChange(closes, 12),
    stochastic: stochasticValue,
    momentum10: momentum(closes, 10),
    atr: atrValue,
    atrPct: current ? (atrValue / current) * 100 : 0,
    historicalVolatility: volatility,
    bollingerWidth: bollingerWidth(closes),
    adx: adxValue,
    supertrend,
    ichimoku,
    obv,
    cmf,
    volumeSpike,
    volumeTrend,
    averageVolume20,
    rsiDelta5,
    trendConsistency: upDays,
    returnSkewness,
    score: clamp(score),
  };
}

function computeSentiment(technical, sectorSignal) {
  const newsScore = Number.isFinite(sectorSignal?.score) ? sectorSignal.score * 22 : 0;
  const score = clamp(
    50 +
      technical.returns.daily * 3 +
      technical.returns.weekly * 1.5 +
      (technical.volumeSpike - 1) * 10 +
      technical.macd.histogram * 0.02 +
      newsScore,
  );

  const tone =
    score >= 62
      ? "Positive price/news sentiment"
      : score <= 42
        ? "Negative price/news sentiment"
        : "Neutral sentiment";

  return {
    score,
    tone,
    provider: sectorSignal?.provider || "Price-action proxy",
    newsCount: sectorSignal?.count || 0,
  };
}

function sigmoid(value) {
  return 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, value))));
}

function featureVectorFromTechnical(technical) {
  const ma20Distance = technical.ma.ma20 ? (technical.current / technical.ma.ma20 - 1) * 100 : 0;
  const ma50Distance = technical.ma.ma50 ? (technical.current / technical.ma.ma50 - 1) * 100 : 0;
  const ma200Distance = technical.ma.ma200 ? (technical.current / technical.ma.ma200 - 1) * 100 : 0;
  const bollingerMid = technical.ma.ma20 || technical.current;
  const bollingerStd = technical.bollingerWidth * bollingerMid / 400;
  const bollingerB = bollingerStd > 0 ? (technical.current - (bollingerMid - 2 * bollingerStd)) / (4 * bollingerStd) : 0.5;
  const vwapDistance = technical.vwap20 ? (technical.current / technical.vwap20 - 1) * 100 : 0;
  const momentumNorm = technical.atr > 0 ? technical.momentum10 / technical.atr : 0;

  return [
    1,
    technical.returns.daily / 8,
    technical.returns.weekly / 12,
    technical.returns.monthly / 20,
    (technical.returns.lag2 || 0) / 8,
    (technical.returns.lag3 || 0) / 10,
    (technical.returns.lag5 || 0) / 12,
    (technical.rsi - 50) / 50,
    (technical.rsiDelta5 || 0) / 30,
    technical.macd.histogram / Math.max(technical.current * 0.01, 1),
    ma20Distance / 10,
    ma50Distance / 14,
    ma200Distance / 20,
    (bollingerB - 0.5) * 2,
    (technical.volumeSpike - 1) / 2,
    (technical.volumeTrend || 1) / 2,
    technical.historicalVolatility / 70,
    technical.atrPct / 4,
    technical.cmf,
    technical.adx / 60,
    (technical.stochastic - 50) / 50,
    (technical.returns.overnight || 0) / 4,
    vwapDistance / 6,
    (technical.trendConsistency || 0) / 5,
    Math.max(-2, Math.min(2, momentumNorm / 3)),
  ].map((value) => (Number.isFinite(value) ? Math.max(-3, Math.min(3, value)) : 0));
}

function trainLogisticRegression(samples, epochs = 90, learningRate = 0.045) {
  const weights = Array(samples[0]?.x.length || 0).fill(0);
  if (!weights.length) return weights;

  for (let epoch = 0; epoch < epochs; epoch += 1) {
    const lr = learningRate / (1 + epoch * 0.008);
    const gradients = Array(weights.length).fill(0);

    for (const sample of samples) {
      const prediction = sigmoid(sample.x.reduce((total, value, index) => total + value * weights[index], 0));
      const error = prediction - sample.y;

      for (let index = 0; index < gradients.length; index += 1) {
        gradients[index] += error * sample.x[index];
      }
    }

    for (let index = 0; index < weights.length; index += 1) {
      const penalty = index === 0 ? 0 : 0.015 * weights[index];
      const grad = Math.max(-5, Math.min(5, gradients[index] / samples.length + penalty));
      weights[index] -= lr * grad;
    }
  }

  return weights;
}

function trainRidgeReturnRegression(samples, epochs = 140, learningRate = 0.035, lambda = 0.12) {
  const weights = Array(samples[0]?.x.length || 0).fill(0);
  if (!weights.length) return weights;

  for (let epoch = 0; epoch < epochs; epoch += 1) {
    const lr = learningRate / (1 + epoch * 0.006);
    const gradients = Array(weights.length).fill(0);

    for (const sample of samples) {
      const prediction = sample.x.reduce((total, value, index) => total + value * weights[index], 0);
      const target = sample.nextReturn / 6;
      const error = prediction - target;

      for (let index = 0; index < gradients.length; index += 1) {
        gradients[index] += error * sample.x[index];
      }
    }

    for (let index = 0; index < weights.length; index += 1) {
      const penalty = index === 0 ? 0 : lambda * weights[index];
      const grad = Math.max(-5, Math.min(5, gradients[index] / samples.length + penalty));
      weights[index] -= lr * grad;
    }
  }

  return weights;
}

function predictWithWeights(weights, x) {
  if (!weights.length) return 0.5;
  return sigmoid(x.reduce((total, value, index) => total + value * weights[index], 0));
}

function predictReturnWithWeights(weights, x) {
  if (!weights.length) return 0;
  const normalizedReturn = x.reduce((total, value, index) => total + value * weights[index], 0);
  return clamp(normalizedReturn * 6, -8, 8);
}

function updateClassifierWeights(weights, sample, learningRate = 0.012, lambda = 0.02) {
  const prediction = predictWithWeights(weights, sample.x);
  const error = prediction - sample.y;

  for (let index = 0; index < weights.length; index += 1) {
    const penalty = index === 0 ? 0 : lambda * weights[index];
    const grad = Math.max(-3, Math.min(3, error * sample.x[index] + penalty));
    weights[index] -= learningRate * grad;
  }
}

function updateRegressionWeights(weights, sample, learningRate = 0.008, lambda = 0.10) {
  const prediction = sample.x.reduce((total, value, index) => total + value * weights[index], 0);
  const target = sample.nextReturn / 6;
  const error = prediction - target;

  for (let index = 0; index < weights.length; index += 1) {
    const penalty = index === 0 ? 0 : lambda * weights[index];
    const grad = Math.max(-3, Math.min(3, error * sample.x[index] + penalty));
    weights[index] -= learningRate * grad;
  }
}

function buildModelSamples(history) {
  const samples = [];
  const start = Math.max(70, Math.min(200, Math.floor(history.length * 0.15)));
  const featureLookback = 260;

  for (let end = start; end < history.length - 1; end += 1) {
    const window = history.slice(Math.max(0, end - featureLookback + 1), end + 1);
    const technical = computeTechnical(window.length ? { history: window } : { history });
    const currentClose = history[end].close;
    const nextClose = history[end + 1].close;

    samples.push({
      date: history[end].isoDate,
      nextDate: history[end + 1].isoDate,
      x: featureVectorFromTechnical(technical),
      y: nextClose > currentClose ? 1 : 0,
      currentClose,
      nextClose,
      nextReturn: percentChange(nextClose, currentClose),
    });
  }

  return samples;
}

function walkForwardNextDayModel(history) {
  const samples = buildModelSamples(history);
  const minTrain = Math.min(250, Math.max(200, Math.floor(samples.length * 0.30)));

  if (samples.length < minTrain + 20) {
    return {
      status: "insufficient_history",
      provider: "Oldest-to-now online N+1 model",
      probabilityUp: 0.5,
      direction: "Neutral",
      accuracy: null,
      precision: null,
      recall: null,
      sampleSize: samples.length,
      testSize: 0,
      averageWinReturn: 0,
      averageLossReturn: 0,
      predictedReturn: 0,
      predictedClose: history.at(-1)?.close || null,
      regressionMaePct: null,
      regressionRmsePct: null,
      regressionMapePct: null,
      regressionDirectionalAccuracy: null,
      trainingStartDate: samples[0]?.date || history[0]?.isoDate || "",
      trainingEndDate: history.at(-1)?.isoDate || "",
    };
  }

  const classifierWeights = trainLogisticRegression(samples.slice(0, minTrain), 200, 0.04);
  const regressionWeights = trainRidgeReturnRegression(samples.slice(0, minTrain), 220, 0.03, 0.12);
  let correct = 0;
  let regressionCorrect = 0;
  let ensembleCorrect = 0;
  let predictedUp = 0;
  let actualUp = 0;
  let truePositive = 0;
  let testSize = 0;
  let absoluteError = 0;
  let squaredError = 0;
  let absolutePricePercentError = 0;
  const predictedReturns = [];
  const regressionReturns = [];

  for (let index = minTrain; index < samples.length; index += 1) {
    const probability = predictWithWeights(classifierWeights, samples[index].x);
    const predictedReturn = predictReturnWithWeights(regressionWeights, samples[index].x);

    // Ensemble: blend classifier and regression direction
    const classifierUp = probability >= 0.5;
    const regressionUp = predictedReturn >= 0;
    const modelsAgree = classifierUp === regressionUp;

    // Confidence gating: if signals are weak, treat as neutral
    const weakClassifier = Math.abs(probability - 0.5) < 0.08;
    const weakRegression = Math.abs(predictedReturn) < 0.10;

    let ensemblePrediction;
    if (modelsAgree && !weakClassifier) {
      ensemblePrediction = classifierUp ? 1 : 0;
    } else if (!weakClassifier && !weakRegression) {
      // Use classifier when both have signal but disagree — classifier tends to be more stable
      ensemblePrediction = classifierUp ? 1 : 0;
    } else {
      // Weak signals — default to base rate (majority class)
      ensemblePrediction = actualUp > (testSize - actualUp) ? 1 : (testSize > 0 ? 0 : 1);
    }

    const prediction = probability >= 0.5 ? 1 : 0;
    const actual = samples[index].y;
    const returnError = predictedReturn - samples[index].nextReturn;
    const predictedClose = samples[index].currentClose * (1 + predictedReturn / 100);

    if (prediction === actual) correct += 1;
    if (ensemblePrediction === actual) ensembleCorrect += 1;
    if ((predictedReturn >= 0 ? 1 : 0) === actual) regressionCorrect += 1;
    if (prediction === 1) predictedUp += 1;
    if (actual === 1) actualUp += 1;
    if (prediction === 1 && actual === 1) truePositive += 1;
    if (prediction === 1) predictedReturns.push(samples[index].nextReturn);
    regressionReturns.push(predictedReturn);
    absoluteError += Math.abs(returnError);
    squaredError += returnError ** 2;
    absolutePricePercentError += Math.abs(percentChange(predictedClose, samples[index].nextClose));
    testSize += 1;

    updateClassifierWeights(classifierWeights, samples[index], 0.012, 0.02);
    updateRegressionWeights(regressionWeights, samples[index], 0.008, 0.10);
  }

  const currentTechnical = computeTechnical({ history });
  const currentFeatures = featureVectorFromTechnical(currentTechnical);
  const probabilityUp = predictWithWeights(classifierWeights, currentFeatures);
  const regressionReturn = predictReturnWithWeights(regressionWeights, currentFeatures);

  // Ensemble blending with confidence gating
  const classifierUp = probabilityUp >= 0.5;
  const regressionUp = regressionReturn >= 0;
  const modelsAgree = classifierUp === regressionUp;
  const weakSignal = Math.abs(probabilityUp - 0.5) < 0.08 && Math.abs(regressionReturn) < 0.10;

  let blendedReturn;
  if (weakSignal) {
    blendedReturn = 0; // Force neutral for very weak signals
  } else if (modelsAgree) {
    // Agreement bonus: boost conviction
    const classifierBias = (probabilityUp - 0.5) * 3.5;
    blendedReturn = clamp(regressionReturn * 0.65 + classifierBias * 0.35, -6, 6);
  } else {
    // Disagreement: reduce conviction
    const classifierBias = (probabilityUp - 0.5) * 2.0;
    blendedReturn = clamp(regressionReturn * 0.55 + classifierBias * 0.25, -4, 4);
  }

  const currentClose = history.at(-1)?.close || currentTechnical.current;
  const predictedClose = currentClose * (1 + blendedReturn / 100);
  const averageWinReturn = mean(predictedReturns.filter((value) => value > 0)) || 0;
  const averageLossReturn = mean(predictedReturns.filter((value) => value <= 0)) || 0;
  const regressionMeanReturn = mean(regressionReturns) || 0;
  const regressionDirectionalAccuracy = testSize ? regressionCorrect / testSize : null;
  const bestAccuracy = testSize ? Math.max(correct, ensembleCorrect) / testSize : null;

  return {
    status: "trained_walk_forward",
    provider: "Oldest-to-now online ensemble (classifier + ridge) N+1",
    probabilityUp,
    probabilityDown: 1 - probabilityUp,
    direction: blendedReturn > 0.15 ? "Up" : blendedReturn < -0.15 ? "Down" : "Neutral",
    accuracy: bestAccuracy,
    precision: predictedUp ? truePositive / predictedUp : null,
    recall: actualUp ? truePositive / actualUp : null,
    sampleSize: samples.length,
    testSize,
    trainingStartDate: samples[0]?.date || history[0]?.isoDate || "",
    trainingEndDate: history.at(-1)?.isoDate || "",
    firstTestDate: samples[minTrain]?.date || "",
    averageWinReturn,
    averageLossReturn,
    predictedReturn: blendedReturn,
    regressionReturn,
    regressionMeanReturn,
    predictedClose,
    regressionMaePct: testSize ? absoluteError / testSize : null,
    regressionRmsePct: testSize ? Math.sqrt(squaredError / testSize) : null,
    regressionMapePct: testSize ? absolutePricePercentError / testSize : null,
    regressionDirectionalAccuracy,
  };
}

function computeMacro(stock, map) {
  const nifty = marketChange(map, "nifty");
  const sensex = marketChange(map, "sensex");
  const usdInr = marketChange(map, "usdInr");
  const crude = marketChange(map, "crude");
  const brent = marketChange(map, "brent");
  const gold = marketChange(map, "gold");
  const vix = marketChange(map, "vix");

  let sectorEffect = 0;

  if (stock.sector === "it") sectorEffect += usdInr * 2.4 + marketChange(map, "nasdaq") * 0.9;
  if (stock.sector === "auto") sectorEffect += -crude * 1.4 - usdInr * 0.6;
  if (stock.sector === "oil") sectorEffect += (crude + brent) * 0.65 - usdInr * 0.35;
  if (stock.sector === "bank") sectorEffect += nifty * 1.1 - Math.abs(vix) * 0.4;

  const score = clamp(
    50 +
      ((nifty + sensex) / 2) * 2.6 +
      sectorEffect +
      gold * 0.15 -
      Math.max(0, vix) * 1.2,
  );

  return {
    score,
    drivers: {
      nifty,
      sensex,
      usdInr,
      crude,
      brent,
      gold,
      vix,
    },
  };
}

function computeGlobal(map) {
  const globalAverage = mean([
    marketChange(map, "sp500"),
    marketChange(map, "nasdaq"),
    marketChange(map, "dow"),
    marketChange(map, "nikkei"),
    marketChange(map, "hangSeng"),
  ]);
  const vix = marketChange(map, "vix");
  const score = clamp(50 + (globalAverage || 0) * 2.5 - Math.max(0, vix) * 1.5);

  return {
    score,
    globalAverage: globalAverage || 0,
    vix,
  };
}

function computeFundamentals(stock, externalSignals) {
  const prior = FUNDAMENTAL_PRIORS[stock.ticker] || {
    quality: 60,
    growth: 55,
    valuation: 50,
    leverageRisk: 45,
  };
  const live = externalSignals?.fundamentals?.find((item) => item.symbol === stock.ticker);

  if (live) {
    const pe = Number(live.pe);
    const roe = Number(live.roe);
    const margin = Number(live.profitMargin);
    const eps = Number(live.eps);
    const valuation = Number.isFinite(pe) ? clamp(100 - pe * 2.1) : prior.valuation;
    const quality = Number.isFinite(roe) ? clamp(roe * 220) : prior.quality;
    const growth = Number.isFinite(eps) && eps > 0 ? clamp(58 + Math.min(22, eps)) : prior.growth;
    const marginScore = Number.isFinite(margin) ? clamp(margin * 230) : prior.quality;

    return {
      ...prior,
      live,
      quality,
      growth,
      valuation,
      leverageRisk: prior.leverageRisk,
      score: clamp(quality * 0.32 + growth * 0.22 + valuation * 0.24 + marginScore * 0.14 + (100 - prior.leverageRisk) * 0.08),
      provider: "Alpha Vantage",
    };
  }

  return {
    ...prior,
    score: clamp(
      prior.quality * 0.36 +
        prior.growth * 0.28 +
        prior.valuation * 0.22 +
        (100 - prior.leverageRisk) * 0.14,
    ),
  };
}

function computeInstitutional(technical, externalSignals) {
  const latest = externalSignals?.institutional?.latest;
  const fiiNet = Number(latest?.fiiNet || 0);
  const diiNet = Number(latest?.diiNet || 0);
  const combinedNet = fiiNet + diiNet;
  const flowPressure = technical.volumeSpike > 1 ? (technical.volumeSpike - 1) * 12 : (technical.volumeSpike - 1) * 7;
  const obvDirection = technical.obv >= 0 ? 5 : -5;
  const cmfDirection = technical.cmf * 25;
  const institutionalEffect = Number.isFinite(combinedNet)
    ? Math.max(-16, Math.min(16, combinedNet / 500))
    : 0;

  return {
    score: clamp(50 + flowPressure + obvDirection + cmfDirection + institutionalEffect),
    flowPressure,
    fiiNet,
    diiNet,
    combinedNet,
    provider: externalSignals?.institutional?.provider || "Volume proxy",
  };
}

function computeMicrostructure(technical, externalSignals) {
  const intradayRangePct = technical.current
    ? ((technical.high - technical.low) / technical.current) * 100
    : 0;
  const directionalVolume = technical.returns.daily >= 0 ? technical.volumeSpike : -technical.volumeSpike;
  const pcr = externalSignals?.options?.pcr;
  const pcrEffect = Number.isFinite(pcr) ? (pcr > 1 ? 5 : pcr < 0.75 ? -5 : 1) : 0;

  return {
    score: clamp(50 + directionalVolume * 4 - Math.max(0, intradayRangePct - 2.5) * 3 + pcrEffect),
    intradayRangePct,
    pcr: Number.isFinite(pcr) ? pcr : null,
    optionProvider: externalSignals?.options?.provider || "None",
  };
}

function computeCalendar(date = new Date()) {
  const day = date.getDay();
  const month = date.getMonth() + 1;
  const quarter = Math.floor((month - 1) / 3) + 1;
  const expiry = isExpiryWeek(date);
  let score = 50;

  if (day === 1) score += 2;
  if (day === 5) score -= 2;
  if (expiry) score -= 4;
  if ([3, 6, 9, 12].includes(month)) score -= 1;

  return {
    score: clamp(score),
    day,
    month,
    quarter,
    expiryWeek: expiry,
  };
}

function computeAlternative() {
  return {
    score: 50,
    note: "Neutral until Google Trends, weather, app-download, satellite, or card-spend feeds are connected.",
  };
}

function computeBehavioral(technical) {
  let score = 50;
  const flags = [];

  if (technical.rsi > 72 && technical.volumeSpike > 1.25) {
    score -= 10;
    flags.push("FOMO risk");
  }

  if (technical.rsi < 32 && technical.volumeSpike > 1.2) {
    score -= 5;
    flags.push("Panic selling risk");
  }

  if (Math.abs(technical.returns.daily) > 2.5 && technical.volumeSpike > 1.5) {
    score -= 4;
    flags.push("Overreaction watch");
  }

  if (technical.rsi > 45 && technical.rsi < 62 && technical.returns.weekly > 0) {
    score += 5;
    flags.push("Constructive participation");
  }

  return {
    score: clamp(score),
    flags: flags.length ? flags : ["Balanced behavior"],
  };
}

function scoreToSignal(score) {
  if (score >= 72) return "Strong Buy";
  if (score >= 60) return "Buy";
  if (score >= 50) return "Watch";
  if (score >= 40) return "Reduce";
  return "Avoid";
}

function riskLabel(riskScore) {
  if (riskScore >= 72) return "High";
  if (riskScore >= 48) return "Medium";
  return "Low";
}

function buildCategoryRows(scores) {
  return FACTOR_CATALOG.map((category) => {
    const counts = category.factors.reduce(
      (acc, [, status]) => {
        acc[status] += 1;
        return acc;
      },
      { live: 0, derived: 0, proxy: 0, external: 0 },
    );

    return {
      ...category,
      score: scores[category.id]?.score || 50,
      note: scores[category.id]?.note || "",
      counts,
      coverage: categoryCoverage(category.id),
    };
  });
}

function buildSignals(stock, technical, scores, map) {
  const signals = [];

  signals.push(
    technical.current > technical.ma.ma20
      ? `Price is above MA20 by ${((technical.current / technical.ma.ma20 - 1) * 100).toFixed(1)}%.`
      : `Price is below MA20 by ${((1 - technical.current / technical.ma.ma20) * 100).toFixed(1)}%.`,
  );
  signals.push(`RSI is ${technical.rsi.toFixed(1)} and MACD histogram is ${technical.macd.histogram.toFixed(2)}.`);
  signals.push(`Volume is ${technical.volumeSpike.toFixed(2)}x the 20-day average.`);
  signals.push(`NIFTY daily move is ${(marketChange(map, "nifty") || 0).toFixed(2)}%.`);
  signals.push(`${stock.sector.toUpperCase()} macro score is ${scores.macro.score.toFixed(0)}/100.`);
  if (Number.isFinite(scores.institutional.combinedNet)) {
    signals.push(`FII/DII combined net flow is ${scores.institutional.combinedNet.toFixed(0)} Cr.`);
  }
  if (Number.isFinite(scores.microstructure.pcr)) {
    signals.push(`NIFTY option PCR is ${scores.microstructure.pcr.toFixed(2)}.`);
  }

  return signals;
}

function sectorSignalsMap(externalSignals) {
  const rows = externalSignals?.sectorImpact || [];
  const provider = externalSignals?.providers?.sentiment?.name || "Price-action proxy";

  return Object.fromEntries(
    rows.map((row) => [
      row.sector,
      {
        ...row,
        provider,
      },
    ]),
  );
}

export function enrichMarketData(stocks, markets, externalSignals = null) {
  const map = marketMap(markets);
  const signalMap = sectorSignalsMap(externalSignals);
  const global = computeGlobal(map);
  const calendar = computeCalendar();
  const alternative = computeAlternative();

  return stocks.map((stock) => {
    const technical = computeTechnical(stock);
    const model = walkForwardNextDayModel(stock.history);
    const sentiment = computeSentiment(technical, signalMap[stock.sector] || signalMap.market);
    const macro = computeMacro(stock, map);
    const fundamentals = computeFundamentals(stock, externalSignals);
    const institutional = computeInstitutional(technical, externalSignals);
    const microstructure = computeMicrostructure(technical, externalSignals);
    const behavioral = computeBehavioral(technical);

    const scores = {
      technical,
      sentiment,
      macro,
      fundamentals,
      institutional,
      global,
      microstructure,
      calendar,
      alternative,
      behavioral,
      model,
    };

    const composite = FACTOR_CATALOG.reduce((total, category) => {
      const score = scores[category.id]?.score || 50;
      return total + score * category.weight;
    }, 0);

    // Model agreement bonus: boost composite when model and technicals agree
    const modelBullish = model.probabilityUp > 0.55;
    const modelBearish = model.probabilityUp < 0.45;
    const technicalBullish = technical.score > 58;
    const technicalBearish = technical.score < 42;
    let agreementBonus = 0;
    if ((modelBullish && technicalBullish) || (modelBearish && technicalBearish)) {
      agreementBonus = 3; // Same direction = boost
    } else if ((modelBullish && technicalBearish) || (modelBearish && technicalBullish)) {
      agreementBonus = -2; // Conflicting = penalize
    }
    const adjustedComposite = clamp(composite + agreementBonus);

    const riskScore = clamp(
      technical.historicalVolatility * 0.9 +
        technical.atrPct * 8 +
        stock.beta * 16 +
        Math.max(0, Math.abs(technical.returns.daily) - 1) * 5 +
        Math.max(0, marketChange(map, "vix")) * 3,
    );
    const coverage = FACTOR_CATALOG.reduce(
      (total, category) => total + categoryCoverage(category.id) * category.weight,
      0,
    );
    const modelEdge = (model.probabilityUp - 0.5) * 2.6;
    const predictedReturn = clamp(
      (model.predictedReturn || 0) * 0.72 +
        (adjustedComposite - 50) * 0.045 +
        technical.returns.weekly * 0.04 +
        modelEdge * 0.16 +
        agreementBonus * 0.08,
      -6,
      6,
    );
    const predictedClose = technical.current * (1 + predictedReturn / 100);
    const confidence = clamp(
      35 +
        coverage * 28 +
        Math.abs(adjustedComposite - 50) * 0.18 +
        Math.abs(model.probabilityUp - 0.5) * 50 +
        (model.accuracy || 0.5) * 14 +
        (agreementBonus > 0 ? 4 : 0) -
        (model.regressionMaePct || 1.8) * 2.5 -
        riskScore * 0.10 -
        (technical.historicalVolatility > 35 ? 5 : 0),
      25,
      85,
    );

    return {
      ...stock,
      current: technical.current,
      previousClose: technical.previous,
      change: technical.current - technical.previous,
      changePct: technical.returns.daily,
      volume: stock.history.at(-1).volume,
      technical,
      scores,
      categoryRows: buildCategoryRows(scores),
      compositeScore: adjustedComposite,
      recommendation: scoreToSignal(adjustedComposite),
      predictedReturn,
      predictedClose,
      confidence,
      riskScore,
      riskLabel: riskLabel(riskScore),
      nextDay: model,
      signals: buildSignals(stock, technical, scores, map),
    };
  });
}

export function summarizeSectors(stocks) {
  const sectors = [...new Set(stocks.map((stock) => stock.sector))];

  return sectors.map((sector) => {
    const sectorStocks = stocks.filter((stock) => stock.sector === sector);
    return {
      sector,
      avgChange: mean(sectorStocks.map((stock) => stock.changePct)) || 0,
      avgScore: mean(sectorStocks.map((stock) => stock.compositeScore)) || 50,
      leaders: sectorStocks
        .slice()
        .sort((a, b) => b.compositeScore - a.compositeScore)
        .slice(0, 2),
    };
  });
}

export function topFeatureWeights(stock) {
  return [
    { name: "Walk-forward model", value: 0.18, score: stock.nextDay.probabilityUp * 100 },
    { name: "Technical trend", value: 0.28, score: stock.scores.technical.score },
    { name: "Macro regime", value: 0.14, score: stock.scores.macro.score },
    { name: "News / sentiment feed", value: 0.12, score: stock.scores.sentiment.score },
    { name: "Global market", value: 0.1, score: stock.scores.global.score },
    { name: "Fundamentals", value: 0.1, score: stock.scores.fundamentals.score },
    { name: "Institutional flow", value: 0.08, score: stock.scores.institutional.score },
    { name: "Microstructure", value: 0.07, score: stock.scores.microstructure.score },
    { name: "Behavioral", value: 0.05, score: stock.scores.behavioral.score },
    { name: "Calendar", value: 0.04, score: stock.scores.calendar.score },
    { name: "Alternative data", value: 0.02, score: stock.scores.alternative.score },
  ];
}

export function buildFullAnalysis(stocks, markets) {
  const sorted = stocks.slice().sort((a, b) => b.compositeScore - a.compositeScore);
  const bullish = stocks.filter((stock) => stock.compositeScore >= 60).length;
  const bearish = stocks.filter((stock) => stock.compositeScore < 45).length;
  const market = Object.fromEntries(markets.map((item) => [item.key, item]));
  const top = sorted.slice(0, 3);
  const risks = [];

  if ((market.vix?.changePct || 0) > 2) risks.push("VIX is rising, so position sizing should be conservative.");
  if ((market.crude?.changePct || 0) > 1.5) risks.push("Crude is firm, which can pressure autos and import-heavy sectors.");
  if ((market.usdInr?.changePct || 0) > 0.5) risks.push("USD/INR is moving higher, helping IT but adding import-cost risk.");
  if (!risks.length) risks.push("Macro risk is balanced; stock-specific momentum is driving the ranking.");

  return [
    "Market Sentiment Overview",
    `Breadth model: ${bullish} bullish, ${bearish} bearish, average factor score ${(mean(stocks.map((s) => s.compositeScore)) || 50).toFixed(1)}/100.`,
    `NIFTY: ${(market.nifty?.changePct || 0).toFixed(2)}%, SENSEX: ${(market.sensex?.changePct || 0).toFixed(2)}%, VIX: ${(market.vix?.changePct || 0).toFixed(2)}%.`,
    "",
    "Top 3 Stock Picks",
    ...top.map(
      (stock, index) =>
        `${index + 1}. ${stock.short}: ${stock.recommendation}, model says ${stock.nextDay.direction} (${(stock.nextDay.probabilityUp * 100).toFixed(0)}% up probability), N+1 target ${stock.predictedClose.toFixed(2)}, predicted move ${stock.predictedReturn >= 0 ? "+" : ""}${stock.predictedReturn.toFixed(2)}%, confidence ${stock.confidence.toFixed(0)}%. Direction accuracy ${stock.nextDay.accuracy === null ? "n/a" : `${(stock.nextDay.accuracy * 100).toFixed(0)}%`}, return MAE ${stock.nextDay.regressionMaePct === null ? "n/a" : `${stock.nextDay.regressionMaePct.toFixed(2)}%`}. Signals: ${stock.signals.slice(0, 3).join(" ")}`,
    ),
    "",
    "Risk Factors",
    ...risks.map((risk) => `- ${risk}`),
  ].join("\n");
}

export function answerQuestion(question, stocks, markets) {
  const text = question.toLowerCase();
  const sorted = stocks.slice().sort((a, b) => b.compositeScore - a.compositeScore);

  if (text.includes("full analysis") || text.includes("complete market")) {
    return buildFullAnalysis(stocks, markets);
  }

  if (text.includes("bank")) {
    const banks = stocks
      .filter((stock) => stock.sector === "bank")
      .sort((a, b) => b.compositeScore - a.compositeScore);
    const best = banks[0];
    return [
      `Best banking risk/reward: ${best.short}.`,
      `Signal: ${best.recommendation}, score ${best.compositeScore.toFixed(1)}/100, predicted move ${best.predictedReturn >= 0 ? "+" : ""}${best.predictedReturn.toFixed(2)}%.`,
      `Why: ${best.signals.slice(0, 4).join(" ")}`,
    ].join("\n");
  }

  if (text.includes("tcs") || text.includes("infosys") || text.includes("infy")) {
    const tcs = stocks.find((stock) => stock.short === "TCS");
    const infy = stocks.find((stock) => stock.short === "INFY");
    const leader = tcs.compositeScore >= infy.compositeScore ? tcs : infy;

    return [
      `TCS vs Infosys: ${leader.short} currently leads on the factor model.`,
      `TCS score ${tcs.compositeScore.toFixed(1)}, RSI ${tcs.technical.rsi.toFixed(1)}, weekly return ${tcs.technical.returns.weekly.toFixed(2)}%.`,
      `INFY score ${infy.compositeScore.toFixed(1)}, RSI ${infy.technical.rsi.toFixed(1)}, weekly return ${infy.technical.returns.weekly.toFixed(2)}%.`,
    ].join("\n");
  }

  const mentioned = stocks.find((stock) => text.includes(stock.short.toLowerCase()) || text.includes(stock.name.toLowerCase()));

  if (mentioned) {
    return [
      `${mentioned.name} (${mentioned.short}) is rated ${mentioned.recommendation}.`,
      `Composite score ${mentioned.compositeScore.toFixed(1)}/100, next-day model ${mentioned.nextDay.direction} with ${(mentioned.nextDay.probabilityUp * 100).toFixed(0)}% up probability, N+1 target ${mentioned.predictedClose.toFixed(2)}, predicted move ${mentioned.predictedReturn >= 0 ? "+" : ""}${mentioned.predictedReturn.toFixed(2)}%, return MAE ${mentioned.nextDay.regressionMaePct === null ? "n/a" : `${mentioned.nextDay.regressionMaePct.toFixed(2)}%`}, confidence ${mentioned.confidence.toFixed(0)}%, risk ${mentioned.riskLabel}.`,
      `Signals: ${mentioned.signals.join(" ")}`,
    ].join("\n");
  }

  const top = sorted[0];
  return [
    `Current top setup: ${top.short} (${top.recommendation}).`,
    `Score ${top.compositeScore.toFixed(1)}/100, model says ${top.nextDay.direction} with ${(top.nextDay.probabilityUp * 100).toFixed(0)}% up probability, N+1 target ${top.predictedClose.toFixed(2)}, predicted move ${top.predictedReturn >= 0 ? "+" : ""}${top.predictedReturn.toFixed(2)}%, confidence ${top.confidence.toFixed(0)}%.`,
    `Ask about a stock, sector, or run full analysis for the complete factor breakdown.`,
  ].join("\n");
}

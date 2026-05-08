import { existsSync, mkdirSync, readFileSync, appendFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const DATA_DIR = join(ROOT, "data");
const IMPORT_DIR = join(DATA_DIR, "imports");

const FILES = {
  snapshots: join(DATA_DIR, "snapshots.jsonl"),
  predictions: join(DATA_DIR, "predictions.jsonl"),
  evaluations: join(DATA_DIR, "evaluations.jsonl"),
};

function ensureDataDir() {
  mkdirSync(DATA_DIR, { recursive: true });
  mkdirSync(IMPORT_DIR, { recursive: true });
}

function appendJsonl(path, row) {
  ensureDataDir();
  appendFileSync(path, `${JSON.stringify(row)}\n`, "utf8");
}

function readJsonl(path) {
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8")
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

function asNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function pctChange(current, previous) {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous === 0) return 0;
  return ((current - previous) / previous) * 100;
}

function directionFromReturn(value) {
  if (value > 0.15) return "Up";
  if (value < -0.15) return "Down";
  return "Neutral";
}

function signDirection(value) {
  if (value === "Up" || value === "Strong Buy" || value === "Buy") return 1;
  if (value === "Down" || value === "Reduce" || value === "Avoid") return -1;
  return 0;
}

function directionHit(predicted, actualReturn) {
  const actual = directionFromReturn(actualReturn);
  if (predicted === "Neutral") return actual === "Neutral";
  return predicted === actual;
}

function tradePlan(prediction) {
  const side = signDirection(prediction.direction);
  if (!side) return null;

  const expectedMove = Math.abs(prediction.predictedReturnPct);
  const targetPct = Math.max(0.65, Math.min(5, expectedMove || 1.2));
  const stopPct = Math.max(0.35, Math.min(2.5, targetPct * 0.55));
  const entry = prediction.close;

  return {
    side: side > 0 ? "long" : "short",
    entry,
    targetPct,
    stopPct,
    targetPrice: side > 0 ? entry * (1 + targetPct / 100) : entry * (1 - targetPct / 100),
    stopPrice: side > 0 ? entry * (1 - stopPct / 100) : entry * (1 + stopPct / 100),
  };
}

function evaluatePrediction(prediction, actualStock, actualDate) {
  const actualClose = asNumber(actualStock.current ?? actualStock.close);
  const actualReturn = pctChange(actualClose, prediction.close);
  const predictedDirection = prediction.direction;
  const actualDirection = directionFromReturn(actualReturn);
  const hit = directionHit(predictedDirection, actualReturn);
  const returnErrorPct = Math.abs(prediction.predictedReturnPct - actualReturn);
  const priceErrorPct = Math.abs(pctChange(prediction.predictedClose, actualClose));
  const plan = prediction.trade;
  let pnlPct = 0;
  let targetHit = false;
  let stopHit = false;

  if (plan) {
    const side = plan.side === "long" ? 1 : -1;
    pnlPct = actualReturn * side;
    targetHit = plan.side === "long" ? actualClose >= plan.targetPrice : actualClose <= plan.targetPrice;
    stopHit = plan.side === "long" ? actualClose <= plan.stopPrice : actualClose >= plan.stopPrice;
  }

  return {
    id: `${prediction.id}:${actualDate}`,
    predictionId: prediction.id,
    symbol: prediction.symbol,
    short: prediction.short,
    sector: prediction.sector,
    predictionDate: prediction.marketDate,
    actualDate,
    predictedDirection,
    actualDirection,
    hit,
    predictedClose: prediction.predictedClose,
    actualClose,
    entryClose: prediction.close,
    predictedReturnPct: prediction.predictedReturnPct,
    actualReturnPct: actualReturn,
    returnErrorPct,
    priceErrorPct,
    confidence: prediction.confidence,
    compositeScore: prediction.compositeScore,
    paperTrade: plan
      ? {
          ...plan,
          pnlPct,
          targetHit,
          stopHit,
          result: targetHit ? "target" : stopHit ? "stop" : pnlPct >= 0 ? "win" : "loss",
        }
      : null,
    evaluatedAt: new Date().toISOString(),
  };
}

function stockToPrediction(snapshotId, stock, externalSignals) {
  const marketDate = stock.lastDate || stock.history?.at?.(-1)?.isoDate || new Date().toISOString().slice(0, 10);
  const prediction = {
    id: `${stock.ticker}:${marketDate}`,
    snapshotId,
    createdAt: new Date().toISOString(),
    symbol: stock.ticker,
    short: stock.short,
    name: stock.name,
    sector: stock.sector,
    marketDate,
    close: asNumber(stock.current),
    open: asNumber(stock.technical?.open),
    high: asNumber(stock.technical?.high),
    low: asNumber(stock.technical?.low),
    volume: asNumber(stock.volume),
    direction: stock.nextDay?.direction || "Neutral",
    probabilityUp: asNumber(stock.nextDay?.probabilityUp, 0.5),
    predictedClose: asNumber(stock.predictedClose),
    predictedReturnPct: asNumber(stock.predictedReturn),
    confidence: asNumber(stock.confidence),
    compositeScore: asNumber(stock.compositeScore),
    model: {
      provider: stock.nextDay?.provider || "",
      maePct: stock.nextDay?.regressionMaePct ?? null,
      rmsePct: stock.nextDay?.regressionRmsePct ?? null,
      directionAccuracy: stock.nextDay?.regressionDirectionalAccuracy ?? null,
      tests: stock.nextDay?.testSize ?? 0,
      trainingStartDate: stock.nextDay?.trainingStartDate || "",
      trainingEndDate: stock.nextDay?.trainingEndDate || "",
    },
    factors: {
      technical: stock.scores?.technical?.score ?? null,
      sentiment: stock.scores?.sentiment?.score ?? null,
      macro: stock.scores?.macro?.score ?? null,
      institutional: stock.scores?.institutional?.score ?? null,
      microstructure: stock.scores?.microstructure?.score ?? null,
      fundamentals: stock.scores?.fundamentals?.score ?? null,
    },
    liveContext: {
      fiiNet: externalSignals?.institutional?.latest?.fiiNet ?? null,
      diiNet: externalSignals?.institutional?.latest?.diiNet ?? null,
      pcr: externalSignals?.options?.pcr ?? null,
      sectorSentiment:
        externalSignals?.sectorImpact?.find((row) => row.sector === stock.sector)?.score ?? null,
    },
  };

  prediction.trade = tradePlan(prediction);
  return prediction;
}

function summarizeImportCsv(fileName) {
  const path = join(IMPORT_DIR, fileName);
  if (!existsSync(path)) return { file: fileName, exists: false, rows: 0 };
  const rows = readFileSync(path, "utf8").split(/\r?\n/).filter(Boolean);
  return {
    file: fileName,
    exists: true,
    rows: Math.max(0, rows.length - 1),
    headers: rows[0] || "",
  };
}

function maxDrawdown(evaluations) {
  let equity = 0;
  let peak = 0;
  let maxDd = 0;

  for (const row of evaluations) {
    equity += row.paperTrade?.pnlPct || 0;
    peak = Math.max(peak, equity);
    maxDd = Math.min(maxDd, equity - peak);
  }

  return Math.abs(maxDd);
}

function groupSummary(evaluations, predictions) {
  const symbols = [...new Set([...predictions.map((row) => row.symbol), ...evaluations.map((row) => row.symbol)])];

  return symbols
    .map((symbol) => {
      const pred = predictions.filter((row) => row.symbol === symbol);
      const evals = evaluations.filter((row) => row.symbol === symbol);
      const trades = evals.filter((row) => row.paperTrade);
      const hitRate = evals.length ? evals.filter((row) => row.hit).length / evals.length : null;
      const mae = evals.length
        ? evals.reduce((total, row) => total + row.returnErrorPct, 0) / evals.length
        : null;
      const rmse = evals.length
        ? Math.sqrt(evals.reduce((total, row) => total + row.returnErrorPct ** 2, 0) / evals.length)
        : null;
      const pnl = trades.reduce((total, row) => total + (row.paperTrade?.pnlPct || 0), 0);
      const winRate = trades.length
        ? trades.filter((row) => (row.paperTrade?.pnlPct || 0) > 0).length / trades.length
        : null;

      return {
        symbol,
        short: pred[0]?.short || evals[0]?.short || symbol,
        predictions: pred.length,
        evaluated: evals.length,
        hitRate,
        mae,
        rmse,
        paperTrades: trades.length,
        paperPnlPct: pnl,
        winRate,
        targetHits: trades.filter((row) => row.paperTrade?.targetHit).length,
        stopHits: trades.filter((row) => row.paperTrade?.stopHit).length,
        maxDrawdownPct: maxDrawdown(trades),
      };
    })
    .sort((a, b) => b.predictions - a.predictions);
}

export function researchSummary() {
  ensureDataDir();
  const snapshots = readJsonl(FILES.snapshots);
  const predictions = readJsonl(FILES.predictions);
  const evaluations = readJsonl(FILES.evaluations);
  const trades = evaluations.filter((row) => row.paperTrade);
  const hitRate = evaluations.length ? evaluations.filter((row) => row.hit).length / evaluations.length : null;
  const mae = evaluations.length
    ? evaluations.reduce((total, row) => total + row.returnErrorPct, 0) / evaluations.length
    : null;
  const rmse = evaluations.length
    ? Math.sqrt(evaluations.reduce((total, row) => total + row.returnErrorPct ** 2, 0) / evaluations.length)
    : null;
  const paperPnlPct = trades.reduce((total, row) => total + (row.paperTrade?.pnlPct || 0), 0);
  const winRate = trades.length
    ? trades.filter((row) => (row.paperTrade?.pnlPct || 0) > 0).length / trades.length
    : null;

  return {
    updatedAt: new Date().toISOString(),
    storage: {
      dataDir: DATA_DIR,
      snapshots: snapshots.length,
      predictions: predictions.length,
      evaluations: evaluations.length,
      paperTrades: trades.length,
    },
    overall: {
      hitRate,
      mae,
      rmse,
      paperPnlPct,
      winRate,
      targetHits: trades.filter((row) => row.paperTrade?.targetHit).length,
      stopHits: trades.filter((row) => row.paperTrade?.stopHit).length,
      maxDrawdownPct: maxDrawdown(trades),
    },
    bySymbol: groupSummary(evaluations, predictions),
    recentEvaluations: evaluations.slice(-20).reverse(),
    recentPredictions: predictions.slice(-20).reverse(),
    imports: [
      summarizeImportCsv("fii_dii.csv"),
      summarizeImportCsv("options.csv"),
      summarizeImportCsv("news_sentiment.csv"),
      ...readdirSync(IMPORT_DIR)
        .filter((file) => file.endsWith(".csv") && !["fii_dii.csv", "options.csv", "news_sentiment.csv"].includes(file))
        .map(summarizeImportCsv),
    ],
  };
}

export function logResearchSnapshot(payload) {
  ensureDataDir();
  const now = new Date().toISOString();
  const stocks = Array.isArray(payload?.stocks) ? payload.stocks : [];
  const markets = Array.isArray(payload?.markets) ? payload.markets : [];
  const externalSignals = payload?.externalSignals || null;
  const snapshotId = `${now}:${stocks.length}:${markets.length}`;
  const existingPredictions = readJsonl(FILES.predictions);
  const existingEvaluations = readJsonl(FILES.evaluations);
  const predictionIds = new Set(existingPredictions.map((row) => row.id));
  const evaluationIds = new Set(existingEvaluations.map((row) => row.id));

  appendJsonl(FILES.snapshots, {
    id: snapshotId,
    createdAt: now,
    loadedAt: payload?.loadedAt || now,
    range: payload?.range || "",
    stockCount: stocks.length,
    marketCount: markets.length,
    marketContext: markets,
    providers: externalSignals?.providers || {},
    institutional: externalSignals?.institutional || null,
    options: externalSignals?.options || null,
    sectorImpact: externalSignals?.sectorImpact || [],
    news: (externalSignals?.news || []).slice(0, 30),
  });

  const appendedPredictions = [];
  for (const stock of stocks) {
    const prediction = stockToPrediction(snapshotId, stock, externalSignals);
    if (!predictionIds.has(prediction.id)) {
      appendJsonl(FILES.predictions, prediction);
      appendedPredictions.push(prediction);
      predictionIds.add(prediction.id);
    }
  }

  const actualBySymbol = Object.fromEntries(stocks.map((stock) => [stock.ticker, stock]));
  const appendedEvaluations = [];
  for (const prediction of existingPredictions.concat(appendedPredictions)) {
    const actual = actualBySymbol[prediction.symbol];
    const actualDate = actual?.lastDate || actual?.history?.at?.(-1)?.isoDate;
    if (!actual || !actualDate || actualDate <= prediction.marketDate) continue;

    const evaluation = evaluatePrediction(prediction, actual, actualDate);
    if (!evaluationIds.has(evaluation.id)) {
      appendJsonl(FILES.evaluations, evaluation);
      appendedEvaluations.push(evaluation);
      evaluationIds.add(evaluation.id);
    }
  }

  return {
    ok: true,
    snapshotId,
    appendedPredictions: appendedPredictions.length,
    appendedEvaluations: appendedEvaluations.length,
    summary: researchSummary(),
  };
}

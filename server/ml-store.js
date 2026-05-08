import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const execFileAsync = promisify(execFile);
const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const DATA_DIR = join(ROOT, "data");
const ML_DIR = join(DATA_DIR, "ml");
const SCRIPT = join(ROOT, "scripts", "ml_pipeline.py");
const VENV_PYTHON = join(ROOT, ".venv-finbert", "Scripts", "python.exe");
const ALLOWED_RANGES = new Set(["3mo", "6mo", "1y", "2y", "5y", "max"]);
const ALLOWED_BACKENDS = new Set(["auto", "xgboost", "lightgbm", "baseline"]);

function ensureMlDir() {
  mkdirSync(ML_DIR, { recursive: true });
}

function readJsonFile(fileName, fallback = null) {
  const path = join(ML_DIR, fileName);
  if (!existsSync(path)) return fallback;
  return JSON.parse(readFileSync(path, "utf8"));
}

function fileInfo(fileName) {
  const path = join(ML_DIR, fileName);
  if (!existsSync(path)) {
    return {
      file: fileName,
      exists: false,
      bytes: 0,
      updatedAt: null,
    };
  }
  const stats = statSync(path);
  return {
    file: fileName,
    exists: true,
    bytes: stats.size,
    updatedAt: stats.mtime.toISOString(),
  };
}

export function mlSummary() {
  ensureMlDir();
  const report = readJsonFile("model_report.json");
  const latestPredictions = readJsonFile("latest_predictions.json", []);
  const modelCard = readJsonFile("model_card.json");

  return {
    ok: Boolean(report?.ok),
    status: report?.ok ? "trained" : "missing_model_report",
    report,
    latestPredictions,
    modelCard,
    files: [
      fileInfo("features.csv"),
      fileInfo("backtest_predictions.csv"),
      fileInfo("latest_predictions.json"),
      fileInfo("model_report.json"),
      fileInfo("model_card.json"),
    ],
    commands: {
      trainAuto: "npm run ml:train",
      trainBaseline: "npm run ml:train:baseline",
      installMlDeps: "pip install -r requirements-ml.txt",
    },
  };
}

export async function runMlTraining(options = {}) {
  ensureMlDir();
  const range = ALLOWED_RANGES.has(options.range) ? options.range : "max";
  const backend = ALLOWED_BACKENDS.has(options.backend) ? options.backend : "auto";
  const python = process.env.PYTHON || (existsSync(VENV_PYTHON) ? VENV_PYTHON : "python");
  const startedAt = Date.now();

  const { stdout, stderr } = await execFileAsync(
    python,
    [SCRIPT, "--range", range, "--backend", backend],
    {
      cwd: ROOT,
      env: process.env,
      timeout: Number(process.env.ML_TRAIN_TIMEOUT_MS || 15 * 60_000),
      maxBuffer: 12 * 1024 * 1024,
      windowsHide: true,
    },
  );

  return {
    ok: true,
    range,
    backend,
    ms: Date.now() - startedAt,
    stdout: stdout.trim(),
    stderr: stderr.trim(),
    summary: mlSummary(),
  };
}

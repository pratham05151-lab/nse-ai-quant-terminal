#!/usr/bin/env python3
"""
Build a historical feature dataset and train next-day stock models outside React.

The pipeline is intentionally dependency-tolerant:
- If xgboost or lightgbm is installed, it uses that backend.
- Otherwise it falls back to a pure-Python online logistic/ridge model so the
  app remains usable before heavy ML packages are installed.

Outputs:
- data/ml/features.csv
- data/ml/backtest_predictions.csv
- data/ml/latest_predictions.json
- data/ml/model_report.json
- data/ml/model_card.json
"""

from __future__ import annotations

import argparse
import csv
import json
import math
import os
import statistics
import sys
import time
import urllib.parse
import urllib.request
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
IMPORT_DIR = DATA_DIR / "imports"
ML_DIR = DATA_DIR / "ml"


STOCKS = [
    {"ticker": "HDFCBANK.NS", "short": "HDFC", "name": "HDFC Bank", "sector": "bank", "beta": 0.95},
    {"ticker": "ICICIBANK.NS", "short": "ICICIB", "name": "ICICI Bank", "sector": "bank", "beta": 1.05},
    {"ticker": "SBIN.NS", "short": "SBI", "name": "State Bank of India", "sector": "bank", "beta": 1.15},
    {"ticker": "TCS.NS", "short": "TCS", "name": "Tata Consultancy Services", "sector": "it", "beta": 0.82},
    {"ticker": "INFY.NS", "short": "INFY", "name": "Infosys", "sector": "it", "beta": 0.88},
    {"ticker": "RELIANCE.NS", "short": "RELIANCE", "name": "Reliance Industries", "sector": "oil", "beta": 1.0},
    {"ticker": "ONGC.NS", "short": "ONGC", "name": "ONGC", "sector": "oil", "beta": 1.22},
    {"ticker": "MARUTI.NS", "short": "MARUTI", "name": "Maruti Suzuki", "sector": "auto", "beta": 0.9},
    {"ticker": "M&M.NS", "short": "M&M", "name": "Mahindra & Mahindra", "sector": "auto", "beta": 1.08},
]


FEATURE_COLUMNS = [
    "daily_return",
    "weekly_return",
    "monthly_return",
    "overnight_return",
    "intraday_return",
    "lag2_return",
    "lag3_return",
    "lag5_return",
    "ma5_distance",
    "ma10_distance",
    "ma20_distance",
    "ma50_distance",
    "ma200_distance",
    "rsi14",
    "rsi_delta5",
    "macd",
    "macd_signal",
    "macd_hist",
    "roc12",
    "momentum10",
    "momentum_norm",
    "atr14_pct",
    "hist_vol30",
    "bollinger_width20",
    "bollinger_b",
    "volume_z20",
    "volume_trend",
    "obv_slope20",
    "trend_consistency",
    "return_skewness",
    "beta",
    "pcr",
    "fii_net",
    "dii_net",
    "institutional_net",
    "sentiment_score",
    "sentiment_count",
    "sector_bank",
    "sector_it",
    "sector_oil",
    "sector_auto",
    "day_of_week",
    "month",
    "expiry_week",
]


def ensure_dirs() -> None:
    ML_DIR.mkdir(parents=True, exist_ok=True)
    IMPORT_DIR.mkdir(parents=True, exist_ok=True)


def parse_date(value: str | None) -> str:
    if not value:
        return ""
    value = value.strip()
    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%Y/%m/%d", "%d %b %Y", "%d-%b-%Y"):
        try:
            return datetime.strptime(value, fmt).date().isoformat()
        except ValueError:
            pass
    return value[:10]


def as_float(value, default: float = 0.0) -> float:
    try:
        if value is None or value == "":
            return default
        return float(str(value).replace(",", "").replace("Cr", "").strip())
    except (TypeError, ValueError):
        return default


def mean(values) -> float:
    vals = [float(v) for v in values if v is not None and math.isfinite(float(v))]
    return sum(vals) / len(vals) if vals else 0.0


def std(values) -> float:
    vals = [float(v) for v in values if v is not None and math.isfinite(float(v))]
    return statistics.pstdev(vals) if len(vals) > 1 else 0.0


def pct_change(current: float, previous: float) -> float:
    if not previous:
        return 0.0
    return ((current - previous) / previous) * 100.0


def clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def sigmoid(value: float) -> float:
    return 1.0 / (1.0 + math.exp(-clamp(value, -30.0, 30.0)))


def read_csv_rows(path: Path) -> list[dict]:
    if not path.exists():
        return []
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        return list(csv.DictReader(handle))


def load_price_imports() -> dict[str, list[dict]]:
    rows = read_csv_rows(IMPORT_DIR / "prices.csv")
    by_symbol: dict[str, list[dict]] = defaultdict(list)
    for row in rows:
        symbol = (row.get("symbol") or row.get("ticker") or "").strip()
        if not symbol:
            continue
        by_symbol[symbol].append(
            {
                "date": parse_date(row.get("date")),
                "open": as_float(row.get("open")),
                "high": as_float(row.get("high")),
                "low": as_float(row.get("low")),
                "close": as_float(row.get("close")),
                "adj_close": as_float(row.get("adj_close") or row.get("adjusted_close") or row.get("close")),
                "volume": as_float(row.get("volume")),
                "source": "data/imports/prices.csv",
            }
        )
    return {symbol: sorted(items, key=lambda item: item["date"]) for symbol, items in by_symbol.items()}


def load_fii_dii() -> tuple[dict[str, dict], int]:
    rows = read_csv_rows(IMPORT_DIR / "fii_dii.csv")
    out = {}
    for row in rows:
        date = parse_date(row.get("date"))
        if not date:
            continue
        out[date] = {
            "fii_net": as_float(row.get("fii_net")),
            "dii_net": as_float(row.get("dii_net")),
        }
    return out, len(rows)


def load_options() -> tuple[dict[tuple[str, str], dict], int]:
    rows = read_csv_rows(IMPORT_DIR / "options.csv")
    out = {}
    for row in rows:
        date = parse_date(row.get("date"))
        symbol = (row.get("symbol") or "NIFTY").strip().upper()
        if not date:
            continue
        out[(date, symbol)] = {
            "pcr": as_float(row.get("pcr")),
            "call_oi": as_float(row.get("call_oi")),
            "put_oi": as_float(row.get("put_oi")),
            "call_volume": as_float(row.get("call_volume")),
            "put_volume": as_float(row.get("put_volume")),
        }
    return out, len(rows)


def load_news_sentiment() -> tuple[dict[tuple[str, str], dict], int]:
    rows = read_csv_rows(IMPORT_DIR / "news_sentiment.csv")
    bucket: dict[tuple[str, str], list[float]] = defaultdict(list)
    for row in rows:
        date = parse_date(row.get("date"))
        key = (row.get("symbol_or_sector") or row.get("symbol") or row.get("sector") or "").strip().lower()
        if not date or not key:
            continue
        bucket[(date, key)].append(as_float(row.get("sentiment_score")))
    out = {
        key: {"sentiment_score": mean(values), "sentiment_count": len(values)}
        for key, values in bucket.items()
    }
    return out, len(rows)


def fetch_yahoo_history(symbol: str, range_name: str) -> list[dict]:
    query = urllib.parse.urlencode(
        {
            "range": range_name,
            "interval": "1d",
            "includePrePost": "false",
            "events": "div,splits",
        }
    )
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(symbol)}?{query}"
    request = urllib.request.Request(
        url,
        headers={
            "Accept": "application/json",
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36",
        },
    )
    with urllib.request.urlopen(request, timeout=25) as response:
        payload = json.loads(response.read().decode("utf-8"))

    chart = payload.get("chart", {})
    if chart.get("error"):
        raise RuntimeError(chart["error"].get("description") or chart["error"].get("code") or "Yahoo error")

    result = (chart.get("result") or [{}])[0]
    timestamps = result.get("timestamp") or []
    quote = ((result.get("indicators") or {}).get("quote") or [{}])[0]
    adj = (((result.get("indicators") or {}).get("adjclose") or [{}])[0]).get("adjclose") or []
    rows = []
    for index, timestamp in enumerate(timestamps):
        close = quote.get("close", [None] * len(timestamps))[index]
        if close is None:
            continue
        date = datetime.fromtimestamp(timestamp, timezone.utc).date().isoformat()
        open_value = quote.get("open", [None] * len(timestamps))[index] or close
        high = quote.get("high", [None] * len(timestamps))[index] or max(open_value, close)
        low = quote.get("low", [None] * len(timestamps))[index] or min(open_value, close)
        rows.append(
            {
                "date": date,
                "open": float(open_value),
                "high": float(high),
                "low": float(low),
                "close": float(close),
                "adj_close": float(adj[index] if index < len(adj) and adj[index] is not None else close),
                "volume": float(quote.get("volume", [0] * len(timestamps))[index] or 0),
                "source": "Yahoo Finance",
            }
        )
    if len(rows) < 80:
        raise RuntimeError(f"Yahoo returned too few rows for {symbol}: {len(rows)}")
    return rows


def sma(values: list[float], index: int, period: int) -> float:
    if index + 1 < period:
        return mean(values[: index + 1])
    return mean(values[index - period + 1 : index + 1])


def ema_series(values: list[float], period: int) -> list[float]:
    if not values:
        return []
    alpha = 2.0 / (period + 1)
    out = [values[0]]
    for value in values[1:]:
        out.append(value * alpha + out[-1] * (1 - alpha))
    return out


def rsi_at(values: list[float], index: int, period: int = 14) -> float:
    if index < period:
        return 50.0
    gains = []
    losses = []
    for i in range(index - period + 1, index + 1):
        delta = values[i] - values[i - 1]
        gains.append(max(delta, 0.0))
        losses.append(abs(min(delta, 0.0)))
    avg_gain = mean(gains)
    avg_loss = mean(losses)
    if avg_loss == 0:
        return 100.0
    rs = avg_gain / avg_loss
    return 100.0 - 100.0 / (1.0 + rs)


def atr_at(rows: list[dict], index: int, period: int = 14) -> float:
    if index == 0:
        return rows[0]["high"] - rows[0]["low"]
    start = max(1, index - period + 1)
    trs = []
    for i in range(start, index + 1):
        prev_close = rows[i - 1]["close"]
        trs.append(
            max(
                rows[i]["high"] - rows[i]["low"],
                abs(rows[i]["high"] - prev_close),
                abs(rows[i]["low"] - prev_close),
            )
        )
    return mean(trs)


def is_expiry_week(date_text: str) -> int:
    date = datetime.strptime(date_text, "%Y-%m-%d").date()
    last = date.replace(day=28)
    while True:
        try:
            last = last.replace(day=last.day + 1)
        except ValueError:
            break
    last_day = last
    while last_day.weekday() != 3:
        last_day = last_day.replace(day=last_day.day - 1)
    return 1 if abs((last_day - date).days) <= 4 else 0


def build_rows_for_symbol(stock: dict, history: list[dict], imports: dict) -> tuple[list[dict], dict | None]:
    rows = sorted(history, key=lambda item: item["date"])
    closes = [row["close"] for row in rows]
    volumes = [row["volume"] for row in rows]
    ema12 = ema_series(closes, 12)
    ema26 = ema_series(closes, 26)
    macd_values = [a - b for a, b in zip(ema12, ema26)]
    macd_signal = ema_series(macd_values, 9)
    obv = [0.0]
    for index in range(1, len(rows)):
        direction = 1 if closes[index] > closes[index - 1] else -1 if closes[index] < closes[index - 1] else 0
        obv.append(obv[-1] + direction * volumes[index])

    feature_rows = []
    latest = None
    start = 220 if len(rows) > 280 else 70
    for index in range(start, len(rows)):
        row = rows[index]
        prev = rows[index - 1]
        date = row["date"]
        close = row["close"]
        option = imports["options"].get((date, stock["ticker"].upper())) or imports["options"].get((date, "NIFTY")) or {}
        flow = imports["fii_dii"].get(date, {})
        news = (
            imports["news"].get((date, stock["ticker"].lower()))
            or imports["news"].get((date, stock["short"].lower()))
            or imports["news"].get((date, stock["sector"].lower()))
            or imports["news"].get((date, "market"))
            or {}
        )
        daily_returns = [
            pct_change(closes[i], closes[i - 1])
            for i in range(max(1, index - 30), index + 1)
        ]
        volume_window = volumes[max(0, index - 20) : index + 1]
        volume_5d = volumes[max(0, index - 4) : index + 1]
        avg_vol_20 = mean(volume_window) or 1.0
        avg_vol_5 = mean(volume_5d) or avg_vol_20
        ma20 = sma(closes, index, 20)
        bb_std = std(closes[max(0, index - 19) : index + 1])
        bb_width = ((4 * bb_std) / ma20) * 100 if ma20 else 0.0
        bb_lower = ma20 - 2 * bb_std if ma20 else close
        bb_range = 4 * bb_std if bb_std > 0 else 1.0
        bollinger_b = (close - bb_lower) / bb_range if bb_range > 0 else 0.5
        rsi_now = rsi_at(closes, index, 14)
        rsi_prev5 = rsi_at(closes, max(0, index - 5), 14) if index >= 19 else rsi_now
        atr_val = atr_at(rows, index, 14)
        momentum_val = close - closes[max(0, index - 10)]
        momentum_norm = momentum_val / atr_val if atr_val > 0 else 0.0
        up_days = sum(1 for i in range(max(1, index - 4), index + 1) if closes[i] > closes[i - 1])
        recent_rets = [pct_change(closes[i], closes[i - 1]) for i in range(max(1, index - 19), index + 1)]
        ret_m = mean(recent_rets)
        ret_s = std(recent_rets) or 1.0
        skewness = mean([(r - ret_m) / ret_s for r in recent_rets if ret_s > 0]) if len(recent_rets) > 2 else 0.0
        # Compute skewness properly (3rd moment)
        skewness = mean([((r - ret_m) / ret_s) ** 3 for r in recent_rets]) if len(recent_rets) > 2 else 0.0
        date_obj = datetime.strptime(date, "%Y-%m-%d")
        next_row = rows[index + 1] if index + 1 < len(rows) else None
        features = {
            "date": date,
            "symbol": stock["ticker"],
            "short": stock["short"],
            "sector": stock["sector"],
            "open": row["open"],
            "high": row["high"],
            "low": row["low"],
            "close": close,
            "adj_close": row["adj_close"],
            "volume": row["volume"],
            "source": row.get("source", ""),
            "daily_return": pct_change(close, prev["close"]),
            "weekly_return": pct_change(close, closes[max(0, index - 5)]),
            "monthly_return": pct_change(close, closes[max(0, index - 21)]),
            "overnight_return": pct_change(row["open"], prev["close"]),
            "intraday_return": pct_change(close, row["open"]),
            "lag2_return": pct_change(close, closes[max(0, index - 2)]),
            "lag3_return": pct_change(close, closes[max(0, index - 3)]),
            "lag5_return": pct_change(close, closes[max(0, index - 5)]),
            "ma5_distance": pct_change(close, sma(closes, index, 5)),
            "ma10_distance": pct_change(close, sma(closes, index, 10)),
            "ma20_distance": pct_change(close, ma20),
            "ma50_distance": pct_change(close, sma(closes, index, 50)),
            "ma200_distance": pct_change(close, sma(closes, index, 200)),
            "rsi14": rsi_now,
            "rsi_delta5": rsi_now - rsi_prev5,
            "macd": macd_values[index],
            "macd_signal": macd_signal[index],
            "macd_hist": macd_values[index] - macd_signal[index],
            "roc12": pct_change(close, closes[max(0, index - 12)]),
            "momentum10": momentum_val,
            "momentum_norm": momentum_norm,
            "atr14_pct": pct_change(close + atr_val, close),
            "hist_vol30": std(daily_returns) * math.sqrt(252),
            "bollinger_width20": bb_width,
            "bollinger_b": bollinger_b,
            "volume_z20": (row["volume"] - mean(volume_window)) / (std(volume_window) or 1.0),
            "volume_trend": avg_vol_5 / avg_vol_20 if avg_vol_20 > 0 else 1.0,
            "obv_slope20": obv[index] - obv[max(0, index - 20)],
            "trend_consistency": up_days,
            "return_skewness": skewness,
            "beta": stock["beta"],
            "pcr": as_float(option.get("pcr")),
            "fii_net": as_float(flow.get("fii_net")),
            "dii_net": as_float(flow.get("dii_net")),
            "institutional_net": as_float(flow.get("fii_net")) + as_float(flow.get("dii_net")),
            "sentiment_score": as_float(news.get("sentiment_score")),
            "sentiment_count": as_float(news.get("sentiment_count")),
            "sector_bank": 1 if stock["sector"] == "bank" else 0,
            "sector_it": 1 if stock["sector"] == "it" else 0,
            "sector_oil": 1 if stock["sector"] == "oil" else 0,
            "sector_auto": 1 if stock["sector"] == "auto" else 0,
            "day_of_week": date_obj.weekday(),
            "month": date_obj.month,
            "expiry_week": is_expiry_week(date),
            "has_fii_dii": 1 if flow else 0,
            "has_options": 1 if option else 0,
            "has_news": 1 if news else 0,
        }
        if next_row:
            features.update(
                {
                    "next_day_close": next_row["close"],
                    "next_day_high": next_row["high"],
                    "next_day_low": next_row["low"],
                    "next_day_return": pct_change(next_row["close"], close),
                    "next_day_direction": 1 if next_row["close"] > close else 0,
                }
            )
            feature_rows.append(features)
        else:
            latest = features
    return feature_rows, latest


def vector(row: dict) -> list[float]:
    return [as_float(row.get(name)) for name in FEATURE_COLUMNS]


def standardizer(rows: list[dict]) -> tuple[list[float], list[float]]:
    cols = list(zip(*(vector(row) for row in rows)))
    means = [mean(col) for col in cols]
    stds = [std(col) or 1.0 for col in cols]
    return means, stds


def transform(row: dict, means: list[float], stds: list[float]) -> list[float]:
    return [(value - means[index]) / stds[index] for index, value in enumerate(vector(row))]


def fit_logistic(rows: list[dict], means: list[float], stds: list[float], epochs: int = 50) -> list[float]:
    weights = [0.0] * len(FEATURE_COLUMNS)
    lr = 0.035
    reg = 0.02
    for epoch in range(epochs):
        lr_t = lr / (1.0 + epoch * 0.008)
        for row in rows:
            x = transform(row, means, stds)
            y = as_float(row["next_day_direction"])
            pred = sigmoid(sum(w * v for w, v in zip(weights, x)))
            err = pred - y
            for i, value in enumerate(x):
                grad = clamp(err * value + reg * weights[i], -5.0, 5.0)
                weights[i] -= lr_t * grad
    return weights


def fit_ridge(rows: list[dict], means: list[float], stds: list[float], epochs: int = 70) -> list[float]:
    weights = [0.0] * len(FEATURE_COLUMNS)
    lr = 0.008
    reg = 0.06
    for epoch in range(epochs):
        lr_t = lr / (1.0 + epoch * 0.006)
        for row in rows:
            x = transform(row, means, stds)
            y = clamp(as_float(row["next_day_return"]) / 6.0, -1.4, 1.4)
            pred = sum(w * v for w, v in zip(weights, x))
            err = pred - y
            for i, value in enumerate(x):
                grad = clamp(err * value + reg * weights[i], -5.0, 5.0)
                weights[i] -= lr_t * grad
    return weights


def predict_baseline(row: dict, means: list[float], stds: list[float], clf: list[float], reg: list[float]) -> tuple[float, float]:
    x = transform(row, means, stds)
    probability = sigmoid(sum(w * v for w, v in zip(clf, x)))
    predicted_return = clamp(sum(w * v for w, v in zip(reg, x)) * 3.0, -4.0, 4.0)
    return probability, predicted_return


def try_import_backend(name: str):
    if name == "xgboost":
        try:
            from xgboost import XGBClassifier, XGBRegressor  # type: ignore

            return XGBClassifier, XGBRegressor
        except Exception:
            return None
    if name == "lightgbm":
        try:
            from lightgbm import LGBMClassifier, LGBMRegressor  # type: ignore

            return LGBMClassifier, LGBMRegressor
        except Exception:
            return None
    return None


def predict_with_optional_booster(train_rows: list[dict], test_rows: list[dict], backend: str) -> tuple[str, list[dict]]:
    if backend == "baseline":
        return "python_online_baseline", []
    candidates = [backend] if backend in ("xgboost", "lightgbm") else ["xgboost", "lightgbm"]
    selected = None
    classes = None
    for candidate in candidates:
        classes = try_import_backend(candidate)
        if classes:
            selected = candidate
            break
    if not selected or not classes:
        return "python_online_baseline", []

    clf_class, reg_class = classes
    x_train = [vector(row) for row in train_rows]
    y_dir = [int(row["next_day_direction"]) for row in train_rows]
    y_ret = [as_float(row["next_day_return"]) for row in train_rows]
    x_test = [vector(row) for row in test_rows]
    if not x_train or not x_test:
        return selected, []

    common = {"random_state": 42}
    if selected == "xgboost":
        clf = clf_class(n_estimators=80, max_depth=3, learning_rate=0.06, subsample=0.88, colsample_bytree=0.9, eval_metric="logloss", **common)
        reg = reg_class(n_estimators=90, max_depth=3, learning_rate=0.05, subsample=0.88, colsample_bytree=0.9, objective="reg:squarederror", **common)
    else:
        clf = clf_class(n_estimators=90, max_depth=4, learning_rate=0.04, subsample=0.88, colsample_bytree=0.9, verbose=-1, **common)
        reg = reg_class(n_estimators=100, max_depth=4, learning_rate=0.04, subsample=0.88, colsample_bytree=0.9, verbose=-1, **common)
    clf.fit(x_train, y_dir)
    reg.fit(x_train, y_ret)
    probabilities = clf.predict_proba(x_test)
    returns = reg.predict(x_test)
    output = []
    for index, row in enumerate(test_rows):
        probability = float(probabilities[index][1] if len(probabilities[index]) > 1 else probabilities[index][0])
        output.append({**row, "probability_up": probability, "predicted_return": clamp(float(returns[index]), -5.0, 5.0)})
    return selected, output


def split_dates(rows: list[dict]) -> list[str]:
    return sorted({row["date"] for row in rows})


def walk_forward(rows: list[dict], backend: str = "auto") -> tuple[str, list[dict]]:
    ordered = sorted(rows, key=lambda row: (row["date"], row["symbol"]))
    dates = split_dates(ordered)
    if len(dates) < 80:
        return "insufficient_history", []

    min_dates = max(120, min(260, int(len(dates) * 0.28)))
    predictions = []
    selected_backend = "python_online_baseline"

    if backend in ("auto", "xgboost", "lightgbm"):
        refit_every = 30
        boosted_ok = False
        for offset in range(min_dates, len(dates), refit_every):
            train_dates = set(dates[:offset])
            test_dates = set(dates[offset : min(len(dates), offset + refit_every)])
            train_rows = [row for row in ordered if row["date"] in train_dates]
            test_rows = [row for row in ordered if row["date"] in test_dates]
            selected, batch = predict_with_optional_booster(train_rows, test_rows, backend)
            if batch:
                selected_backend = selected
                predictions.extend(batch)
                boosted_ok = True
            else:
                break
        if boosted_ok:
            return selected_backend, predictions

    train_cutoff = dates[min_dates - 1]
    initial = [row for row in ordered if row["date"] <= train_cutoff]
    means, stds = standardizer(initial)
    clf = fit_logistic(initial, means, stds)
    reg = fit_ridge(initial, means, stds)
    restandardize_counter = 0
    for date in dates[min_dates:]:
        todays_rows = [row for row in ordered if row["date"] == date]
        for row in todays_rows:
            probability, predicted_return = predict_baseline(row, means, stds, clf, reg)
            predictions.append({**row, "probability_up": probability, "predicted_return": predicted_return})
        # Online expansion after scoring the date. This avoids future leakage.
        for row in todays_rows:
            x = transform(row, means, stds)
            y_dir = as_float(row["next_day_direction"])
            pred = sigmoid(sum(w * v for w, v in zip(clf, x)))
            err = pred - y_dir
            for i, value in enumerate(x):
                grad = clamp(err * value, -3.0, 3.0)
                clf[i] -= 0.015 * grad
            y_ret = clamp(as_float(row["next_day_return"]) / 6.0, -1.4, 1.4)
            rpred = sum(w * v for w, v in zip(reg, x))
            rerr = rpred - y_ret
            for i, value in enumerate(x):
                grad = clamp(rerr * value, -3.0, 3.0)
                reg[i] = clamp(reg[i] - 0.005 * grad, -2.5, 2.5)
        # Re-compute standardizer every 30 days for rolling normalization
        restandardize_counter += 1
        if restandardize_counter >= 30:
            scored_so_far = [row for row in ordered if row["date"] <= date]
            means, stds = standardizer(scored_so_far[-min(len(scored_so_far), min_dates * 3):])
            restandardize_counter = 0
    return selected_backend, predictions


def simulate_trade(row: dict, slippage_bps: float, transaction_bps: float, threshold: float = 0.30) -> dict:
    predicted_return = as_float(row["predicted_return"])
    probability = as_float(row.get("probability_up"), 0.5)
    if abs(predicted_return) < threshold or abs(probability - 0.5) < 0.10:
        return {"traded": False, "pnl_pct": 0.0, "result": "no_trade", "target_hit": False, "stop_hit": False}
    side = 1 if predicted_return > 0 else -1
    entry = as_float(row["close"])
    target_pct = clamp(abs(predicted_return), 0.65, 5.0)
    stop_pct = clamp(target_pct * 0.45, 0.30, 2.2)
    next_high = as_float(row["next_day_high"], entry)
    next_low = as_float(row["next_day_low"], entry)
    actual_return = as_float(row["next_day_return"])
    cost_pct = (slippage_bps + transaction_bps) * 2 * 0.01
    target_hit = False
    stop_hit = False
    gross = actual_return * side
    if side > 0:
        target_price = entry * (1 + target_pct / 100)
        stop_price = entry * (1 - stop_pct / 100)
        target_hit = next_high >= target_price
        stop_hit = next_low <= stop_price
    else:
        target_price = entry * (1 - target_pct / 100)
        stop_price = entry * (1 + stop_pct / 100)
        target_hit = next_low <= target_price
        stop_hit = next_high >= stop_price
    if target_hit and stop_hit:
        gross = -stop_pct
        result = "ambiguous_stop_first"
        target_hit = False
    elif stop_hit:
        gross = -stop_pct
        result = "stop"
    elif target_hit:
        gross = target_pct
        result = "target"
    else:
        result = "win" if gross > 0 else "loss"
    return {
        "traded": True,
        "side": "long" if side > 0 else "short",
        "pnl_pct": gross - cost_pct,
        "result": result,
        "target_hit": target_hit,
        "stop_hit": stop_hit,
        "target_pct": target_pct,
        "stop_pct": stop_pct,
    }


def max_drawdown(values: list[float]) -> float:
    equity = 0.0
    peak = 0.0
    max_dd = 0.0
    for value in values:
        equity += value
        peak = max(peak, equity)
        max_dd = min(max_dd, equity - peak)
    return abs(max_dd)


def summarize_predictions(predictions: list[dict], slippage_bps: float, transaction_bps: float) -> tuple[dict, list[dict]]:
    if not predictions:
        return {}, []
    enriched = []
    for row in predictions:
        actual = as_float(row["next_day_return"])
        predicted_return = as_float(row["predicted_return"])
        probability = as_float(row["probability_up"], 0.5)
        predicted_direction = 1 if probability >= 0.5 else 0
        hit = predicted_direction == int(row["next_day_direction"])
        trade = simulate_trade(row, slippage_bps, transaction_bps)
        enriched.append(
            {
                **row,
                "predicted_direction": predicted_direction,
                "hit": hit,
                "return_error_pct": abs(predicted_return - actual),
                "trade": trade,
            }
        )
    trades = [row for row in enriched if row["trade"]["traded"]]
    pnls = [row["trade"]["pnl_pct"] for row in trades]
    avg_pnl = mean(pnls)
    pnl_std = std(pnls)
    by_symbol = []
    for symbol in sorted({row["symbol"] for row in enriched}):
        rows = [row for row in enriched if row["symbol"] == symbol]
        symbol_trades = [row for row in rows if row["trade"]["traded"]]
        symbol_pnls = [row["trade"]["pnl_pct"] for row in symbol_trades]
        by_symbol.append(
            {
                "symbol": symbol,
                "short": rows[0].get("short", symbol),
                "samples": len(rows),
                "hitRate": mean([1 if row["hit"] else 0 for row in rows]),
                "maePct": mean([row["return_error_pct"] for row in rows]),
                "paperPnlPct": sum(symbol_pnls),
                "expectancyPct": mean(symbol_pnls),
                "trades": len(symbol_trades),
            }
        )
    summary = {
        "samples": len(enriched),
        "hitRate": mean([1 if row["hit"] else 0 for row in enriched]),
        "maePct": mean([row["return_error_pct"] for row in enriched]),
        "rmsePct": math.sqrt(mean([row["return_error_pct"] ** 2 for row in enriched])),
        "brier": mean([(as_float(row["probability_up"]) - as_float(row["next_day_direction"])) ** 2 for row in enriched]),
        "paper": {
            "trades": len(trades),
            "exposure": len(trades) / len(enriched) if enriched else 0,
            "paperPnlPct": sum(pnls),
            "expectancyPct": avg_pnl,
            "averageWinPct": mean([pnl for pnl in pnls if pnl > 0]),
            "averageLossPct": mean([pnl for pnl in pnls if pnl <= 0]),
            "winRate": mean([1 if pnl > 0 else 0 for pnl in pnls]),
            "sharpeApprox": (avg_pnl / pnl_std * math.sqrt(252)) if pnl_std else 0.0,
            "maxDrawdownPct": max_drawdown(pnls),
            "targetHitRate": mean([1 if row["trade"].get("target_hit") else 0 for row in trades]),
            "stopHitRate": mean([1 if row["trade"].get("stop_hit") else 0 for row in trades]),
            "slippageBps": slippage_bps,
            "transactionBps": transaction_bps,
        },
        "bySymbol": by_symbol,
    }
    return summary, enriched


def train_latest(rows: list[dict], latest_rows: list[dict], backend: str) -> tuple[str, list[dict]]:
    selected, boosted = predict_with_optional_booster(rows, latest_rows, backend)
    if boosted:
        latest = boosted
        selected_backend = selected
    else:
        means, stds = standardizer(rows)
        clf = fit_logistic(rows, means, stds, epochs=70)
        reg = fit_ridge(rows, means, stds, epochs=90)
        latest = []
        for row in latest_rows:
            probability, predicted_return = predict_baseline(row, means, stds, clf, reg)
            latest.append({**row, "probability_up": probability, "predicted_return": predicted_return})
        selected_backend = "python_online_baseline"

    output = []
    for row in latest:
        predicted_return = as_float(row["predicted_return"])
        close = as_float(row["close"])
        output.append(
            {
                "date": row["date"],
                "symbol": row["symbol"],
                "short": row.get("short", row["symbol"]),
                "sector": row.get("sector", ""),
                "close": close,
                "probabilityUp": as_float(row["probability_up"], 0.5),
                "predictedReturnPct": predicted_return,
                "predictedClose": close * (1 + predicted_return / 100),
                "direction": "Up" if predicted_return > 0.15 else "Down" if predicted_return < -0.15 else "Neutral",
                "backend": selected_backend,
            }
        )
    return selected_backend, output


def write_csv(path: Path, rows: list[dict], fieldnames: list[str]) -> None:
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description="Train backend stock prediction models.")
    parser.add_argument("--range", default="max", help="Yahoo range, for example 1y, 5y, max.")
    parser.add_argument("--backend", default="auto", choices=["auto", "xgboost", "lightgbm", "baseline"])
    parser.add_argument("--slippage-bps", type=float, default=5.0)
    parser.add_argument("--transaction-bps", type=float, default=3.0)
    args = parser.parse_args(argv)

    ensure_dirs()
    imports = {}
    imports["fii_dii"], fii_rows = load_fii_dii()
    imports["options"], option_rows = load_options()
    imports["news"], news_rows = load_news_sentiment()
    price_imports = load_price_imports()

    all_rows = []
    latest_rows = []
    source_status = []
    for stock in STOCKS:
        try:
            history = price_imports.get(stock["ticker"]) or fetch_yahoo_history(stock["ticker"], args.range)
            source_status.append({"symbol": stock["ticker"], "source": history[-1].get("source", "Yahoo Finance"), "rows": len(history), "error": ""})
        except Exception as error:
            source_status.append({"symbol": stock["ticker"], "source": "unavailable", "rows": 0, "error": str(error)})
            continue
        feature_rows, latest = build_rows_for_symbol(stock, history, imports)
        all_rows.extend(feature_rows)
        if latest:
            latest_rows.append(latest)

    if len(all_rows) < 300:
        raise RuntimeError(f"Not enough historical rows to train. Built {len(all_rows)} rows.")

    all_rows = sorted(all_rows, key=lambda row: (row["date"], row["symbol"]))
    backend = "baseline" if args.backend == "baseline" else args.backend
    selected_backend, backtest = walk_forward(all_rows, backend)
    validation, enriched_backtest = summarize_predictions(backtest, args.slippage_bps, args.transaction_bps)
    latest_backend, latest_predictions = train_latest(all_rows, latest_rows, selected_backend if selected_backend != "insufficient_history" else backend)
    selected_backend = latest_backend if selected_backend == "python_online_baseline" else selected_backend

    feature_fields = [
        "date",
        "symbol",
        "short",
        "sector",
        "open",
        "high",
        "low",
        "close",
        "adj_close",
        "volume",
        *FEATURE_COLUMNS,
        "has_fii_dii",
        "has_options",
        "has_news",
        "next_day_close",
        "next_day_high",
        "next_day_low",
        "next_day_return",
        "next_day_direction",
    ]
    write_csv(ML_DIR / "features.csv", all_rows, feature_fields)
    backtest_fields = [
        "date",
        "symbol",
        "short",
        "sector",
        "close",
        "probability_up",
        "predicted_return",
        "predicted_direction",
        "next_day_return",
        "next_day_direction",
        "return_error_pct",
        "hit",
    ]
    write_csv(ML_DIR / "backtest_predictions.csv", enriched_backtest, backtest_fields)

    dates = split_dates(all_rows)
    report = {
        "ok": True,
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
        "modelVersion": f"{selected_backend}-{int(time.time())}",
        "backend": selected_backend,
        "requestedBackend": args.backend,
        "range": args.range,
        "rows": len(all_rows),
        "symbols": len({row["symbol"] for row in all_rows}),
        "dateRange": {"start": dates[0], "end": dates[-1], "tradingDates": len(dates)},
        "featureColumns": FEATURE_COLUMNS,
        "imports": {
            "fiiDiiRows": fii_rows,
            "optionRows": option_rows,
            "newsSentimentRows": news_rows,
            "priceImportSymbols": len(price_imports),
        },
        "sourceStatus": source_status,
        "validation": validation,
        "latestPredictions": latest_predictions,
        "notes": [
            "Validation uses time-ordered walk-forward scoring, not random train/test split.",
            "Profitability includes slippage and transaction-cost assumptions.",
            "Historical FII/DII, options, and news files are optional but strongly improve model learning when populated.",
        ],
    }

    with (ML_DIR / "model_report.json").open("w", encoding="utf-8") as handle:
        json.dump(report, handle, indent=2)
    with (ML_DIR / "latest_predictions.json").open("w", encoding="utf-8") as handle:
        json.dump(latest_predictions, handle, indent=2)
    model_card = {
        "name": "NSE next-day direction and return model",
        "backend": selected_backend,
        "target": "N+1 close direction and next-day percent return",
        "validation": "Walk-forward expanding-window validation",
        "leakageControls": [
            "Features are computed at day N.",
            "Labels are day N+1 return and direction.",
            "Backtest predictions are scored only after training on earlier dates.",
        ],
        "limitations": [
            "Accuracy depends on quality and history of FII/DII, options, and news imports.",
            "Daily data cannot model intraday stop/target ordering perfectly.",
            "This is a research tool, not financial advice or an automated trading system.",
        ],
    }
    with (ML_DIR / "model_card.json").open("w", encoding="utf-8") as handle:
        json.dump(model_card, handle, indent=2)

    print(json.dumps({"ok": True, "backend": selected_backend, "rows": len(all_rows), "report": str(ML_DIR / "model_report.json")}))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main(sys.argv[1:]))
    except Exception as exc:
        print(json.dumps({"ok": False, "error": str(exc)}), file=sys.stderr)
        raise

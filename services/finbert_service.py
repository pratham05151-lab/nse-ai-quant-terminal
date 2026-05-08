from functools import lru_cache
from typing import Optional

from fastapi import FastAPI
from pydantic import BaseModel
from transformers import pipeline


MODEL_NAME = "ProsusAI/finbert"
app = FastAPI(title="Local FinBERT Sentiment Service")


class PredictRequest(BaseModel):
    text: str


class PredictResponse(BaseModel):
    score: float
    label: str
    confidence: float
    model: str
    error: Optional[str] = None


@lru_cache(maxsize=1)
def get_pipeline():
    return pipeline("sentiment-analysis", model=MODEL_NAME, tokenizer=MODEL_NAME)


def normalize_label(label: str) -> str:
    label = label.lower()
    if "positive" in label:
        return "positive"
    if "negative" in label:
        return "negative"
    return "neutral"


@app.get("/health")
def health():
    return {"ok": True, "model": MODEL_NAME}


@app.post("/predict", response_model=PredictResponse)
def predict(request: PredictRequest):
    text = request.text.strip()
    if not text:
        return PredictResponse(score=0.0, label="neutral", confidence=0.0, model=MODEL_NAME)

    result = get_pipeline()(text[:1800], truncation=True)[0]
    label = normalize_label(result.get("label", "neutral"))
    confidence = float(result.get("score", 0.0))
    signed_score = confidence if label == "positive" else -confidence if label == "negative" else 0.0

    return PredictResponse(
        score=signed_score,
        label=label,
        confidence=confidence,
        model=MODEL_NAME,
    )

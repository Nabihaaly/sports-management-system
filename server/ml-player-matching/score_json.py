import json
import os
import sys
from typing import Any, Dict, List

import joblib
import numpy as np
import pandas as pd


def _clamp_01(val: float) -> float:
    return max(0.0, min(1.0, float(val)))


def _heuristic_score(cand: Dict[str, Any]) -> float:
    overlap = float(cand.get("time_overlap_mins") or 0.0)
    start_diff = float(cand.get("start_diff_mins") or 999.0)
    skill_diff = abs(float(cand.get("skill_diff") or 0.0))
    same_area = 1.0 if float(cand.get("same_area") or 0.0) > 0 else 0.0
    distance_km = float(cand.get("distance_km") or 0.0)
    budget_diff = abs(float(cand.get("budget_diff_pkr") or 0.0))
    ratio = float(cand.get("min_budget_vs_share_ratio") or 1.0)
    are_friends = 1.0 if float(cand.get("are_friends") or 0.0) > 0 else 0.0

    time_score = _clamp_01(min(overlap / 60.0, 1.0) * 0.75 + max(0.0, 1.0 - start_diff / 180.0) * 0.25)
    skill_score = _clamp_01(1.0 - skill_diff / 3.0)
    area_score = _clamp_01(0.85 * same_area + 0.15 * max(0.0, 1.0 - distance_km / 20.0))
    budget_score = _clamp_01(0.6 * max(0.0, 1.0 - budget_diff / 2000.0) + 0.4 * min(ratio, 1.0))
    friend_bonus = 0.08 * are_friends

    score = (
        0.35 * time_score
        + 0.25 * skill_score
        + 0.20 * area_score
        + 0.20 * budget_score
        + friend_bonus
    )
    return _clamp_01(score)


def _predict_with_model(model: Any, candidates: List[Dict[str, Any]]) -> List[float]:
    df = pd.DataFrame(candidates)
    if df.empty:
        return []

    expected_cols = getattr(model, "feature_names_in_", None)
    if expected_cols is not None:
        for col in expected_cols:
            if col not in df.columns:
                df[col] = 0
        X = df[list(expected_cols)].fillna(0)
    else:
        numeric_df = df.drop(columns=["user_id", "sport", "area_a", "area_b", "skill_level_a", "skill_level_b"], errors="ignore")
        for col in numeric_df.columns:
            numeric_df[col] = pd.to_numeric(numeric_df[col], errors="coerce").fillna(0)
        X = numeric_df

    if hasattr(model, "predict_proba"):
        probs = model.predict_proba(X)
        if probs.ndim == 2 and probs.shape[1] >= 2:
            return [_clamp_01(float(p)) for p in probs[:, 1]]
        return [_clamp_01(float(p)) for p in probs[:, 0]]

    if hasattr(model, "decision_function"):
        raw = np.asarray(model.decision_function(X), dtype=float)
        probs = 1.0 / (1.0 + np.exp(-raw))
        return [_clamp_01(float(p)) for p in probs]

    preds = np.asarray(model.predict(X), dtype=float)
    return [_clamp_01(float(p)) for p in preds]


def main() -> None:
    raw_input = sys.stdin.read().strip()
    if not raw_input:
        print(json.dumps({"results": []}))
        return

    payload = json.loads(raw_input)
    if isinstance(payload, list):
        candidates = payload
        model_path = os.path.join(os.path.dirname(__file__), "artifacts", "matcher_model.joblib")
        top_k = 10
    else:
        candidates = payload.get("candidates") or []
        model_path = payload.get("model_path") or os.path.join(
            os.path.dirname(__file__), "artifacts", "matcher_model.joblib"
        )
        top_k = int(payload.get("top_k") or 10)

    if not candidates:
        print(json.dumps({"results": []}))
        return

    scores: List[float] = []
    used_model = False

    if model_path and os.path.exists(model_path):
        try:
            model = joblib.load(model_path)
            scores = _predict_with_model(model, candidates)
            used_model = len(scores) == len(candidates)
        except Exception as exc:
            sys.stderr.write(f"Warning: falling back to heuristic scoring ({exc})\n")
            used_model = False

    if not used_model:
        scores = [_heuristic_score(c) for c in candidates]

    scored_rows = []
    for cand, score in zip(candidates, scores):
        prob = _clamp_01(score)
        scored_rows.append(
            {
                "user_id": str(cand.get("user_id", "")),
                "ml_score": round(prob, 4),
                "ml_probability": round(prob, 4),
            }
        )

    scored_rows.sort(key=lambda r: r["ml_score"], reverse=True)
    scored_rows = scored_rows[: max(1, top_k)]

    for idx, row in enumerate(scored_rows, start=1):
        row["rank"] = idx

    print(json.dumps({"results": scored_rows}))


if __name__ == "__main__":
    main()
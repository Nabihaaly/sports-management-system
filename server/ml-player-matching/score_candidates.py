import sys
from pathlib import Path
import joblib
import numpy as np
import pandas as pd

BASE_DIR = Path(__file__).resolve().parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from areas_data import haversine_km, normalize_area, normalize_sport

NUMERIC_DEFAULTS = {
    "same_area": 0,
    "distance_km": 8.0,
    "skill_num_a": 2,
    "skill_num_b": 2,
    "skill_diff": 0,
    "skill_avg": 2.0,
    "avail_a_hour": 18,
    "avail_b_hour": 18,
    "is_peak_evening": 1,
    "time_overlap_mins": 0,
    "start_diff_mins": 0,
    "budget_a_pkr": 1500,
    "budget_b_pkr": 1500,
    "per_player_share_pkr": 1500,
    "budget_diff_pkr": 0,
    "min_budget_vs_share_ratio": 1.0,
    "are_friends": 0,
}

CATEGORICAL_DEFAULTS = {
    "sport": "Football",
    "area_a": "North Nazimabad",
    "area_b": "North Nazimabad",
    "skill_level_a": "INTERMEDIATE",
    "skill_level_b": "INTERMEDIATE",
}


def rank_top_10_matches(
    candidates_df: pd.DataFrame,
    model_path: str,
    min_prob: float = 0.45,
    fallback_min_prob: float = 0.25,
    top_k: int = 10,
) -> pd.DataFrame:
    if candidates_df is None or candidates_df.empty:
        return pd.DataFrame(columns=["user_id", "match_probability"])

    df = candidates_df.copy()
    for col, val in NUMERIC_DEFAULTS.items():
        if col not in df.columns:
            df[col] = val
        df[col] = pd.to_numeric(df[col], errors="coerce").fillna(val)

    for col, val in CATEGORICAL_DEFAULTS.items():
        if col not in df.columns:
            df[col] = val
        df[col] = df[col].fillna(val).astype(str)

    df["sport"] = df["sport"].map(normalize_sport)
    df["area_a"] = df["area_a"].map(normalize_area)
    df["area_b"] = df["area_b"].map(normalize_area)
    df["same_area"] = (df["area_a"] == df["area_b"]).astype(int)
    df["distance_km"] = [
        haversine_km(a, b) for a, b in zip(df["area_a"], df["area_b"])
    ]

    bundle_path = Path(model_path)
    if bundle_path.exists():
        bundle = joblib.load(bundle_path)
        pipeline = bundle["pipeline"] if isinstance(bundle, dict) else bundle
        features = (
            bundle.get("features")
            if isinstance(bundle, dict) and bundle.get("features")
            else list(NUMERIC_DEFAULTS.keys()) + list(CATEGORICAL_DEFAULTS.keys())
        )
        probs = pipeline.predict_proba(df[features])[:, 1]
    else:
        overlap_norm = np.clip(df["time_overlap_mins"] / 120.0, 0, 1)
        skill_norm = np.clip(1.0 - df["skill_diff"] / 3.0, 0, 1)
        area_norm = np.clip(1.0 - df["distance_km"] / 25.0, 0, 1)
        budget_norm = np.clip(df["min_budget_vs_share_ratio"], 0, 1.2) / 1.2
        probs = (
            0.35 * overlap_norm
            + 0.25 * skill_norm
            + 0.20 * area_norm
            + 0.15 * budget_norm
            + 0.05 * df["are_friends"]
        )

    df["match_probability"] = np.clip(probs, 0.0, 1.0)

    filtered = df[df["match_probability"] >= min_prob]
    if filtered.empty:
        filtered = df[df["match_probability"] >= fallback_min_prob]
    if filtered.empty:
        filtered = df

    ranked = filtered.sort_values(
        by=["match_probability", "time_overlap_mins", "are_friends"],
        ascending=[False, False, False],
    ).head(min(max(int(top_k), 1), 10))

    return ranked[["user_id", "match_probability"]].reset_index(drop=True)
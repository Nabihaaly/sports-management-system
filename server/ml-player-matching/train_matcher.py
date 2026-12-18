import argparse
import json
import sys
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.metrics import accuracy_score, f1_score, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

BASE_DIR = Path(__file__).resolve().parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from areas_data import (
    KARACHI_AREAS,
    SPORT_DEFAULT_SHARE_PKR,
    SPORTS,
    haversine_km,
    normalize_area,
    normalize_sport,
)

NUMERIC_FEATURES = [
    "same_area",
    "distance_km",
    "skill_num_a",
    "skill_num_b",
    "skill_diff",
    "skill_avg",
    "avail_a_hour",
    "avail_b_hour",
    "is_peak_evening",
    "time_overlap_mins",
    "start_diff_mins",
    "budget_a_pkr",
    "budget_b_pkr",
    "per_player_share_pkr",
    "budget_diff_pkr",
    "min_budget_vs_share_ratio",
    "are_friends",
]

CATEGORICAL_FEATURES = [
    "sport",
    "area_a",
    "area_b",
    "skill_level_a",
    "skill_level_b",
]

ALL_FEATURES = NUMERIC_FEATURES + CATEGORICAL_FEATURES


def build_synthetic_dataset(n_rows: int = 8000, seed: int = 42) -> pd.DataFrame:
    rng = np.random.default_rng(seed)

    areas = list(KARACHI_AREAS.keys())
    skills = ["BEGINNER", "INTERMEDIATE", "ADVANCED", "PRO"]
    skill_map = {s: i + 1 for i, s in enumerate(skills)}

    sport_col = rng.choice(SPORTS, size=n_rows)
    area_a = rng.choice(areas, size=n_rows)
    area_b = rng.choice(areas, size=n_rows)
    same_area = (area_a == area_b).astype(int)
    distance_km = np.array(
        [haversine_km(a, b) for a, b in zip(area_a, area_b)],
        dtype=float,
    )

    skill_a = rng.choice(skills, size=n_rows)
    skill_b = rng.choice(skills, size=n_rows)
    skill_num_a = np.array([skill_map[s] for s in skill_a])
    skill_num_b = np.array([skill_map[s] for s in skill_b])
    skill_diff = np.abs(skill_num_a - skill_num_b)
    skill_avg = ((skill_num_a + skill_num_b) / 2.0).round(2)

    avail_a_hour = rng.integers(6, 23, size=n_rows)
    avail_b_hour = rng.integers(6, 23, size=n_rows)
    is_peak_evening = (
        ((avail_a_hour >= 18) & (avail_a_hour <= 22))
        | ((avail_b_hour >= 18) & (avail_b_hour <= 22))
    ).astype(int)

    time_overlap_mins = rng.choice(
        [0, 30, 60, 90, 120],
        size=n_rows,
        p=[0.2, 0.2, 0.3, 0.15, 0.15],
    )
    start_diff_mins = np.abs(avail_a_hour - avail_b_hour) * 60

    share_pkr = np.array(
        [SPORT_DEFAULT_SHARE_PKR[s] for s in sport_col],
        dtype=int,
    )
    budget_a = (share_pkr * rng.uniform(0.6, 1.8, size=n_rows)).round(-1).astype(int)
    budget_b = (share_pkr * rng.uniform(0.6, 1.8, size=n_rows)).round(-1).astype(int)
    budget_diff_pkr = np.abs(budget_a - budget_b)
    min_budget_ratio = (
        np.minimum(budget_a, budget_b) / np.maximum(share_pkr, 1)
    ).round(3)
    are_friends = rng.choice([0, 1], size=n_rows, p=[0.85, 0.15])

    logits = (
        -1.5
        + 1.35 * (time_overlap_mins >= 60).astype(float)
        + 0.65 * (time_overlap_mins >= 120).astype(float)
        - 0.75 * skill_diff
        + 0.75 * same_area
        - 0.06 * distance_km
        + 0.9 * (min_budget_ratio >= 0.9).astype(float)
        + 1.15 * are_friends
    )
    probs = 1.0 / (1.0 + np.exp(-logits))
    label = (rng.random(size=n_rows) < probs).astype(int)

    return pd.DataFrame(
        {
            "sport": sport_col,
            "area_a": area_a,
            "area_b": area_b,
            "skill_level_a": skill_a,
            "skill_level_b": skill_b,
            "same_area": same_area,
            "distance_km": distance_km,
            "skill_num_a": skill_num_a,
            "skill_num_b": skill_num_b,
            "skill_diff": skill_diff,
            "skill_avg": skill_avg,
            "avail_a_hour": avail_a_hour,
            "avail_b_hour": avail_b_hour,
            "is_peak_evening": is_peak_evening,
            "time_overlap_mins": time_overlap_mins,
            "start_diff_mins": start_diff_mins,
            "budget_a_pkr": budget_a,
            "budget_b_pkr": budget_b,
            "per_player_share_pkr": share_pkr,
            "budget_diff_pkr": budget_diff_pkr,
            "min_budget_vs_share_ratio": min_budget_ratio,
            "are_friends": are_friends,
            "label": label,
        }
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", type=str, default="")
    parser.add_argument(
        "--out",
        type=str,
        default=str(BASE_DIR / "artifacts" / "matcher_model.joblib"),
    )
    args = parser.parse_args()

    if args.data and Path(args.data).exists():
        df = pd.read_csv(args.data)
        df["sport"] = df["sport"].map(normalize_sport)
        df["area_a"] = df["area_a"].map(normalize_area)
        df["area_b"] = df["area_b"].map(normalize_area)
    else:
        df = build_synthetic_dataset()

    for col in ALL_FEATURES:
        if col not in df.columns:
            raise ValueError(f"Missing required feature column: {col}")

    X = df[ALL_FEATURES]
    y = df["label"].astype(int)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    preprocessor = ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), NUMERIC_FEATURES),
            (
                "cat",
                OneHotEncoder(handle_unknown="ignore", sparse_output=False),
                CATEGORICAL_FEATURES,
            ),
        ]
    )

    model = HistGradientBoostingClassifier(
        max_depth=6,
        learning_rate=0.06,
        max_iter=250,
        random_state=42,
    )

    pipeline = Pipeline(steps=[("prep", preprocessor), ("clf", model)])
    pipeline.fit(X_train, y_train)

    test_probs = pipeline.predict_proba(X_test)[:, 1]
    test_preds = (test_probs >= 0.5).astype(int)

    metrics = {
        "accuracy": round(float(accuracy_score(y_test, test_preds)), 4),
        "f1": round(float(f1_score(y_test, test_preds)), 4),
        "roc_auc": round(float(roc_auc_score(y_test, test_probs)), 4),
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
    }

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(
        {
            "pipeline": pipeline,
            "features": ALL_FEATURES,
            "metrics": metrics,
        },
        out_path,
    )
    print(json.dumps({"saved_to": str(out_path), "metrics": metrics}, indent=2))


if __name__ == "__main__":
    main()
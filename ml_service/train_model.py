"""Train and evaluate Random Forest (primary) & XGBoost/GBM (comparison) for BansosSmart AI."""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.metrics import (
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import train_test_split

MODEL_VERSION = "v1.0.2"
ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"
MODEL_PATH = ARTIFACTS_DIR / "model_v1_0_2.joblib"
METRICS_PATH = ARTIFACTS_DIR / "metrics_v1_0_2.json"

EMPLOYMENT_MAP = {
    "Tidak Bekerja": 0,
    "Buruh Harian / Tidak Tetap": 1,
    "Petani / Nelayan Kecil": 2,
    "Pedagang Kecil / UMKM": 3,
    "Karyawan Swasta": 4,
    "PNS / TNI / Polri / Pensiunan": 5,
}

HOUSE_CONDITION_MAP = {
    "Tidak Layak Huni": 0,
    "Kurang Layak": 1,
    "Cukup Layak": 2,
    "Layak Huni": 3,
}

HOUSE_OWNERSHIP_MAP = {
    "Menumpang / Bebas Sewa": 0,
    "Kontrak / Sewa": 1,
    "Milik Sendiri": 2,
}

INCOME_SOURCE_MAP = {
    "Tidak Ada Penghasilan Tetap": 0,
    "Bantuan Keluarga / Sosial": 1,
    "Upah Harian": 2,
    "Usaha Mikro": 3,
    "Gaji Bulanan Tetap": 4,
}

FEATURE_COLUMNS = [
    "monthly_income",
    "family_size",
    "dependents",
    "employment_code",
    "house_condition_code",
    "house_ownership_code",
    "income_source_code",
    "income_per_capita",
]

CLASS_NAMES = ["Rendah", "Sedang", "Tinggi"]


def generate_synthetic_dataset(n_samples: int = 1500, seed: int = 42) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    employment_keys = list(EMPLOYMENT_MAP.keys())
    house_cond_keys = list(HOUSE_CONDITION_MAP.keys())
    house_own_keys = list(HOUSE_OWNERSHIP_MAP.keys())

    rows: list[dict[str, Any]] = []
    for _ in range(n_samples):
        emp = rng.choice(employment_keys, p=[0.18, 0.28, 0.18, 0.16, 0.14, 0.06])
        emp_code = EMPLOYMENT_MAP[emp]

        if emp_code == 0:
            income = float(rng.integers(0, 650_000))
        elif emp_code == 1:
            income = float(rng.integers(450_000, 1_550_000))
        elif emp_code == 2:
            income = float(rng.integers(600_000, 2_100_000))
        elif emp_code == 3:
            income = float(rng.integers(900_000, 3_000_000))
        elif emp_code == 4:
            income = float(rng.integers(1_800_000, 4_800_000))
        else:
            income = float(rng.integers(3_000_000, 7_500_000))

        family_size = int(rng.integers(1, 9))
        dependents = int(rng.integers(0, max(1, family_size)))

        house_cond = rng.choice(
            house_cond_keys,
            p=[0.22, 0.30, 0.28, 0.20] if income < 1_500_000 else [0.05, 0.15, 0.35, 0.45],
        )
        house_own = rng.choice(
            house_own_keys,
            p=[0.30, 0.40, 0.30] if income < 1_500_000 else [0.10, 0.25, 0.65],
        )
        income_src = (
            "Tidak Ada Penghasilan Tetap"
            if emp_code == 0
            else (
                "Upah Harian"
                if emp_code in (1, 2)
                else ("Usaha Mikro" if emp_code == 3 else "Gaji Bulanan Tetap")
            )
        )
        if emp_code == 0 and rng.random() < 0.4:
            income_src = "Bantuan Keluarga / Sosial"

        income_per_capita = income / max(1, family_size)

        vulnerability = 0.0
        if income_per_capita < 350_000:
            vulnerability += 3.2
        elif income_per_capita < 650_000:
            vulnerability += 2.0
        elif income_per_capita < 1_100_000:
            vulnerability += 0.9

        vulnerability += max(0, (3 - emp_code)) * 0.65
        vulnerability += max(0, (2 - HOUSE_CONDITION_MAP[house_cond])) * 1.15
        vulnerability += max(0, (2 - HOUSE_OWNERSHIP_MAP[house_own])) * 0.55
        vulnerability += min(dependents, 5) * 0.38
        vulnerability += float(rng.normal(0, 0.45))

        if vulnerability >= 5.2:
            label = 2
        elif vulnerability >= 2.8:
            label = 1
        else:
            label = 0

        rows.append(
            {
                "monthly_income": income,
                "family_size": family_size,
                "dependents": dependents,
                "employment_code": emp_code,
                "house_condition_code": HOUSE_CONDITION_MAP[house_cond],
                "house_ownership_code": HOUSE_OWNERSHIP_MAP[house_own],
                "income_source_code": INCOME_SOURCE_MAP[income_src],
                "income_per_capita": round(income_per_capita, 2),
                "label": label,
            }
        )

    return pd.DataFrame(rows)


def train_and_save() -> dict[str, Any]:
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    df = generate_synthetic_dataset(n_samples=1500, seed=42)

    X = df[FEATURE_COLUMNS]
    y = df["label"]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    rf = RandomForestClassifier(
        n_estimators=180,
        max_depth=10,
        min_samples_split=5,
        min_samples_leaf=2,
        random_state=42,
        n_jobs=1,
    )
    rf.fit(X_train, y_train)
    rf_pred = rf.predict(X_test)

    rf_metrics = {
        "algorithm": "RandomForestClassifier",
        "precision": round(float(precision_score(y_test, rf_pred, average="weighted")), 4),
        "recall": round(float(recall_score(y_test, rf_pred, average="weighted")), 4),
        "f1_score": round(float(f1_score(y_test, rf_pred, average="weighted")), 4),
        "confusion_matrix": confusion_matrix(y_test, rf_pred).tolist(),
        "classification_report": classification_report(
            y_test, rf_pred, target_names=CLASS_NAMES, output_dict=True
        ),
    }

    try:
        from xgboost import XGBClassifier  # type: ignore

        comp_model = XGBClassifier(
            n_estimators=150,
            max_depth=5,
            learning_rate=0.08,
            random_state=42,
            eval_metric="mlogloss",
        )
        comp_name = "XGBClassifier"
    except Exception:
        comp_model = GradientBoostingClassifier(
            n_estimators=150, max_depth=4, learning_rate=0.08, random_state=42
        )
        comp_name = "GradientBoostingClassifier (XGBoost fallback)"

    comp_model.fit(X_train, y_train)
    comp_pred = comp_model.predict(X_test)

    comp_metrics = {
        "algorithm": comp_name,
        "precision": round(float(precision_score(y_test, comp_pred, average="weighted")), 4),
        "recall": round(float(recall_score(y_test, comp_pred, average="weighted")), 4),
        "f1_score": round(float(f1_score(y_test, comp_pred, average="weighted")), 4),
        "confusion_matrix": confusion_matrix(y_test, comp_pred).tolist(),
    }

    artifact_payload = {
        "model": rf,
        "feature_columns": FEATURE_COLUMNS,
        "class_names": CLASS_NAMES,
        "model_version": MODEL_VERSION,
        "dataset_note": "Model prototipe dilatih menggunakan data sintetis (simulasi). Hanya sebagai pendukung prioritas verifikasi.",
        "primary_metrics": rf_metrics,
        "comparison_metrics": comp_metrics,
    }

    joblib.dump(artifact_payload, MODEL_PATH)

    summary = {
        "model_version": MODEL_VERSION,
        "dataset_samples": len(df),
        "train_samples": len(X_train),
        "test_samples": len(X_test),
        "dataset_note": artifact_payload["dataset_note"],
        "primary_model": rf_metrics,
        "comparison_model": comp_metrics,
    }
    METRICS_PATH.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    return summary


if __name__ == "__main__":
    result = train_and_save()
    print(f"Model {result['model_version']} saved to {MODEL_PATH}")

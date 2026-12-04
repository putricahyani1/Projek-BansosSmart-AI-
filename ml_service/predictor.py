"""Prediction and SHAP Explainable AI engine for BansosSmart AI."""
from __future__ import annotations

from functools import lru_cache
from typing import Any

import joblib
import numpy as np
import pandas as pd
import shap

from ml_service.train_model import (
    EMPLOYMENT_MAP,
    FEATURE_COLUMNS,
    HOUSE_CONDITION_MAP,
    HOUSE_OWNERSHIP_MAP,
    INCOME_SOURCE_MAP,
    MODEL_PATH,
    MODEL_VERSION,
    train_and_save,
)

FEATURE_LABELS_ID = {
    "monthly_income": "Penghasilan Bulanan",
    "family_size": "Jumlah Anggota Keluarga",
    "dependents": "Jumlah Tanggungan",
    "employment_code": "Status Pekerjaan",
    "house_condition_code": "Kondisi Tempat Tinggal",
    "house_ownership_code": "Status Kepemilikan Rumah",
    "income_source_code": "Sumber Penghasilan",
    "income_per_capita": "Pendapatan per Kapita",
}


@lru_cache(maxsize=1)
def _load_bundle() -> tuple[dict[str, Any], shap.TreeExplainer]:
    if not MODEL_PATH.exists():
        train_and_save()
    bundle = joblib.load(MODEL_PATH)
    explainer = shap.TreeExplainer(bundle["model"])
    return bundle, explainer


def get_model_metadata() -> dict[str, Any]:
    bundle, _ = _load_bundle()
    return {
        "model_version": bundle.get("model_version", MODEL_VERSION),
        "dataset_note": bundle.get("dataset_note", ""),
        "primary_metrics": bundle.get("primary_metrics", {}),
        "comparison_metrics": bundle.get("comparison_metrics", {}),
        "feature_columns": bundle.get("feature_columns", FEATURE_COLUMNS),
    }


def _encode_beneficiary(data: dict[str, Any]) -> tuple[pd.DataFrame, dict[str, str]]:
    income = float(data["monthly_income"])
    family_size = max(1, int(data["family_size"]))
    dependents = max(0, int(data["dependents"]))
    emp = str(data["employment_status"])
    house_cond = str(data["house_condition"])
    house_own = str(data["house_ownership"])
    income_src = str(data.get("income_source") or "Tidak Ada Penghasilan Tetap")

    emp_code = EMPLOYMENT_MAP.get(emp, 1)
    cond_code = HOUSE_CONDITION_MAP.get(house_cond, 1)
    own_code = HOUSE_OWNERSHIP_MAP.get(house_own, 1)
    src_code = INCOME_SOURCE_MAP.get(income_src, 1)
    per_capita = round(income / family_size, 2)

    df = pd.DataFrame(
        [
            {
                "monthly_income": income,
                "family_size": family_size,
                "dependents": dependents,
                "employment_code": emp_code,
                "house_condition_code": cond_code,
                "house_ownership_code": own_code,
                "income_source_code": src_code,
                "income_per_capita": per_capita,
            }
        ],
        columns=FEATURE_COLUMNS,
    )

    display_values = {
        "monthly_income": f"Rp {int(income):,}".replace(",", "."),
        "family_size": f"{family_size} orang",
        "dependents": f"{dependents} orang",
        "employment_code": emp,
        "house_condition_code": house_cond,
        "house_ownership_code": house_own,
        "income_source_code": income_src,
        "income_per_capita": f"Rp {int(per_capita):,}/orang".replace(",", "."),
    }
    return df, display_values


def _extract_high_priority_shap(shap_values: Any, n_features: int) -> np.ndarray:
    if isinstance(shap_values, list):
        arr = np.asarray(shap_values[2][0], dtype=float)
        return arr[:n_features]
    arr = np.asarray(shap_values, dtype=float)
    if arr.ndim == 3:
        return arr[0, :, 2]
    if arr.ndim == 2:
        return arr[0, :n_features]
    return arr[:n_features]


def _build_explanation_text(feature: str, display_val: str, contribution: float) -> str:
    label = FEATURE_LABELS_ID.get(feature, feature)
    if contribution >= 0.02:
        direction = "meningkatkan skor prioritas verifikasi"
    elif contribution <= -0.02:
        direction = "menurunkan skor prioritas verifikasi"
    else:
        direction = "memberikan pengaruh netral terhadap prioritas"
    return f"{label} ({display_val}) {direction} dengan kontribusi SHAP {contribution:+.3f}."


def predict_priority(beneficiary_data: dict[str, Any]) -> dict[str, Any]:
    bundle, explainer = _load_bundle()
    model = bundle["model"]

    X_row, display_values = _encode_beneficiary(beneficiary_data)
    probs = model.predict_proba(X_row)[0]

    raw_score = (probs[0] * 18.0) + (probs[1] * 54.0) + (probs[2] * 92.0)
    priority_score = round(float(np.clip(raw_score, 0.0, 100.0)), 2)

    if priority_score >= 70.0:
        priority_category = "Tinggi"
    elif priority_score >= 40.0:
        priority_category = "Sedang"
    else:
        priority_category = "Rendah"

    shap_vals_raw = explainer.shap_values(X_row)
    shap_high = _extract_high_priority_shap(shap_vals_raw, len(FEATURE_COLUMNS))

    explanations: list[dict[str, Any]] = []
    for idx, col in enumerate(FEATURE_COLUMNS):
        contrib = round(float(shap_high[idx]), 4)
        explanations.append(
            {
                "feature_name": FEATURE_LABELS_ID.get(col, col),
                "feature_key": col,
                "feature_value": display_values[col],
                "contribution_value": contrib,
                "explanation_text": _build_explanation_text(
                    col, display_values[col], contrib
                ),
            }
        )

    explanations.sort(key=lambda item: abs(item["contribution_value"]), reverse=True)

    return {
        "model_version": bundle.get("model_version", MODEL_VERSION),
        "priority_score": priority_score,
        "priority_category": priority_category,
        "probabilities": {
            "Rendah": round(float(probs[0]), 4),
            "Sedang": round(float(probs[1]), 4),
            "Tinggi": round(float(probs[2]), 4),
        },
        "explanations": explanations,
        "disclaimer": (
            "Rekomendasi prioritas dihasilkan oleh model prototipe data sintetis "
            "sebagai alat bantu urutan verifikasi, bukan keputusan final penerima bantuan."
        ),
    }

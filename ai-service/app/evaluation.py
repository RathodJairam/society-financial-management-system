"""Expanding-window (rolling-origin) time-based evaluation for expense forecasters.

Strictly forbids random train/test splitting and handles zero actuals safely in MAPE.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd

from app.models import Forecaster, get_candidate_models
from app.preprocessing import PreparedSeries


def compute_mae(actuals: list[float], preds: list[float]) -> float | None:
    if not actuals:
        return None
    return round(float(np.mean(np.abs(np.array(actuals) - np.array(preds)))), 2)


def compute_rmse(actuals: list[float], preds: list[float]) -> float | None:
    if not actuals:
        return None
    return round(float(np.sqrt(np.mean((np.array(actuals) - np.array(preds)) ** 2))), 2)


def compute_mape(actuals: list[float], preds: list[float]) -> tuple[float | None, str | None]:
    """Computes MAPE excluding zero actual values; never divides by zero."""
    if not actuals:
        return None, "No test observations available."
    a_arr = np.array(actuals, dtype=float)
    p_arr = np.array(preds, dtype=float)
    nonzero_mask = a_arr != 0.0
    zero_count = int((~nonzero_mask).sum())
    if not nonzero_mask.any():
        return None, "MAPE undefined because all actual test values are zero."
    mape_val = float(np.mean(np.abs((a_arr[nonzero_mask] - p_arr[nonzero_mask]) / a_arr[nonzero_mask])) * 100.0)
    note = f"Excluded {zero_count} zero actual value(s) from MAPE." if zero_count > 0 else None
    return round(mape_val, 2), note


def compute_smape(actuals: list[float], preds: list[float]) -> float | None:
    """Computes symmetric MAPE safely without zero-division."""
    if not actuals:
        return None
    a_arr = np.array(actuals, dtype=float)
    p_arr = np.array(preds, dtype=float)
    denom = np.abs(a_arr) + np.abs(p_arr)
    nonzero = denom != 0.0
    if not nonzero.any():
        return 0.0
    val = float(np.mean(2.0 * np.abs(p_arr[nonzero] - a_arr[nonzero]) / denom[nonzero]) * 100.0)
    return round(val, 2)


def compute_wape(actuals: list[float], preds: list[float]) -> float | None:
    """Computes Weighted Absolute Percentage Error safely."""
    if not actuals:
        return None
    a_arr = np.array(actuals, dtype=float)
    p_arr = np.array(preds, dtype=float)
    total_actual = float(np.sum(np.abs(a_arr)))
    if total_actual == 0.0:
        return None
    return round(float(np.sum(np.abs(a_arr - p_arr)) / total_actual * 100.0), 2)


@dataclass
class EvaluationOutput:
    series_label: str
    category_id: int | None
    recorded_months: int
    continuous_months: int
    missing_months_count: int
    initial_train_size: int
    total_test_observations: int
    windows_evaluated: int
    selected_model: Forecaster | None
    selected_model_name: str
    selection_reason: str
    residual_std: float | None
    metrics: list[dict]
    warnings: list[str]


def evaluate_series(
    prepared: PreparedSeries,
    *,
    min_train_months: int = 6,
) -> EvaluationOutput:
    """Runs expanding-window 1-step-ahead validation on a prepared monthly series."""
    warnings: list[str] = []
    timeline = prepared.timeline.reset_index(drop=True)

    if prepared.recorded_months < 6:
        return EvaluationOutput(
            series_label=prepared.label,
            category_id=prepared.category_id,
            recorded_months=prepared.recorded_months,
            continuous_months=prepared.continuous_months_trailing,
            missing_months_count=len(prepared.missing_months),
            initial_train_size=0,
            total_test_observations=0,
            windows_evaluated=0,
            selected_model=None,
            selected_model_name="NONE",
            selection_reason=(
                f"Insufficient data ({prepared.recorded_months} recorded month(s)); "
                "at least 6 continuous observations are required for time-based evaluation."
            ),
            residual_std=None,
            metrics=[],
            warnings=[
                f"Series '{prepared.label}' has only {prepared.recorded_months} recorded month(s)."
            ],
        )

    if prepared.missing_months:
        warnings.append(
            f"{len(prepared.missing_months)} missing month(s) detected; missing rows are excluded from fitting and testing."
        )
    if prepared.spike_periods:
        warnings.append(
            f"Potential one-time expense spike(s) detected at: {', '.join(prepared.spike_periods)} (kept in data, not removed)."
        )

    candidates = get_candidate_models(prepared.continuous_months_trailing)
    observed_positions = timeline.index[~timeline["is_missing"]].tolist()

    effective_min_train = max(3, min(min_train_months, len(observed_positions) - 1))
    if effective_min_train < 3 or len(observed_positions) <= effective_min_train:
        return EvaluationOutput(
            series_label=prepared.label,
            category_id=prepared.category_id,
            recorded_months=prepared.recorded_months,
            continuous_months=prepared.continuous_months_trailing,
            missing_months_count=len(prepared.missing_months),
            initial_train_size=len(observed_positions),
            total_test_observations=0,
            windows_evaluated=0,
            selected_model=candidates[0],
            selected_model_name=candidates[0].name,
            selection_reason="Too few observations for out-of-sample split; defaulting to historical average baseline.",
            residual_std=None,
            metrics=[],
            warnings=warnings,
        )

    test_positions = observed_positions[effective_min_train:]
    model_results: dict[str, dict] = {
        m.name: {"model": m, "actuals": [], "preds": []} for m in candidates
    }

    for pos in test_positions:
        train_df = timeline.iloc[:pos]
        target_row = timeline.iloc[pos]
        future_period = [(int(target_row["expense_year"]), int(target_row["expense_month"]))]
        actual = float(target_row["amount_paid"])

        for model in candidates:
            pred = model.fit_predict(train_df, future_period)[0]
            model_results[model.name]["actuals"].append(actual)
            model_results[model.name]["preds"].append(pred)

    metrics_list: list[dict] = []
    best_name: str | None = None
    best_mae = float("inf")

    first_train_row = timeline.iloc[observed_positions[0]]
    last_train_row = timeline.iloc[observed_positions[effective_min_train - 1]]
    first_test_row = timeline.iloc[test_positions[0]]
    last_test_row = timeline.iloc[test_positions[-1]]
    training_period = (
        f"{int(first_train_row['expense_year'])}-{int(first_train_row['expense_month']):02d} to "
        f"{int(last_train_row['expense_year'])}-{int(last_train_row['expense_month']):02d}"
    )
    evaluation_period = (
        f"{int(first_test_row['expense_year'])}-{int(first_test_row['expense_month']):02d} to "
        f"{int(last_test_row['expense_year'])}-{int(last_test_row['expense_month']):02d}"
    )

    for model in candidates:
        entry = model_results[model.name]
        mae = compute_mae(entry["actuals"], entry["preds"])
        rmse = compute_rmse(entry["actuals"], entry["preds"])
        mape, mape_note = compute_mape(entry["actuals"], entry["preds"])
        smape = compute_smape(entry["actuals"], entry["preds"])
        wape = compute_wape(entry["actuals"], entry["preds"])
        metrics_list.append(
            {
                "model_name": model.name,
                "mae": mae,
                "rmse": rmse,
                "mape": mape,
                "smape": smape,
                "wape": wape,
                "mape_note": mape_note,
                "windows_evaluated": len(entry["actuals"]),
                "training_period": training_period,
                "evaluation_period": evaluation_period,
                "is_baseline": model.is_baseline,
                "is_selected": False,
            }
        )
        if mae is not None and mae < best_mae:
            best_mae = mae
            best_name = model.name

    selected_model = None
    residual_std: float | None = None
    for item in metrics_list:
        if item["model_name"] == best_name:
            item["is_selected"] = True
            selected_model = model_results[best_name]["model"]
            acts = np.array(model_results[best_name]["actuals"], dtype=float)
            prds = np.array(model_results[best_name]["preds"], dtype=float)
            if len(acts) >= 3:
                residual_std = round(float(np.std(acts - prds, ddof=1)), 2)

    selection_reason = (
        f"Selected '{best_name}' because it achieved the lowest expanding-window MAE (₹{best_mae:,.2f}) "
        f"across {len(test_positions)} time-ordered validation window(s)."
    )

    return EvaluationOutput(
        series_label=prepared.label,
        category_id=prepared.category_id,
        recorded_months=prepared.recorded_months,
        continuous_months=prepared.continuous_months_trailing,
        missing_months_count=len(prepared.missing_months),
        initial_train_size=effective_min_train,
        total_test_observations=len(test_positions),
        windows_evaluated=len(test_positions),
        selected_model=selected_model,
        selected_model_name=best_name or "NONE",
        selection_reason=selection_reason,
        residual_std=residual_std,
        metrics=metrics_list,
        warnings=warnings,
    )

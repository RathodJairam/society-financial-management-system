"""Orchestrates total and category-wise expense forecasting."""

from __future__ import annotations

import numpy as np

from app.evaluation import evaluate_series
from app.models import MODEL_VERSION
from app.preprocessing import (
    add_months,
    build_monthly_series,
    financial_year,
    format_period,
    records_to_dataframe,
)


def _confidence_for_series(continuous_months: int, recorded_months: int) -> tuple[str, str]:
    if recorded_months == 0:
        return "INSUFFICIENT", "NO_DATA"
    if recorded_months < 6:
        return "INSUFFICIENT", "INSUFFICIENT_HISTORY"
    if continuous_months < 6:
        return "INSUFFICIENT", "TOO_MANY_GAPS"
    if continuous_months < 12:
        return "LOW", "BASELINE_OR_MOVING_AVERAGE"
    if continuous_months < 24:
        return "LOW", "LINEAR_EVALUATED"
    return "MEDIUM", "SEASONAL_EVALUATED"


def _expected_change_percent(horizon_total: float | None, historical_avg: float | None, horizon: int) -> float | None:
    if horizon_total is None or historical_avg is None or historical_avg <= 0:
        return None
    baseline_total = historical_avg * horizon
    return round(((horizon_total - baseline_total) / baseline_total) * 100.0, 2)


def _forecast_single_series(prepared, horizon_months: int) -> dict:
    obs = prepared.timeline.loc[~prepared.timeline["is_missing"], "amount_paid"].to_numpy(dtype=float) if not prepared.timeline.empty else np.array([])
    hist_avg = round(float(np.mean(obs)), 2) if len(obs) > 0 else None
    confidence, sufficiency = _confidence_for_series(prepared.continuous_months_trailing, prepared.recorded_months)

    warnings: list[str] = []
    if prepared.missing_months:
        warnings.append(f"{len(prepared.missing_months)} missing month(s) detected and not treated as zero.")
    if prepared.spike_periods:
        warnings.append(f"One-time spike(s) observed at: {', '.join(prepared.spike_periods)}.")

    if confidence == "INSUFFICIENT" or prepared.latest_year is None or prepared.latest_month is None:
        warnings.append(
            f"Series '{prepared.label}' has {prepared.recorded_months} recorded month(s) "
            f"({prepared.continuous_months_trailing} trailing continuous); insufficient for a reliable forecast."
        )
        return {
            "category_id": prepared.category_id,
            "category_name": prepared.label,
            "model_name": "NONE",
            "model_version": MODEL_VERSION,
            "observations_used": prepared.recorded_months,
            "continuous_months": prepared.continuous_months_trailing,
            "missing_months_count": len(prepared.missing_months),
            "confidence_level": "INSUFFICIENT",
            "sufficiency_status": sufficiency,
            "historical_average": hist_avg,
            "horizon_total": None,
            "expected_change_percent": None,
            "interval_note": "No prediction interval computed because data is insufficient.",
            "warnings": warnings,
            "monthly_forecasts": [],
        }

    eval_out = evaluate_series(prepared)
    model = eval_out.selected_model
    future_periods = [
        add_months(prepared.latest_year, prepared.latest_month, i + 1)
        for i in range(horizon_months)
    ]
    preds = model.fit_predict(prepared.timeline.reset_index(drop=True), future_periods) if model else []

    if eval_out.residual_std is not None:
        margin = round(1.96 * eval_out.residual_std, 2)
        interval_note = "Approximate ±1.96× residual std interval from expanding-window backtest."
    else:
        margin = None
        interval_note = "Prediction interval unavailable (fewer than 3 out-of-sample test windows)."

    monthly_points = []
    for (ty, tm), pred in zip(future_periods, preds):
        lower = max(0.0, round(pred - margin, 2)) if margin is not None else None
        upper = round(pred + margin, 2) if margin is not None else None
        monthly_points.append(
            {
                "target_year": ty,
                "target_month": tm,
                "period": format_period(ty, tm),
                "financial_year": financial_year(ty, tm),
                "predicted_amount": pred,
                "confidence_lower": lower,
                "confidence_upper": upper,
            }
        )

    horizon_total = round(sum(preds), 2) if preds else None
    return {
        "category_id": prepared.category_id,
        "category_name": prepared.label,
        "model_name": eval_out.selected_model_name,
        "model_version": MODEL_VERSION,
        "observations_used": prepared.recorded_months,
        "continuous_months": prepared.continuous_months_trailing,
        "missing_months_count": len(prepared.missing_months),
        "confidence_level": confidence,
        "sufficiency_status": sufficiency,
        "historical_average": hist_avg,
        "horizon_total": horizon_total,
        "expected_change_percent": _expected_change_percent(horizon_total, hist_avg, horizon_months),
        "interval_note": interval_note,
        "warnings": warnings,
        "monthly_forecasts": monthly_points,
    }


def predict_expenses(records: list[dict], horizon_months: int, data_source: str = "ACTUAL") -> dict:
    """Generates total and category-wise expense predictions with explicit safety warnings."""
    limitations = [
        "Statistical forecasts cannot anticipate unplanned emergency repairs or policy changes.",
        "Confidence is capped at MEDIUM even with 24+ months of history to avoid overclaiming certainty.",
    ]
    if data_source == "DEMO_TEST":
        limitations.insert(
            0,
            "DEMO_TEST data was used. These metrics and forecasts do NOT represent real society prediction accuracy.",
        )

    df = records_to_dataframe(records)
    if df.empty:
        return {
            "success": True,
            "data_source": data_source,
            "model_version": MODEL_VERSION,
            "horizon_months": horizon_months,
            "total_model_name": "NONE",
            "total_confidence_level": "INSUFFICIENT",
            "total_observations_used": 0,
            "total_historical_average": None,
            "total_horizon_forecast": None,
            "total_expected_change_percent": None,
            "reconciled_with_categories": False,
            "interval_note": "No historical records provided.",
            "monthly_totals": [],
            "categories": [],
            "warnings": ["No historical expense records supplied; unable to generate forecast."],
            "limitations": limitations,
        }

    total_series = build_monthly_series(df, category_id=None, label="TOTAL")
    total_result = _forecast_single_series(total_series, horizon_months)

    unique_cats = (
        df[["category_id", "category_name"]]
        .drop_duplicates()
        .sort_values("category_id")
        .to_dict(orient="records")
    )

    category_results = []
    for cat in unique_cats:
        c_series = build_monthly_series(df, category_id=int(cat["category_id"]), label=cat["category_name"])
        category_results.append(_forecast_single_series(c_series, horizon_months))

    # Reconcile total forecast with sum of category forecasts when all categories produced forecasts
    all_cats_forecasted = bool(category_results) and all(c["horizon_total"] is not None for c in category_results)
    global_warnings = list(total_result["warnings"])

    if all_cats_forecasted and total_result["monthly_forecasts"]:
        reconciled_monthly = []
        all_cats_have_bounds = all(
            c["monthly_forecasts"][0]["confidence_lower"] is not None
            for c in category_results
            if c["monthly_forecasts"]
        )
        for idx, base_pt in enumerate(total_result["monthly_forecasts"]):
            cat_sum = round(sum(c["monthly_forecasts"][idx]["predicted_amount"] for c in category_results), 2)
            if all_cats_have_bounds:
                half_widths = [
                    c["monthly_forecasts"][idx]["confidence_upper"] - c["monthly_forecasts"][idx]["predicted_amount"]
                    for c in category_results
                ]
                combined_margin = round(float(np.sqrt(np.sum(np.square(half_widths)))), 2)
                lower = max(0.0, round(cat_sum - combined_margin, 2))
                upper = round(cat_sum + combined_margin, 2)
            else:
                lower = None
                upper = None
            reconciled_monthly.append(
                {
                    **base_pt,
                    "predicted_amount": cat_sum,
                    "confidence_lower": lower,
                    "confidence_upper": upper,
                }
            )
        total_horizon = round(sum(pt["predicted_amount"] for pt in reconciled_monthly), 2)
        total_result["monthly_forecasts"] = reconciled_monthly
        total_result["horizon_total"] = total_horizon
        total_result["expected_change_percent"] = _expected_change_percent(
            total_horizon, total_result["historical_average"], horizon_months
        )
        total_result["interval_note"] = (
            "Combined category residual interval (RSS of category ±1.96× residual std) centered on reconciled sum."
            if all_cats_have_bounds
            else "Prediction interval unavailable for reconciled sum because one or more categories lacked residual std."
        )
        reconciled = True
    else:
        reconciled = False
        if total_result["horizon_total"] is not None and not all_cats_forecasted:
            global_warnings.append(
                "One or more categories had insufficient history; total forecast uses aggregate series and is not reconciled to category sum."
            )

    return {
        "success": True,
        "data_source": data_source,
        "model_version": MODEL_VERSION,
        "horizon_months": horizon_months,
        "total_model_name": total_result["model_name"],
        "total_confidence_level": total_result["confidence_level"],
        "total_observations_used": total_result["observations_used"],
        "total_historical_average": total_result["historical_average"],
        "total_horizon_forecast": total_result["horizon_total"],
        "total_expected_change_percent": total_result["expected_change_percent"],
        "reconciled_with_categories": reconciled,
        "interval_note": total_result["interval_note"],
        "monthly_totals": total_result["monthly_forecasts"],
        "categories": category_results,
        "warnings": global_warnings,
        "limitations": limitations,
    }

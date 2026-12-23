"""Explainable statistical maintenance collection forecasting.

Uses anonymized, society-wide monthly aggregates only (never resident-level PII).
"""

from __future__ import annotations

MIN_COMPLETE_PERIODS_EXPLORATORY = 3
MIN_COMPLETE_PERIODS_MEDIUM = 6


def analyze_maintenance_collections(
    periods: list[dict],
    *,
    target_financial_year: str | None = None,
    missing_periods_count: int = 0,
    expected_monthly_due: float | None = None,
    data_source: str = "ACTUAL",
) -> dict:
    limitations = [
        "Forecasts use anonymized society-wide billing aggregates and never rank or expose individual families.",
        "Missing billing periods are never treated as zero collection.",
        "Outstanding dues are never assumed to be 100% collectible.",
    ]
    if data_source == "DEMO_TEST":
        limitations.insert(0, "DEMO_TEST data was supplied; results do not reflect real society collections.")

    if not periods:
        return {
            "success": True,
            "data_source": data_source,
            "target_financial_year": target_financial_year,
            "forecast_status": "INSUFFICIENT_DATA",
            "confidence_level": "INSUFFICIENT",
            "complete_periods_count": 0,
            "total_periods_count": 0,
            "missing_periods_count": missing_periods_count,
            "total_dues": 0.0,
            "total_collected": 0.0,
            "total_outstanding": 0.0,
            "collection_ratio": None,
            "collection_rate_percent": None,
            "late_payment_ratio": None,
            "late_payment_rate_percent": None,
            "estimated_next_month_collection": None,
            "estimated_outstanding_recovery": None,
            "assumptions": [],
            "explanation": "No maintenance billing periods were found; collection forecasting is unavailable.",
            "evidence": {"complete_periods_count": 0, "missing_periods_count": missing_periods_count},
            "warnings": ["No maintenance dues records available."],
            "limitations": limitations,
        }

    total_dues = round(sum(float(p["total_due"]) for p in periods), 2)
    total_collected = round(sum(float(p["total_collected"]) for p in periods), 2)
    total_outstanding = round(sum(float(p["total_outstanding"]) for p in periods), 2)
    total_payments = sum(int(p.get("payment_count", 0)) for p in periods)
    total_late = sum(int(p.get("late_payment_count", 0)) for p in periods)

    complete_periods = [p for p in periods if bool(p.get("is_complete_period", True))]
    complete_count = len(complete_periods)

    collection_ratio = round(total_collected / total_dues, 4) if total_dues > 0 else None
    collection_rate_pct = round(collection_ratio * 100.0, 2) if collection_ratio is not None else None
    late_ratio = round(total_late / total_payments, 4) if total_payments > 0 else None
    late_rate_pct = round(late_ratio * 100.0, 2) if late_ratio is not None else None

    warnings: list[str] = []
    if missing_periods_count > 0:
        warnings.append(
            f"{missing_periods_count} billing month(s) have no generated dues and are excluded rather than treated as zero collection."
        )

    if complete_count < MIN_COMPLETE_PERIODS_EXPLORATORY:
        warnings.append(
            f"Only {complete_count} complete billing period(s) available; at least {MIN_COMPLETE_PERIODS_EXPLORATORY} complete periods are required for a collection forecast."
        )
        return {
            "success": True,
            "data_source": data_source,
            "target_financial_year": target_financial_year,
            "forecast_status": "INSUFFICIENT_DATA",
            "confidence_level": "INSUFFICIENT",
            "complete_periods_count": complete_count,
            "total_periods_count": len(periods),
            "missing_periods_count": missing_periods_count,
            "total_dues": total_dues,
            "total_collected": total_collected,
            "total_outstanding": total_outstanding,
            "collection_ratio": collection_ratio,
            "collection_rate_percent": collection_rate_pct,
            "late_payment_ratio": late_ratio,
            "late_payment_rate_percent": late_rate_pct,
            "estimated_next_month_collection": None,
            "estimated_outstanding_recovery": None,
            "assumptions": [],
            "explanation": (
                f"Currently only {complete_count} complete billing period(s) exist (minimum {MIN_COMPLETE_PERIODS_EXPLORATORY} required). "
                "Actual dues, collections, and outstanding balances are shown without fabricating a future collection forecast."
            ),
            "evidence": {
                "complete_periods_count": complete_count,
                "total_periods_count": len(periods),
                "missing_periods_count": missing_periods_count,
                "total_dues": total_dues,
                "total_collected": total_collected,
                "total_outstanding": total_outstanding,
                "collection_rate_percent": collection_rate_pct,
            },
            "warnings": warnings,
            "limitations": limitations,
        }

    # Sufficient complete periods (>= 3)
    comp_dues = sum(float(p["total_due"]) for p in complete_periods)
    comp_collected = sum(float(p["total_collected"]) for p in complete_periods)
    comp_ratio = round(comp_collected / comp_dues, 4) if comp_dues > 0 else 0.0
    comp_rate_pct = round(comp_ratio * 100.0, 2)

    avg_monthly_due = round(comp_dues / complete_count, 2)
    base_next_due = float(expected_monthly_due) if expected_monthly_due is not None else avg_monthly_due
    est_next_month = round(base_next_due * comp_ratio, 2)
    est_recovery = round(total_outstanding * comp_ratio, 2)

    if complete_count < MIN_COMPLETE_PERIODS_MEDIUM:
        forecast_status = "EXPLORATORY"
        confidence_level = "LOW"
    else:
        forecast_status = "READY"
        confidence_level = "MEDIUM"

    assumptions = [
        f"Uses weighted historical collection ratio ({comp_rate_pct}%) across {complete_count} complete billing period(s).",
        f"Next-month estimate multiplies expected monthly billing (₹{base_next_due:,.2f}) by {comp_rate_pct}%.",
        f"Outstanding recovery applies {comp_rate_pct}% rather than assuming 100% recovery.",
    ]

    explanation = (
        f"Across {complete_count} complete billing period(s), the society collected {comp_rate_pct}% of billed dues. "
        f"Applying this ratio yields an estimated next-month collection of ₹{est_next_month:,.2f} "
        f"and an estimated outstanding recovery of ₹{est_recovery:,.2f}."
    )

    return {
        "success": True,
        "data_source": data_source,
        "target_financial_year": target_financial_year,
        "forecast_status": forecast_status,
        "confidence_level": confidence_level,
        "complete_periods_count": complete_count,
        "total_periods_count": len(periods),
        "missing_periods_count": missing_periods_count,
        "total_dues": total_dues,
        "total_collected": total_collected,
        "total_outstanding": total_outstanding,
        "collection_ratio": comp_ratio,
        "collection_rate_percent": comp_rate_pct,
        "late_payment_ratio": late_ratio,
        "late_payment_rate_percent": late_rate_pct,
        "estimated_next_month_collection": est_next_month,
        "estimated_outstanding_recovery": est_recovery,
        "assumptions": assumptions,
        "explanation": explanation,
        "evidence": {
            "complete_periods_count": complete_count,
            "avg_monthly_due": avg_monthly_due,
            "expected_monthly_due_used": round(base_next_due, 2),
            "collection_ratio": comp_ratio,
            "total_payments": total_payments,
            "total_late_payments": total_late,
        },
        "warnings": warnings,
        "limitations": limitations,
    }

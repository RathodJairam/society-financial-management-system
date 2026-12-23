"""Statistical expense anomaly detection using Modified Z-Score (MAD) with zero-MAD fallback.

Decision-support only: never labels an expense as fraud and never removes records.
"""

from __future__ import annotations

from collections import defaultdict

import numpy as np

MIN_OBS_EXPLORATORY = 4
MIN_OBS_SUFFICIENT = 6
Z_SCORE_THRESHOLD = 3.5
ZERO_MAD_MULTIPLIER = 2.5


def _sufficiency_for_count(n: int) -> tuple[str, str]:
    if n < MIN_OBS_EXPLORATORY:
        return "INSUFFICIENT_DATA", "INSUFFICIENT"
    if n < MIN_OBS_SUFFICIENT:
        return "EXPLORATORY", "LOW"
    return "SUFFICIENT", "MEDIUM"


def _severity_from_z(abs_z: float) -> str:
    if abs_z >= 5.0:
        return "HIGH"
    if abs_z >= 4.0:
        return "MEDIUM"
    return "LOW"


def _severity_from_ratio(ratio: float) -> str:
    if ratio >= 4.0:
        return "HIGH"
    if ratio >= 3.0:
        return "MEDIUM"
    return "LOW"


def _analyze_group(
    group_rows: list[dict],
    *,
    category_id: int,
    category_name: str,
    comparison_group: str,
    target_financial_year: str | None,
) -> tuple[dict, list[dict]]:
    n = len(group_rows)
    sufficiency, confidence = _sufficiency_for_count(n)

    if n < MIN_OBS_EXPLORATORY:
        return (
            {
                "category_id": category_id,
                "category_name": category_name,
                "comparison_group": comparison_group,
                "observations_count": n,
                "sufficiency_status": "INSUFFICIENT_DATA",
                "confidence_level": "INSUFFICIENT",
                "median_amount": round(float(np.median([r["amount_paid"] for r in group_rows])), 2) if n > 0 else None,
                "mad_amount": None,
                "anomalies_detected": 0,
                "note": f"Only {n} observation(s) in '{comparison_group}'; at least {MIN_OBS_EXPLORATORY} are required before anomaly detection.",
            },
            [],
        )

    amounts = np.array([float(r["amount_paid"]) for r in group_rows], dtype=float)
    median = float(np.median(amounts))
    mad = float(np.median(np.abs(amounts - median)))

    flagged: list[dict] = []
    for row in group_rows:
        if target_financial_year and row["financial_year"] != target_financial_year:
            continue

        amt = float(row["amount_paid"])
        ratio = round(amt / median, 2) if median > 0 else None

        if mad > 0:
            mod_z = round(float(0.6745 * (amt - median) / mad), 3)
            if abs(mod_z) > Z_SCORE_THRESHOLD:
                severity = _severity_from_z(abs(mod_z))
                method = "MODIFIED_Z_SCORE_MAD"
                direction = "higher" if amt > median else "lower"
                flagged.append(
                    {
                        "expense_id": int(row["expense_id"]),
                        "category_id": category_id,
                        "category_name": category_name,
                        "payment_date": str(row["payment_date"]),
                        "financial_year": str(row["financial_year"]),
                        "is_recurring": bool(row["is_recurring"]),
                        "expense_amount": round(amt, 2),
                        "median_amount": round(median, 2),
                        "mad_amount": round(mad, 2),
                        "modified_z_score": mod_z,
                        "detection_method": method,
                        "severity": severity,
                        "confidence_level": confidence,
                        "explanation": (
                            f"This expense (₹{amt:,.2f}) is substantially {direction} than the historical median "
                            f"(₹{median:,.2f}) for '{comparison_group}' (Modified Z-score {mod_z}, threshold ±{Z_SCORE_THRESHOLD}). "
                            "It has been flagged for manual review."
                        ),
                        "recommended_action": "Review the supporting invoice, approval remarks, and vendor contract terms manually.",
                        "evidence": {
                            "comparison_group": comparison_group,
                            "sample_size": n,
                            "median_amount": round(median, 2),
                            "mad_amount": round(mad, 2),
                            "modified_z_score": mod_z,
                            "threshold_z": Z_SCORE_THRESHOLD,
                            "ratio_to_median": ratio,
                            "is_recurring": bool(row["is_recurring"]),
                        },
                    }
                )
        else:
            # MAD is zero: use multiplier fallback safely (no division by zero)
            if median > 0 and amt > ZERO_MAD_MULTIPLIER * median:
                severity = _severity_from_ratio(amt / median)
                method = "ZERO_MAD_MULTIPLIER_FALLBACK"
                flagged.append(
                    {
                        "expense_id": int(row["expense_id"]),
                        "category_id": category_id,
                        "category_name": category_name,
                        "payment_date": str(row["payment_date"]),
                        "financial_year": str(row["financial_year"]),
                        "is_recurring": bool(row["is_recurring"]),
                        "expense_amount": round(amt, 2),
                        "median_amount": round(median, 2),
                        "mad_amount": 0.0,
                        "modified_z_score": None,
                        "detection_method": method,
                        "severity": severity,
                        "confidence_level": confidence,
                        "explanation": (
                            f"Historical MAD is ₹0.00 because most baseline expenses cluster at ₹{median:,.2f}. "
                            f"This expense (₹{amt:,.2f}) exceeds {ZERO_MAD_MULTIPLIER}× the median ({ratio}×) "
                            "and has been flagged for manual review."
                        ),
                        "recommended_action": "Verify whether this represents a one-time repair, rate revision, or billing error.",
                        "evidence": {
                            "comparison_group": comparison_group,
                            "sample_size": n,
                            "median_amount": round(median, 2),
                            "mad_amount": 0.0,
                            "modified_z_score": None,
                            "fallback_multiplier": ZERO_MAD_MULTIPLIER,
                            "ratio_to_median": ratio,
                            "is_recurring": bool(row["is_recurring"]),
                        },
                    }
                )

    summary = {
        "category_id": category_id,
        "category_name": category_name,
        "comparison_group": comparison_group,
        "observations_count": n,
        "sufficiency_status": sufficiency,
        "confidence_level": confidence,
        "median_amount": round(median, 2),
        "mad_amount": round(mad, 2),
        "anomalies_detected": len(flagged),
        "note": (
            f"Evaluated {n} observation(s) in '{comparison_group}' "
            f"({'exploratory LOW confidence' if confidence == 'LOW' else 'MEDIUM confidence'})."
        ),
    }
    return summary, flagged


def analyze_expense_anomalies(
    expenses: list[dict],
    target_financial_year: str | None = None,
    data_source: str = "ACTUAL",
) -> dict:
    """Runs category-aware statistical anomaly detection over actual society expenses."""
    limitations = [
        "Anomaly flags indicate statistical deviation only and never establish fraud or misconduct.",
        "Unusual transactions remain in historical records and are never removed automatically.",
    ]
    if data_source == "DEMO_TEST":
        limitations.insert(
            0,
            "DEMO_TEST data was supplied; results do not reflect actual society transactions.",
        )

    if not expenses:
        return {
            "success": True,
            "data_source": data_source,
            "target_financial_year": target_financial_year,
            "total_historical_analyzed": 0,
            "total_in_target_fy": 0,
            "anomalies_count": 0,
            "overall_sufficiency": "INSUFFICIENT_DATA",
            "anomalies": [],
            "category_summaries": [],
            "warnings": ["No recorded expenses were provided for anomaly analysis."],
            "limitations": limitations,
        }

    by_category: dict[int, list[dict]] = defaultdict(list)
    for item in expenses:
        by_category[int(item["category_id"])].append(item)

    category_summaries: list[dict] = []
    all_anomalies: list[dict] = []
    mixed_recurring_note = False

    for cid in sorted(by_category.keys()):
        cat_rows = by_category[cid]
        cat_name = str(cat_rows[0]["category_name"])

        rec_rows = [r for r in cat_rows if bool(r["is_recurring"])]
        non_rec_rows = [r for r in cat_rows if not bool(r["is_recurring"])]

        # Separate recurring vs non-recurring only when both subgroups have >= 4 observations
        if len(rec_rows) >= MIN_OBS_EXPLORATORY and len(non_rec_rows) >= MIN_OBS_EXPLORATORY:
            s_rec, f_rec = _analyze_group(
                rec_rows,
                category_id=cid,
                category_name=cat_name,
                comparison_group=f"{cat_name} (Recurring)",
                target_financial_year=target_financial_year,
            )
            s_non, f_non = _analyze_group(
                non_rec_rows,
                category_id=cid,
                category_name=cat_name,
                comparison_group=f"{cat_name} (Non-Recurring)",
                target_financial_year=target_financial_year,
            )
            category_summaries.extend([s_rec, s_non])
            all_anomalies.extend(f_rec)
            all_anomalies.extend(f_non)
        else:
            if rec_rows and non_rec_rows:
                mixed_recurring_note = True
            summary, flagged = _analyze_group(
                cat_rows,
                category_id=cid,
                category_name=cat_name,
                comparison_group=cat_name,
                target_financial_year=target_financial_year,
            )
            category_summaries.append(summary)
            all_anomalies.extend(flagged)

    if mixed_recurring_note:
        limitations.append(
            "Recurring and non-recurring transactions within some categories could not be separated due to small subgroup sizes."
        )

    statuses = {s["sufficiency_status"] for s in category_summaries}
    if "SUFFICIENT" in statuses:
        overall_sufficiency = "SUFFICIENT"
    elif "EXPLORATORY" in statuses:
        overall_sufficiency = "EXPLORATORY"
    else:
        overall_sufficiency = "INSUFFICIENT_DATA"

    warnings: list[str] = []
    insufficient_cats = [s["category_name"] for s in category_summaries if s["sufficiency_status"] == "INSUFFICIENT_DATA"]
    if insufficient_cats:
        warnings.append(
            f"Insufficient historical observations (< {MIN_OBS_EXPLORATORY}) for: {', '.join(insufficient_cats)}."
        )

    total_in_target_fy = (
        sum(1 for e in expenses if e["financial_year"] == target_financial_year)
        if target_financial_year
        else len(expenses)
    )

    return {
        "success": True,
        "data_source": data_source,
        "target_financial_year": target_financial_year,
        "total_historical_analyzed": len(expenses),
        "total_in_target_fy": total_in_target_fy,
        "anomalies_count": len(all_anomalies),
        "overall_sufficiency": overall_sufficiency,
        "anomalies": all_anomalies,
        "category_summaries": category_summaries,
        "warnings": warnings,
        "limitations": limitations,
    }

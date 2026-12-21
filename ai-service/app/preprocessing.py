"""Reusable preprocessing utilities for monthly society expense forecasting.

Preserves strict separation between missing months (NaN) and genuine zero expenses.
Flags unusually large spikes without silently removing them.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pandas as pd

REQUIRED_COLUMNS = {
    "expense_year",
    "expense_month",
    "category_id",
    "category_name",
    "amount_paid",
}

DEMO_CSV_PATH = Path(__file__).resolve().parent.parent / "data" / "demo_expenses.csv"


def financial_year(year: int, month: int) -> str:
    return f"{year}-{year + 1}" if month >= 4 else f"{year - 1}-{year}"


def add_months(year: int, month: int, offset: int) -> tuple[int, int]:
    total = (year * 12 + (month - 1)) + offset
    return total // 12, (total % 12) + 1


def format_period(year: int, month: int) -> str:
    return f"{year}-{month:02d}"


def load_demo_csv(path: Path | str = DEMO_CSV_PATH) -> pd.DataFrame:
    """Loads the isolated DEMO_TEST CSV without modifying the file."""
    csv_path = Path(path)
    if not csv_path.exists():
        raise FileNotFoundError(f"Demo CSV not found at {csv_path}")
    df = pd.read_csv(csv_path)
    return validate_and_normalize_dataframe(df)


def records_to_dataframe(records: list[dict]) -> pd.DataFrame:
    """Converts API request record dicts into a validated, normalized DataFrame."""
    if not records:
        return pd.DataFrame(
            columns=[
                "expense_year",
                "expense_month",
                "category_id",
                "category_name",
                "amount_paid",
                "transaction_count",
                "period",
                "month_start",
            ]
        )
    df = pd.DataFrame(records)
    return validate_and_normalize_dataframe(df)


def validate_and_normalize_dataframe(df: pd.DataFrame) -> pd.DataFrame:
    """Validates columns/types, aggregates duplicate category-month rows, and sorts chronologically."""
    missing_cols = REQUIRED_COLUMNS - set(df.columns)
    if missing_cols:
        raise ValueError(f"Missing required column(s): {', '.join(sorted(missing_cols))}")

    work = df.copy()
    for col in ("expense_year", "expense_month", "category_id"):
        work[col] = pd.to_numeric(work[col], errors="coerce")
        if work[col].isna().any():
            raise ValueError(f"Column '{col}' contains non-numeric or missing values")
        work[col] = work[col].astype(int)

    work["amount_paid"] = pd.to_numeric(work["amount_paid"], errors="coerce")
    if work["amount_paid"].isna().any():
        raise ValueError("Column 'amount_paid' contains non-numeric or missing values")

    if (work["expense_month"] < 1).any() or (work["expense_month"] > 12).any():
        raise ValueError("expense_month must be between 1 and 12")
    if (work["category_id"] <= 0).any():
        raise ValueError("category_id must be a positive integer")
    if (work["amount_paid"] <= 0).any():
        raise ValueError("amount_paid must be greater than 0")

    work["category_name"] = work["category_name"].astype(str).str.strip()
    if (work["category_name"] == "").any():
        raise ValueError("category_name must be non-empty")

    if "transaction_count" not in work.columns:
        work["transaction_count"] = 1
    else:
        work["transaction_count"] = pd.to_numeric(work["transaction_count"], errors="coerce").fillna(1).astype(int)

    # Aggregate duplicate category-month entries cleanly
    grouped = (
        work.groupby(["expense_year", "expense_month", "category_id", "category_name"], as_index=False)
        .agg(
            amount_paid=("amount_paid", "sum"),
            transaction_count=("transaction_count", "sum"),
        )
        .sort_values(["expense_year", "expense_month", "category_id"])
        .reset_index(drop=True)
    )
    grouped["amount_paid"] = grouped["amount_paid"].round(2)
    grouped["period"] = [format_period(y, m) for y, m in zip(grouped["expense_year"], grouped["expense_month"])]
    grouped["month_start"] = pd.to_datetime(grouped["period"] + "-01")
    return grouped


@dataclass
class PreparedSeries:
    label: str
    category_id: int | None
    timeline: pd.DataFrame  # columns: expense_year, expense_month, period, amount_paid (NaN for missing), is_missing
    recorded_months: int
    continuous_months_trailing: int
    missing_months: list[str]
    spike_periods: list[str]
    latest_year: int | None
    latest_month: int | None


def build_monthly_series(
    df: pd.DataFrame,
    *,
    category_id: int | None = None,
    label: str = "TOTAL",
) -> PreparedSeries:
    """Builds a continuous chronological monthly timeline preserving missing months as NaN."""
    if df.empty:
        empty = pd.DataFrame(columns=["expense_year", "expense_month", "period", "amount_paid", "is_missing"])
        return PreparedSeries(
            label=label,
            category_id=category_id,
            timeline=empty,
            recorded_months=0,
            continuous_months_trailing=0,
            missing_months=[],
            spike_periods=[],
            latest_year=None,
            latest_month=None,
        )

    sub = df if category_id is None else df[df["category_id"] == category_id]
    if sub.empty:
        empty = pd.DataFrame(columns=["expense_year", "expense_month", "period", "amount_paid", "is_missing"])
        return PreparedSeries(
            label=label,
            category_id=category_id,
            timeline=empty,
            recorded_months=0,
            continuous_months_trailing=0,
            missing_months=[],
            spike_periods=[],
            latest_year=None,
            latest_month=None,
        )

    agg = (
        sub.groupby(["expense_year", "expense_month"], as_index=False)
        .agg(amount_paid=("amount_paid", "sum"))
        .sort_values(["expense_year", "expense_month"])
    )
    first_y, first_m = int(agg.iloc[0]["expense_year"]), int(agg.iloc[0]["expense_month"])
    last_y, last_m = int(agg.iloc[-1]["expense_year"]), int(agg.iloc[-1]["expense_month"])

    value_map = {
        (int(r["expense_year"]), int(r["expense_month"])): float(r["amount_paid"])
        for _, r in agg.iterrows()
    }

    rows = []
    missing_months: list[str] = []
    y, m = first_y, first_m
    while y < last_y or (y == last_y and m <= last_m):
        period = format_period(y, m)
        val = value_map.get((y, m), np.nan)
        is_missing = bool(np.isnan(val))
        if is_missing:
            missing_months.append(period)
        rows.append(
            {
                "expense_year": y,
                "expense_month": m,
                "period": period,
                "amount_paid": val,
                "is_missing": is_missing,
            }
        )
        y, m = add_months(y, m, 1)

    timeline = pd.DataFrame(rows)

    # Trailing continuous observed months (most recent unbroken block)
    continuous_trailing = 0
    for is_miss in reversed(timeline["is_missing"].tolist()):
        if is_miss:
            break
        continuous_trailing += 1

    # Flag unusually large one-time spikes (>= 2.5x median) without removing them
    observed = timeline.loc[~timeline["is_missing"], "amount_paid"].to_numpy(dtype=float)
    spike_periods: list[str] = []
    if len(observed) >= 4:
        median = float(np.median(observed))
        if median > 0:
            threshold = 2.5 * median
            spike_periods = timeline.loc[
                (~timeline["is_missing"]) & (timeline["amount_paid"] >= threshold), "period"
            ].tolist()

    return PreparedSeries(
        label=label,
        category_id=category_id,
        timeline=timeline,
        recorded_months=int((~timeline["is_missing"]).sum()),
        continuous_months_trailing=continuous_trailing,
        missing_months=missing_months,
        spike_periods=spike_periods,
        latest_year=last_y,
        latest_month=last_m,
    )

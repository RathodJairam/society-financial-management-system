"""
Development-only synthetic monthly expense dataset generator for ML pipeline testing.

IMPORTANT:
- This dataset is strictly DEMO/TEST data.
- Never insert this CSV into the production society MySQL database.
- Do not use this dataset to claim real-world prediction accuracy.
"""

from __future__ import annotations

import csv
import math
import random
from pathlib import Path

SEED = 42
NUM_MONTHS = 36  # April 2023 through March 2026 (3 full April-March FYs)
START_YEAR = 2023
START_MONTH = 4

OUTPUT_PATH = Path(__file__).resolve().parent / "demo_expenses.csv"

CATEGORIES = [
    {"category_id": 1, "category_name": "Electricity & Water", "base": 18500.0, "trend": 140.0, "noise": 1600.0},
    {"category_id": 2, "category_name": "Security Services", "base": 29000.0, "trend": 110.0, "noise": 600.0},
    {"category_id": 3, "category_name": "Lift & Generator Maintenance", "base": 5200.0, "trend": 40.0, "noise": 750.0},
    {"category_id": 4, "category_name": "Housekeeping & Sanitation", "base": 13500.0, "trend": 75.0, "noise": 850.0},
    {"category_id": 5, "category_name": "Repairs & Civil Work", "base": 6500.0, "trend": 50.0, "noise": 2200.0},
    {"category_id": 6, "category_name": "Society Events & Activities", "base": 3000.0, "trend": 20.0, "noise": 900.0},
]


def financial_year(year: int, month: int) -> str:
    return f"{year}-{year + 1}" if month >= 4 else f"{year - 1}-{year}"


def seasonal_multiplier(category_id: int, month: int) -> float:
    # Summer electricity spike (Apr-Jun) and mild winter dip
    if category_id == 1:
        if month in (4, 5, 6):
            return 1.28
        if month in (12, 1, 2):
            return 0.88
        return 1.0
    # Pre-monsoon & monsoon repairs (Jun-Sep)
    if category_id == 5:
        if month in (6, 7, 8, 9):
            return 1.45
        return 0.85
    # Festive season society events (Oct-Nov, Jan)
    if category_id == 6:
        if month in (10, 11):
            return 2.4
        if month == 1:
            return 1.5
        return 0.75
    return 1.0 + 0.03 * math.sin((2 * math.pi * month) / 12)


def generate_rows() -> list[dict]:
    rng = random.Random(SEED)
    rows: list[dict] = []

    year, month = START_YEAR, START_MONTH
    for idx in range(NUM_MONTHS):
        fy = financial_year(year, month)
        for cat in CATEGORIES:
            mult = seasonal_multiplier(cat["category_id"], month)
            amount = (cat["base"] + cat["trend"] * idx) * mult + rng.gauss(0, cat["noise"])
            is_one_time = 0
            note = "DEMO_TEST regular monthly expense"

            # Occasional deterministic one-time capital/repair expense
            if cat["category_id"] == 3 and idx in (11, 26):
                amount += 18000.0
                is_one_time = 1
                note = "DEMO_TEST one-time lift/generator overhaul"
            elif cat["category_id"] == 5 and idx in (5, 19, 31):
                amount += 24000.0
                is_one_time = 1
                note = "DEMO_TEST one-time waterproofing/civil repair"

            amount = round(max(500.0, amount), 2)
            rows.append(
                {
                    "dataset_label": "DEMO_TEST",
                    "expense_year": year,
                    "expense_month": month,
                    "period": f"{year}-{month:02d}",
                    "financial_year": fy,
                    "category_id": cat["category_id"],
                    "category_name": cat["category_name"],
                    "transaction_count": 1 if cat["category_id"] != 5 else (2 if is_one_time else 1),
                    "amount_paid": f"{amount:.2f}",
                    "is_one_time_spike": is_one_time,
                    "notes": note,
                }
            )

        month += 1
        if month > 12:
            month = 1
            year += 1

    return rows


def main() -> None:
    rows = generate_rows()
    fieldnames = [
        "dataset_label",
        "expense_year",
        "expense_month",
        "period",
        "financial_year",
        "category_id",
        "category_name",
        "transaction_count",
        "amount_paid",
        "is_one_time_spike",
        "notes",
    ]
    with OUTPUT_PATH.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    print(f"Generated {len(rows)} DEMO_TEST rows ({NUM_MONTHS} months x {len(CATEGORIES)} categories) -> {OUTPUT_PATH}")


if __name__ == "__main__":
    main()

"""Unit tests for Phase 6.4 Maintenance Collection Forecasting."""

from __future__ import annotations

import unittest

from pydantic import ValidationError

from app.maintenance_forecast import analyze_maintenance_collections
from app.main import analyze_maintenance_forecast
from app.schemas import MaintenanceForecastRequest


def _mk_period(year: int, month: int, due: float, collected: float, payments: int = 4, late: int = 1, complete: bool = True) -> dict:
    return {
        "billing_year": year,
        "billing_month": month,
        "financial_year": f"{year}-{year + 1}" if month >= 4 else f"{year - 1}-{year}",
        "total_due": due,
        "total_collected": collected,
        "total_outstanding": round(max(0.0, due - collected), 2),
        "payment_count": payments,
        "late_payment_count": late,
        "is_complete_period": complete,
    }


class TestPhase64MaintenanceForecast(unittest.TestCase):
    def test_01_empty_periods(self) -> None:
        res = analyze_maintenance_collections([])
        self.assertEqual(res["forecast_status"], "INSUFFICIENT_DATA")
        self.assertIsNone(res["estimated_next_month_collection"])

    def test_02_fewer_than_three_complete_periods_insufficient(self) -> None:
        res = analyze_maintenance_collections([_mk_period(2026, 4, 11000, 7300, payments=3, late=2)], missing_periods_count=8)
        self.assertEqual(res["forecast_status"], "INSUFFICIENT_DATA")
        self.assertEqual(res["confidence_level"], "INSUFFICIENT")
        self.assertIsNone(res["estimated_next_month_collection"])
        self.assertEqual(res["collection_rate_percent"], 66.36)
        self.assertEqual(res["late_payment_rate_percent"], 66.67)

    def test_03_three_to_five_complete_periods_exploratory_low(self) -> None:
        periods = [_mk_period(2026, m, 10000, 8000, payments=4, late=1) for m in (4, 5, 6)]
        res = analyze_maintenance_collections(periods)
        self.assertEqual(res["forecast_status"], "EXPLORATORY")
        self.assertEqual(res["confidence_level"], "LOW")
        self.assertEqual(res["collection_ratio"], 0.8)
        self.assertEqual(res["estimated_next_month_collection"], 8000.0)
        # Outstanding is 6000 -> 80% recovery = 4800 (does not assume 100% recovery)
        self.assertEqual(res["estimated_outstanding_recovery"], 4800.0)

    def test_04_six_or_more_complete_periods_ready_medium(self) -> None:
        periods = [_mk_period(2026, m, 10000, 9000, payments=4, late=0) for m in range(4, 10)]
        res = analyze_maintenance_collections(periods)
        self.assertEqual(res["forecast_status"], "READY")
        self.assertEqual(res["confidence_level"], "MEDIUM")
        self.assertEqual(res["estimated_next_month_collection"], 9000.0)

    def test_05_zero_dues_and_zero_collections_safe(self) -> None:
        periods = [_mk_period(2026, m, 0.0, 0.0, payments=0, late=0) for m in (4, 5, 6)]
        res = analyze_maintenance_collections(periods)
        self.assertEqual(res["collection_ratio"], 0.0)
        self.assertIsNone(res["late_payment_ratio"])
        self.assertEqual(res["estimated_next_month_collection"], 0.0)

    def test_06_invalid_negative_due_rejected(self) -> None:
        with self.assertRaises(ValidationError):
            MaintenanceForecastRequest(periods=[_mk_period(2026, 4, -100, 0)])

    def test_07_handler_call(self) -> None:
        req = MaintenanceForecastRequest(periods=[_mk_period(2026, 4, 11000, 7300)], data_source="ACTUAL")
        resp = analyze_maintenance_forecast(req)
        self.assertTrue(resp["success"])
        self.assertEqual(resp["forecast_status"], "INSUFFICIENT_DATA")


if __name__ == "__main__":
    unittest.main()

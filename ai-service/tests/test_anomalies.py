"""Unit tests for Phase 6.3 Expense Anomaly Detection + Explainable AI."""

from __future__ import annotations

import os
import unittest

from fastapi import HTTPException
from pydantic import ValidationError

from app.anomaly import analyze_expense_anomalies
from app.main import analyze_anomalies, verify_internal_api_key
from app.schemas import AnomalyAnalyzeRequest


def _mk_exp(eid: int, cid: int, cname: str, amt: float, fy: str = "2026-2027", rec: bool = False) -> dict:
    return {
        "expense_id": eid,
        "category_id": cid,
        "category_name": cname,
        "amount_paid": amt,
        "payment_date": "2026-04-10",
        "financial_year": fy,
        "is_recurring": rec,
    }


class TestPhase63Anomalies(unittest.TestCase):
    def test_01_empty_dataset(self) -> None:
        res = analyze_expense_anomalies([])
        self.assertEqual(res["overall_sufficiency"], "INSUFFICIENT_DATA")
        self.assertEqual(res["anomalies_count"], 0)
        self.assertTrue(len(res["warnings"]) > 0)

    def test_02_fewer_than_four_observations_insufficient(self) -> None:
        rows = [_mk_exp(i, 1, "Power", 10000 + i * 100) for i in range(1, 4)]
        res = analyze_expense_anomalies(rows)
        self.assertEqual(res["overall_sufficiency"], "INSUFFICIENT_DATA")
        self.assertEqual(res["anomalies_count"], 0)
        self.assertEqual(res["category_summaries"][0]["confidence_level"], "INSUFFICIENT")

    def test_03_four_to_five_observations_exploratory_low(self) -> None:
        rows = [
            _mk_exp(1, 1, "Power", 10000),
            _mk_exp(2, 1, "Power", 10200),
            _mk_exp(3, 1, "Power", 9900),
            _mk_exp(4, 1, "Power", 10100),
            _mk_exp(5, 1, "Power", 45000),
        ]
        res = analyze_expense_anomalies(rows)
        self.assertEqual(res["overall_sufficiency"], "EXPLORATORY")
        self.assertEqual(res["anomalies_count"], 1)
        self.assertEqual(res["anomalies"][0]["confidence_level"], "LOW")
        self.assertEqual(res["anomalies"][0]["detection_method"], "MODIFIED_Z_SCORE_MAD")

    def test_04_six_or_more_normal_no_anomalies(self) -> None:
        rows = [_mk_exp(i, 2, "Security", 30000 + (i % 3) * 500) for i in range(1, 8)]
        res = analyze_expense_anomalies(rows)
        self.assertEqual(res["overall_sufficiency"], "SUFFICIENT")
        self.assertEqual(res["anomalies_count"], 0)
        self.assertEqual(res["category_summaries"][0]["confidence_level"], "MEDIUM")

    def test_05_mad_zero_fallback(self) -> None:
        rows = [_mk_exp(i, 3, "Water", 5000) for i in range(1, 7)]
        rows.append(_mk_exp(7, 3, "Water", 20000))  # 4x median when MAD=0
        res = analyze_expense_anomalies(rows)
        self.assertEqual(res["anomalies_count"], 1)
        anom = res["anomalies"][0]
        self.assertEqual(anom["detection_method"], "ZERO_MAD_MULTIPLIER_FALLBACK")
        self.assertIsNone(anom["modified_z_score"])
        self.assertEqual(anom["mad_amount"], 0.0)
        self.assertEqual(anom["severity"], "HIGH")
        self.assertIn("manual review", anom["explanation"].lower())

    def test_06_recurring_vs_non_recurring_separation(self) -> None:
        rec = [_mk_exp(i, 4, "Maintenance", 25000 + i * 100, rec=True) for i in range(1, 6)]
        non_rec = [_mk_exp(10 + i, 4, "Maintenance", 2000 + i * 50, rec=False) for i in range(1, 6)]
        res = analyze_expense_anomalies(rec + non_rec)
        self.assertEqual(len(res["category_summaries"]), 2)
        # Recurring 25k should NOT be flagged against non-recurring 2k
        self.assertEqual(res["anomalies_count"], 0)

    def test_07_invalid_amount_rejected_by_pydantic(self) -> None:
        with self.assertRaises(ValidationError):
            AnomalyAnalyzeRequest(expenses=[_mk_exp(1, 1, "Power", -50)])

    def test_08_handler_and_internal_api_key_auth(self) -> None:
        prev = os.environ.get("AI_INTERNAL_API_KEY")
        try:
            os.environ["AI_INTERNAL_API_KEY"] = "test-key-63"
            with self.assertRaises(HTTPException) as ctx:
                verify_internal_api_key(x_internal_api_key="wrong")
            self.assertEqual(ctx.exception.status_code, 401)
            verify_internal_api_key(x_internal_api_key="test-key-63")
        finally:
            if prev is None:
                os.environ.pop("AI_INTERNAL_API_KEY", None)
            else:
                os.environ["AI_INTERNAL_API_KEY"] = prev

        req = AnomalyAnalyzeRequest(expenses=[_mk_exp(1, 1, "Power", 1000)], data_source="ACTUAL")
        resp = analyze_anomalies(req)
        self.assertTrue(resp["success"])


if __name__ == "__main__":
    unittest.main()

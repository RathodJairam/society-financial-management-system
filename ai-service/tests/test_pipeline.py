"""Unit and FastAPI handler tests for Phase 5.3 ML pipeline (no extra test deps required)."""

from __future__ import annotations

import os
import unittest

import pandas as pd
from fastapi import HTTPException
from pydantic import ValidationError

from app.evaluation import compute_mape, evaluate_series
from app.forecasting import predict_expenses
from app.main import evaluate, health_check, predict, verify_internal_api_key
from app.preprocessing import (
    build_monthly_series,
    load_demo_csv,
    validate_and_normalize_dataframe,
)
from app.schemas import EvaluateRequest, PredictRequest


class TestPhase53Pipeline(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.demo_df = load_demo_csv()
        cls.demo_records = cls.demo_df[
            ["expense_year", "expense_month", "category_id", "category_name", "amount_paid", "transaction_count"]
        ].to_dict(orient="records")

    def test_01_demo_csv_loading(self) -> None:
        self.assertEqual(len(self.demo_df), 216)
        self.assertEqual(self.demo_df["category_id"].nunique(), 6)

    def test_02_data_validation_rejects_bad_input(self) -> None:
        bad_df = pd.DataFrame([
            {"expense_year": 2025, "expense_month": 13, "category_id": 1, "category_name": "Test", "amount_paid": 100}
        ])
        with self.assertRaises(ValueError):
            validate_and_normalize_dataframe(bad_df)

    def test_03_duplicate_category_month_aggregation(self) -> None:
        dup_df = pd.DataFrame([
            {"expense_year": 2025, "expense_month": 4, "category_id": 1, "category_name": "Electricity & Water", "amount_paid": 1000, "transaction_count": 1},
            {"expense_year": 2025, "expense_month": 4, "category_id": 1, "category_name": "Electricity & Water", "amount_paid": 500, "transaction_count": 1},
        ])
        out = validate_and_normalize_dataframe(dup_df)
        self.assertEqual(len(out), 1)
        self.assertEqual(float(out.iloc[0]["amount_paid"]), 1500.0)
        self.assertEqual(int(out.iloc[0]["transaction_count"]), 2)

    def test_04_missing_months_not_zero_filled(self) -> None:
        gap_df = validate_and_normalize_dataframe(pd.DataFrame([
            {"expense_year": 2025, "expense_month": 4, "category_id": 1, "category_name": "Power", "amount_paid": 1000},
            {"expense_year": 2025, "expense_month": 7, "category_id": 1, "category_name": "Power", "amount_paid": 1200},
        ]))
        series = build_monthly_series(gap_df, category_id=1, label="Power")
        self.assertEqual(series.missing_months, ["2025-05", "2025-06"])
        self.assertEqual(series.recorded_months, 2)
        self.assertEqual(series.continuous_months_trailing, 1)

    def test_05_time_based_evaluation_and_all_models(self) -> None:
        series = build_monthly_series(self.demo_df, category_id=None, label="TOTAL")
        out = evaluate_series(series, min_train_months=12)
        self.assertEqual(out.windows_evaluated, 24)
        model_names = {m["model_name"] for m in out.metrics}
        self.assertIn("HistoricalAverage", model_names)
        self.assertIn("MovingAverage3M", model_names)
        self.assertIn("LinearRegression", model_names)
        self.assertIn("RidgeRegression", model_names)
        self.assertIn("RidgeRegressionSeasonal", model_names)
        self.assertEqual(sum(1 for m in out.metrics if m["is_selected"]), 1)

    def test_06_horizons_1_3_6_and_reconciliation(self) -> None:
        for h in (1, 3, 6):
            res = predict_expenses(self.demo_records, horizon_months=h, data_source="DEMO_TEST")
            self.assertEqual(len(res["monthly_totals"]), h)
            self.assertEqual(len(res["categories"]), 6)
            self.assertTrue(res["reconciled_with_categories"])
            cat_sum = round(sum(c["horizon_total"] for c in res["categories"]), 2)
            self.assertAlmostEqual(res["total_horizon_forecast"], cat_sum, places=1)

    def test_07_zero_actuals_safe_in_mape(self) -> None:
        mape, note = compute_mape([0.0, 0.0], [100.0, 200.0])
        self.assertIsNone(mape)
        self.assertIsNotNone(note)
        mape2, note2 = compute_mape([0.0, 100.0], [10.0, 90.0])
        self.assertEqual(mape2, 10.0)
        self.assertIn("Excluded 1 zero", note2)

    def test_08_empty_input_handled(self) -> None:
        res = predict_expenses([], horizon_months=3, data_source="ACTUAL")
        self.assertEqual(res["total_confidence_level"], "INSUFFICIENT")
        self.assertIsNone(res["total_horizon_forecast"])

    def test_09_insufficient_category_history(self) -> None:
        sparse = [
            {"expense_year": 2026, "expense_month": 3, "category_id": 1, "category_name": "Power", "amount_paid": 1000},
            {"expense_year": 2026, "expense_month": 4, "category_id": 1, "category_name": "Power", "amount_paid": 1100},
        ]
        res = predict_expenses(sparse, horizon_months=1, data_source="ACTUAL")
        self.assertEqual(res["total_confidence_level"], "INSUFFICIENT")
        self.assertIsNone(res["total_horizon_forecast"])
        self.assertTrue(any("insufficient" in w.lower() for w in res["warnings"]))

    def test_10_spike_detection_preserves_data(self) -> None:
        rows = [
            {"expense_year": 2025, "expense_month": m, "category_id": 1, "category_name": "Repairs", "amount_paid": 1000.0 if m != 5 else 15000.0}
            for m in range(1, 7)
        ]
        series = build_monthly_series(validate_and_normalize_dataframe(pd.DataFrame(rows)), category_id=1, label="Repairs")
        self.assertIn("2025-05", series.spike_periods)
        self.assertEqual(series.recorded_months, 6)

    def test_11_api_health(self) -> None:
        resp = health_check()
        self.assertTrue(resp["success"])
        self.assertEqual(resp["status"], "healthy")

    def test_12_api_invalid_horizon_and_malformed(self) -> None:
        with self.assertRaises(ValidationError):
            PredictRequest(records=[], horizon_months=4, data_source="ACTUAL")
        with self.assertRaises(HTTPException) as ctx:
            evaluate(EvaluateRequest(records=[], data_source="ACTUAL"))
        self.assertEqual(ctx.exception.status_code, 400)

    def test_13_api_predict_and_evaluate(self) -> None:
        p_resp = predict(PredictRequest(records=self.demo_records, horizon_months=3, data_source="DEMO_TEST"))
        self.assertEqual(p_resp["data_source"], "DEMO_TEST")

        e_resp = evaluate(EvaluateRequest(records=self.demo_records, min_train_months=12, data_source="DEMO_TEST"))
        self.assertEqual(e_resp.validation_method, "EXPANDING_WINDOW_1_STEP_AHEAD")

    def test_14_internal_api_key_auth(self) -> None:
        prev = os.environ.get("AI_INTERNAL_API_KEY")
        try:
            os.environ["AI_INTERNAL_API_KEY"] = ""
            with self.assertRaises(HTTPException) as ctx503:
                verify_internal_api_key(x_internal_api_key="any")
            self.assertEqual(ctx503.exception.status_code, 503)

            os.environ["AI_INTERNAL_API_KEY"] = "secret-key-xyz"
            with self.assertRaises(HTTPException) as ctx401_missing:
                verify_internal_api_key(x_internal_api_key=None)
            self.assertEqual(ctx401_missing.exception.status_code, 401)

            with self.assertRaises(HTTPException) as ctx401_wrong:
                verify_internal_api_key(x_internal_api_key="wrong")
            self.assertEqual(ctx401_wrong.exception.status_code, 401)

            # Should not raise on matching key
            verify_internal_api_key(x_internal_api_key="secret-key-xyz")
        finally:
            if prev is None:
                os.environ.pop("AI_INTERNAL_API_KEY", None)
            else:
                os.environ["AI_INTERNAL_API_KEY"] = prev


if __name__ == "__main__":
    unittest.main()

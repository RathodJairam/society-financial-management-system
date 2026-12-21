from datetime import datetime, timezone
import hmac
import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException

from app.anomaly import analyze_expense_anomalies
from app.evaluation import evaluate_series
from app.forecasting import predict_expenses
from app.maintenance_forecast import analyze_maintenance_collections
from app.preprocessing import build_monthly_series, records_to_dataframe
from app.schemas import (
    AnomalyAnalyzeRequest,
    AnomalyAnalyzeResponse,
    EvaluateRequest,
    EvaluateResponse,
    MaintenanceForecastRequest,
    MaintenanceForecastResponse,
    PredictRequest,
    PredictResponse,
)

# Load ai-service/.env regardless of working directory
load_dotenv(Path(__file__).resolve().parent.parent / ".env")

app = FastAPI(
    title="Society Financial AI Service",
    description="AI-Based Future Expense Prediction Service (Phase 5.4 Internal API)",
    version="1.0.0",
)


def verify_internal_api_key(
    x_internal_api_key: str | None = Header(default=None, alias="X-Internal-API-Key"),
) -> None:
    """Validates shared-secret header for internal Node.js -> FastAPI requests (fail-closed)."""
    expected_key = os.getenv("AI_INTERNAL_API_KEY", "").strip()
    if not expected_key:
        raise HTTPException(
            status_code=503,
            detail="Internal AI service authentication is not configured.",
        )
    if not x_internal_api_key or not hmac.compare_digest(x_internal_api_key, expected_key):
        raise HTTPException(
            status_code=401,
            detail="Unauthorized internal service request.",
        )


@app.get("/health")
def health_check():
    """Public health-check endpoint to verify the FastAPI service is running."""
    return {
        "success": True,
        "service": "society-financial-ai-service",
        "status": "healthy",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.post("/predict", response_model=PredictResponse, dependencies=[Depends(verify_internal_api_key)])
def predict(request: PredictRequest):
    """Generates 1-, 3-, or 6-month total and category-wise expense predictions."""
    try:
        raw_records = [r.model_dump() for r in request.records]
        result = predict_expenses(
            records=raw_records,
            horizon_months=request.horizon_months,
            data_source=request.data_source,
        )
        return result
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post(
    "/analyze/maintenance-forecast",
    response_model=MaintenanceForecastResponse,
    dependencies=[Depends(verify_internal_api_key)],
)
def analyze_maintenance_forecast(request: MaintenanceForecastRequest):
    """Forecasts society maintenance collections from anonymized billing-period aggregates."""
    try:
        raw_periods = [p.model_dump() for p in request.periods]
        return analyze_maintenance_collections(
            raw_periods,
            target_financial_year=request.target_financial_year,
            missing_periods_count=request.missing_periods_count,
            expected_monthly_due=request.expected_monthly_due,
            data_source=request.data_source,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/analyze/anomalies", response_model=AnomalyAnalyzeResponse, dependencies=[Depends(verify_internal_api_key)])
def analyze_anomalies(request: AnomalyAnalyzeRequest):
    """Detects potentially unusual expenses using Modified Z-Score (MAD) and explainable evidence."""
    try:
        raw_expenses = [e.model_dump() for e in request.expenses]
        return analyze_expense_anomalies(
            expenses=raw_expenses,
            target_financial_year=request.target_financial_year,
            data_source=request.data_source,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post(
    "/analyze/maintenance-forecast",
    response_model=MaintenanceForecastResponse,
    dependencies=[Depends(verify_internal_api_key)],
)
def analyze_maintenance_forecast(request: MaintenanceForecastRequest):
    """Forecasts society maintenance collections from anonymized billing-period aggregates."""
    try:
        raw_periods = [p.model_dump() for p in request.periods]
        return analyze_maintenance_collections(
            raw_periods,
            target_financial_year=request.target_financial_year,
            missing_periods_count=request.missing_periods_count,
            expected_monthly_due=request.expected_monthly_due,
            data_source=request.data_source,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/evaluate", response_model=EvaluateResponse, dependencies=[Depends(verify_internal_api_key)])
def evaluate(request: EvaluateRequest):
    """Runs expanding-window time-based validation and compares candidate models."""
    try:
        raw_records = [r.model_dump() for r in request.records]
        df = records_to_dataframe(raw_records)
        if df.empty:
            raise ValueError("At least one historical expense record is required for evaluation.")

        if request.category_id is not None:
            cat_rows = df[df["category_id"] == request.category_id]
            label = str(cat_rows.iloc[0]["category_name"]) if not cat_rows.empty else f"Category {request.category_id}"
        else:
            label = "TOTAL"

        prepared = build_monthly_series(df, category_id=request.category_id, label=label)
        out = evaluate_series(prepared, min_train_months=request.min_train_months)

        warnings = list(out.warnings)
        if request.data_source == "DEMO_TEST":
            warnings.insert(
                0,
                "DEMO_TEST evaluation only: results do not represent real society forecasting accuracy.",
            )

        return EvaluateResponse(
            success=True,
            data_source=request.data_source,
            series_label=out.series_label,
            category_id=out.category_id,
            total_recorded_months=out.recorded_months,
            continuous_months=out.continuous_months,
            missing_months_count=out.missing_months_count,
            train_observations_initial=out.initial_train_size,
            test_observations_total=out.total_test_observations,
            evaluation_windows=out.windows_evaluated,
            selected_model=out.selected_model_name,
            selection_reason=out.selection_reason,
            validation_method="EXPANDING_WINDOW_1_STEP_AHEAD",
            models=out.metrics,
            warnings=warnings,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post(
    "/analyze/maintenance-forecast",
    response_model=MaintenanceForecastResponse,
    dependencies=[Depends(verify_internal_api_key)],
)
def analyze_maintenance_forecast(request: MaintenanceForecastRequest):
    """Forecasts society maintenance collections from anonymized billing-period aggregates."""
    try:
        raw_periods = [p.model_dump() for p in request.periods]
        return analyze_maintenance_collections(
            raw_periods,
            target_financial_year=request.target_financial_year,
            missing_periods_count=request.missing_periods_count,
            expected_monthly_due=request.expected_monthly_due,
            data_source=request.data_source,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/analyze/anomalies", response_model=AnomalyAnalyzeResponse, dependencies=[Depends(verify_internal_api_key)])
def analyze_anomalies(request: AnomalyAnalyzeRequest):
    """Detects potentially unusual expenses using Modified Z-Score (MAD) and explainable evidence."""
    try:
        raw_expenses = [e.model_dump() for e in request.expenses]
        return analyze_expense_anomalies(
            expenses=raw_expenses,
            target_financial_year=request.target_financial_year,
            data_source=request.data_source,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post(
    "/analyze/maintenance-forecast",
    response_model=MaintenanceForecastResponse,
    dependencies=[Depends(verify_internal_api_key)],
)
def analyze_maintenance_forecast(request: MaintenanceForecastRequest):
    """Forecasts society maintenance collections from anonymized billing-period aggregates."""
    try:
        raw_periods = [p.model_dump() for p in request.periods]
        return analyze_maintenance_collections(
            raw_periods,
            target_financial_year=request.target_financial_year,
            missing_periods_count=request.missing_periods_count,
            expected_monthly_due=request.expected_monthly_due,
            data_source=request.data_source,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

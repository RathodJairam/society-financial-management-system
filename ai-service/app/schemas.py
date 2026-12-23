from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator


DataSourceLabel = Literal["DEMO_TEST", "ACTUAL"]
ConfidenceLevel = Literal["INSUFFICIENT", "LOW", "MEDIUM", "HIGH"]


class MonthlyExpenseRecord(BaseModel):
    expense_year: int = Field(..., ge=2000, le=2100)
    expense_month: int = Field(..., ge=1, le=12)
    category_id: int = Field(..., gt=0)
    category_name: str = Field(..., min_length=1, max_length=120)
    amount_paid: float = Field(..., gt=0)
    transaction_count: int = Field(default=1, ge=1)


class PredictRequest(BaseModel):
    records: list[MonthlyExpenseRecord]
    horizon_months: int = Field(..., description="Forecast horizon: 1, 3, or 6 months")
    data_source: DataSourceLabel = Field(default="ACTUAL")

    @field_validator("horizon_months")
    @classmethod
    def validate_horizon(cls, value: int) -> int:
        if value not in (1, 3, 6):
            raise ValueError("horizon_months must be one of 1, 3, or 6")
        return value


class EvaluateRequest(BaseModel):
    records: list[MonthlyExpenseRecord]
    category_id: int | None = Field(default=None, gt=0)
    min_train_months: int = Field(default=6, ge=3, le=60)
    data_source: DataSourceLabel = Field(default="ACTUAL")


class MonthlyForecastPoint(BaseModel):
    target_year: int
    target_month: int
    period: str
    financial_year: str
    predicted_amount: float | None
    confidence_lower: float | None = None
    confidence_upper: float | None = None


class CategoryForecastResult(BaseModel):
    category_id: int
    category_name: str
    model_name: str
    model_version: str
    observations_used: int
    continuous_months: int
    missing_months_count: int
    confidence_level: ConfidenceLevel
    sufficiency_status: str
    historical_average: float | None
    horizon_total: float | None
    expected_change_percent: float | None
    interval_note: str
    warnings: list[str]
    monthly_forecasts: list[MonthlyForecastPoint]


class ModelEvaluationMetric(BaseModel):
    model_name: str
    mae: float | None
    rmse: float | None
    mape: float | None
    smape: float | None = None
    wape: float | None = None
    mape_note: str | None = None
    windows_evaluated: int
    training_period: str | None = None
    evaluation_period: str | None = None
    is_baseline: bool
    is_selected: bool


class ExplanationFactor(BaseModel):
    factor: str
    direction: str
    detail: str


class ForecastExplanation(BaseModel):
    summary: str
    historical_average: float | None = None
    recent_3m_average: float | None = None
    recent_change_percent: float | None = None
    top_categories: list[dict] = Field(default_factory=list)
    factors: list[ExplanationFactor] = Field(default_factory=list)


class ModelComparisonSummary(BaseModel):
    selected_model: str
    selection_reason: str
    windows_evaluated: int
    models: list[ModelEvaluationMetric] = Field(default_factory=list)


class PredictResponse(BaseModel):
    success: bool = True
    data_source: DataSourceLabel
    model_version: str
    horizon_months: int
    total_model_name: str
    total_confidence_level: ConfidenceLevel
    total_observations_used: int
    total_historical_average: float | None
    total_horizon_forecast: float | None
    total_expected_change_percent: float | None
    reconciled_with_categories: bool
    interval_note: str
    monthly_totals: list[MonthlyForecastPoint]
    categories: list[CategoryForecastResult]
    warnings: list[str]
    limitations: list[str]
    explanation: ForecastExplanation | None = None
    model_comparison: ModelComparisonSummary | None = None


class EvaluateResponse(BaseModel):
    success: bool = True
    data_source: DataSourceLabel
    series_label: str
    category_id: int | None
    total_recorded_months: int
    continuous_months: int
    missing_months_count: int
    train_observations_initial: int
    test_observations_total: int
    evaluation_windows: int
    selected_model: str
    selection_reason: str
    validation_method: str
    models: list[ModelEvaluationMetric]
    warnings: list[str]


class AnomalyExpenseItem(BaseModel):
    expense_id: int = Field(..., gt=0)
    category_id: int = Field(..., gt=0)
    category_name: str = Field(..., min_length=1, max_length=120)
    amount_paid: float = Field(..., gt=0)
    payment_date: str = Field(..., min_length=4, max_length=32)
    financial_year: str = Field(..., min_length=4, max_length=16)
    is_recurring: bool = False


class AnomalyAnalyzeRequest(BaseModel):
    expenses: list[AnomalyExpenseItem]
    target_financial_year: str | None = None
    data_source: DataSourceLabel = Field(default="ACTUAL")


class DetectedAnomaly(BaseModel):
    expense_id: int
    category_id: int
    category_name: str
    payment_date: str
    financial_year: str
    is_recurring: bool
    expense_amount: float
    median_amount: float
    mad_amount: float
    modified_z_score: float | None
    detection_method: str
    severity: Literal["LOW", "MEDIUM", "HIGH"]
    confidence_level: Literal["INSUFFICIENT", "LOW", "MEDIUM"]
    explanation: str
    recommended_action: str
    evidence: dict


class CategoryAnomalySummary(BaseModel):
    category_id: int
    category_name: str
    comparison_group: str
    observations_count: int
    sufficiency_status: Literal["INSUFFICIENT_DATA", "EXPLORATORY", "SUFFICIENT"]
    confidence_level: Literal["INSUFFICIENT", "LOW", "MEDIUM"]
    median_amount: float | None
    mad_amount: float | None
    anomalies_detected: int
    note: str


class AnomalyAnalyzeResponse(BaseModel):
    success: bool = True
    data_source: DataSourceLabel
    target_financial_year: str | None
    total_historical_analyzed: int
    total_in_target_fy: int
    anomalies_count: int
    overall_sufficiency: Literal["INSUFFICIENT_DATA", "EXPLORATORY", "SUFFICIENT"]
    anomalies: list[DetectedAnomaly]
    category_summaries: list[CategoryAnomalySummary]
    warnings: list[str]
    limitations: list[str]


class MaintenancePeriodInput(BaseModel):
    billing_year: int = Field(..., ge=2000, le=2100)
    billing_month: int = Field(..., ge=1, le=12)
    financial_year: str = Field(..., min_length=4, max_length=16)
    total_due: float = Field(..., ge=0)
    total_collected: float = Field(..., ge=0)
    total_outstanding: float = Field(..., ge=0)
    payment_count: int = Field(default=0, ge=0)
    late_payment_count: int = Field(default=0, ge=0)
    is_complete_period: bool = True


class MaintenanceForecastRequest(BaseModel):
    periods: list[MaintenancePeriodInput]
    target_financial_year: str | None = None
    missing_periods_count: int = Field(default=0, ge=0)
    expected_monthly_due: float | None = Field(default=None, ge=0)
    data_source: DataSourceLabel = Field(default="ACTUAL")


class MaintenanceForecastResponse(BaseModel):
    success: bool = True
    data_source: DataSourceLabel
    target_financial_year: str | None
    forecast_status: Literal["READY", "EXPLORATORY", "INSUFFICIENT_DATA"]
    confidence_level: Literal["INSUFFICIENT", "LOW", "MEDIUM"]
    complete_periods_count: int
    total_periods_count: int
    missing_periods_count: int
    total_dues: float
    total_collected: float
    total_outstanding: float
    collection_ratio: float | None
    collection_rate_percent: float | None
    late_payment_ratio: float | None
    late_payment_rate_percent: float | None
    estimated_next_month_collection: float | None
    estimated_outstanding_recovery: float | None
    assumptions: list[str]
    explanation: str
    evidence: dict
    warnings: list[str]
    limitations: list[str]

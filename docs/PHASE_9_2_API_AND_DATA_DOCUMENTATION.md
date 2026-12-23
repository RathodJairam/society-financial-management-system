# Phase 9.2 – API & Data Documentation

## 1. New / Enhanced Backend Endpoints
- `GET /api/predictions/model-comparison` (`ADMIN`, `TREASURER`, `COMMITTEE_MEMBER`; `403` for `RESIDENT`)
  - Returns persisted `ai_model_evaluations` for the latest `run_id` or runs a live `POST /evaluate` call on actual `expenses` via `X-Internal-API-Key`.
- `GET /api/predictions/actual-vs-predicted` (`ADMIN`, `TREASURER`, `COMMITTEE_MEMBER`; `403` for `RESIDENT`)
  - Compares completed persisted `expense_predictions` (`LAST_DAY(target_year-target_month-01) < CURDATE()`) against finalized `expenses`. Never includes incomplete future periods.
- `POST /api/predictions/generate` (`ADMIN`, `TREASURER`)
  - Persists `expense_predictions` and `ai_model_evaluations` inside a single DB transaction when `confidenceLevel !== 'INSUFFICIENT'`, and returns `explanation` and `modelComparison`.

## 2. Database Tables Used (No Schema Changes Required)
- `expense_predictions`: Stores forecast runs (`run_id`, `category_id`, `target_year`, `target_month`, `predicted_amount`, `confidence_lower`, `confidence_upper`, `model_name`, `model_version`, `confidence_level`).
- `ai_model_evaluations`: Stores model comparison metrics (`run_id`, `model_name`, `model_version`, `mae`, `rmse`, `mape`, `train_months`, `test_months`, `is_baseline`, `notes`).

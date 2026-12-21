-- Phase 5.2 Migration (DOWN): Revert AI Expense Prediction Database Foundation
-- Reverts only the additive schema changes introduced in phase5_2_up.sql.
-- Does not delete existing expenses or seeded expense_predictions rows.

USE society_financial_db;

DROP TABLE IF EXISTS ai_model_evaluations;

ALTER TABLE expense_predictions
  DROP CHECK chk_predictions_hist_avg,
  DROP CHECK chk_predictions_horizon,
  DROP INDEX idx_predictions_run_id,
  DROP COLUMN notes,
  DROP COLUMN confidence_level,
  DROP COLUMN data_points_used,
  DROP COLUMN historical_avg_amount,
  DROP COLUMN horizon_months,
  DROP COLUMN run_id;

-- Phase 5.2 Migration (UP): AI Expense Prediction Database Foundation
-- Additive only: preserves all existing expenses and seeded expense_predictions rows.

USE society_financial_db;

ALTER TABLE expense_predictions
  ADD COLUMN run_id VARCHAR(36) NULL AFTER id,
  ADD COLUMN horizon_months TINYINT UNSIGNED NULL AFTER financial_year,
  ADD COLUMN historical_avg_amount DECIMAL(12,2) NULL AFTER predicted_amount,
  ADD COLUMN data_points_used SMALLINT UNSIGNED NOT NULL DEFAULT 0 AFTER model_version,
  ADD COLUMN confidence_level ENUM('INSUFFICIENT','LOW','MEDIUM','HIGH') NOT NULL DEFAULT 'INSUFFICIENT' AFTER data_points_used,
  ADD COLUMN notes VARCHAR(255) NULL AFTER confidence_level,
  ADD INDEX idx_predictions_run_id (run_id),
  ADD CONSTRAINT chk_predictions_horizon CHECK (horizon_months IS NULL OR horizon_months IN (1, 3, 6)),
  ADD CONSTRAINT chk_predictions_hist_avg CHECK (historical_avg_amount IS NULL OR historical_avg_amount >= 0);

CREATE TABLE IF NOT EXISTS ai_model_evaluations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  run_id VARCHAR(36) NOT NULL,
  model_name VARCHAR(100) NOT NULL,
  model_version VARCHAR(50) NOT NULL,
  category_id INT UNSIGNED NULL,
  mae DECIMAL(12,2) NULL,
  rmse DECIMAL(12,2) NULL,
  mape DECIMAL(7,2) NULL,
  train_months SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  test_months SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  is_baseline TINYINT(1) NOT NULL DEFAULT 0,
  notes VARCHAR(255) NULL,
  evaluated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_ai_eval_run_id (run_id),
  INDEX idx_ai_eval_category (category_id),
  CONSTRAINT fk_ai_eval_category
    FOREIGN KEY (category_id) REFERENCES expense_categories (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT chk_ai_eval_mae CHECK (mae IS NULL OR mae >= 0),
  CONSTRAINT chk_ai_eval_rmse CHECK (rmse IS NULL OR rmse >= 0),
  CONSTRAINT chk_ai_eval_mape CHECK (mape IS NULL OR mape >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

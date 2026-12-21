-- ============================================================================
-- Society Financial Management System with AI-Based Future Expense Prediction
-- Phase 2: Complete Normalized MySQL Database Schema
-- ============================================================================
-- Financial Year Convention : April 1 to March 31 (e.g., '2026-2027')
-- Monthly Maintenance Rule  : Due on the 10th of every month; INR 100 late fee
-- Workflow                  : Maker-Checker approval separated from payment
-- ============================================================================

CREATE DATABASE IF NOT EXISTS society_financial_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE society_financial_db;

-- ----------------------------------------------------------------------------
-- 1. roles
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE,
  description VARCHAR(255),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 2. users
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  role_id INT UNSIGNED NOT NULL,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  phone VARCHAR(20),
  password_hash VARCHAR(255) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 3. flats
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS flats (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  wing VARCHAR(10) NOT NULL,
  flat_number VARCHAR(20) NOT NULL,
  floor_number INT NOT NULL,
  flat_type ENUM('1BHK', '2BHK', '3BHK', '4BHK', 'SHOP') NOT NULL DEFAULT '2BHK',
  area_sqft DECIMAL(8,2) NOT NULL,
  monthly_maintenance_base DECIMAL(12,2) NOT NULL,
  occupancy_status ENUM('OCCUPIED_OWNER', 'OCCUPIED_TENANT', 'VACANT') NOT NULL DEFAULT 'OCCUPIED_OWNER',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_flats_wing_number (wing, flat_number),
  CONSTRAINT chk_flats_area CHECK (area_sqft > 0),
  CONSTRAINT chk_flats_base_maint CHECK (monthly_maintenance_base >= 0)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 4. families
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS families (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  flat_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NULL UNIQUE,
  head_name VARCHAR(100) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  email VARCHAR(150),
  member_count INT UNSIGNED NOT NULL DEFAULT 1,
  resident_type ENUM('OWNER', 'TENANT') NOT NULL DEFAULT 'OWNER',
  move_in_date DATE NOT NULL,
  move_out_date DATE NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_families_flat FOREIGN KEY (flat_id) REFERENCES flats(id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_families_user FOREIGN KEY (user_id) REFERENCES users(id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT chk_families_members CHECK (member_count >= 1)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 5. maintenance_dues
--    Due on the 10th of each month; INR 100 late fee for delayed payments.
--    Unique constraint prevents duplicate monthly dues for the same family.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS maintenance_dues (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  family_id INT UNSIGNED NOT NULL,
  flat_id INT UNSIGNED NOT NULL,
  billing_year SMALLINT UNSIGNED NOT NULL,
  billing_month TINYINT UNSIGNED NOT NULL,
  financial_year VARCHAR(9) NOT NULL,
  base_amount DECIMAL(12,2) NOT NULL,
  late_fee DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  paid_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  total_due DECIMAL(12,2) GENERATED ALWAYS AS (base_amount + late_fee) STORED,
  outstanding_amount DECIMAL(12,2) GENERATED ALWAYS AS (base_amount + late_fee - paid_amount) STORED,
  due_date DATE NOT NULL,
  status ENUM('PENDING', 'PARTIAL', 'PAID', 'OVERDUE') NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_dues_family_period (family_id, billing_year, billing_month),
  INDEX idx_dues_fy_status (financial_year, status),
  INDEX idx_dues_due_date (due_date),
  CONSTRAINT fk_dues_family FOREIGN KEY (family_id) REFERENCES families(id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_dues_flat FOREIGN KEY (flat_id) REFERENCES flats(id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_dues_month CHECK (billing_month BETWEEN 1 AND 12),
  CONSTRAINT chk_dues_due_day CHECK (DAY(due_date) = 10),
  CONSTRAINT chk_dues_late_fee CHECK (late_fee IN (0.00, 100.00)),
  CONSTRAINT chk_dues_amounts CHECK (base_amount >= 0.00 AND paid_amount >= 0.00 AND paid_amount <= base_amount + late_fee)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 6. maintenance_payments
--    Supports partial and multiple payments against a maintenance_dues row.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS maintenance_payments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  due_id BIGINT UNSIGNED NOT NULL,
  family_id INT UNSIGNED NOT NULL,
  amount_paid DECIMAL(12,2) NOT NULL,
  payment_date DATETIME NOT NULL,
  payment_mode ENUM('UPI', 'BANK_TRANSFER', 'CASH', 'CHEQUE', 'CARD') NOT NULL,
  reference_number VARCHAR(100),
  is_late_payment BOOLEAN NOT NULL DEFAULT FALSE,
  late_fee_included DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  recorded_by INT UNSIGNED NOT NULL,
  remarks VARCHAR(255),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_payments_due (due_id),
  INDEX idx_payments_family_date (family_id, payment_date),
  CONSTRAINT fk_payments_due FOREIGN KEY (due_id) REFERENCES maintenance_dues(id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_payments_family FOREIGN KEY (family_id) REFERENCES families(id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_payments_user FOREIGN KEY (recorded_by) REFERENCES users(id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_payments_amount CHECK (amount_paid > 0),
  CONSTRAINT chk_payments_late_fee CHECK (late_fee_included IN (0.00, 100.00))
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 7. expense_categories
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS expense_categories (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  description VARCHAR(255),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 8. vendors
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS vendors (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  service_type VARCHAR(100) NOT NULL,
  contact_person VARCHAR(100),
  phone VARCHAR(20) NOT NULL,
  email VARCHAR(150),
  gst_number VARCHAR(20),
  is_recurring BOOLEAN NOT NULL DEFAULT FALSE,
  recurring_cycle ENUM('NONE', 'MONTHLY', 'QUARTERLY', 'YEARLY') NOT NULL DEFAULT 'NONE',
  default_amount DECIMAL(12,2) NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_vendors_service (service_type),
  CONSTRAINT chk_vendors_default_amount CHECK (default_amount IS NULL OR default_amount >= 0)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 9. activities
--    Supports both cost-related and non-cost-related society activities.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS activities (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(150) NOT NULL,
  description TEXT,
  activity_date DATE NOT NULL,
  financial_year VARCHAR(9) NOT NULL,
  is_cost_related BOOLEAN NOT NULL DEFAULT FALSE,
  estimated_cost DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  status ENUM('PLANNED', 'ONGOING', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'PLANNED',
  approval_status ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
  approved_by INT UNSIGNED NULL,
  approval_remarks VARCHAR(500) NULL,
  approved_at DATETIME NULL,
  created_by INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_activities_fy_date (financial_year, activity_date),
  CONSTRAINT fk_activities_user FOREIGN KEY (created_by) REFERENCES users(id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_activities_approver FOREIGN KEY (approved_by) REFERENCES users(id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT chk_activities_cost CHECK (estimated_cost >= 0)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 10. expense_requests (Maker)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS expense_requests (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  request_number VARCHAR(30) NOT NULL UNIQUE,
  category_id INT UNSIGNED NOT NULL,
  vendor_id INT UNSIGNED NULL,
  activity_id INT UNSIGNED NULL,
  requested_by INT UNSIGNED NOT NULL,
  title VARCHAR(150) NOT NULL,
  description TEXT,
  amount DECIMAL(12,2) NOT NULL,
  expense_date DATE NOT NULL,
  financial_year VARCHAR(9) NOT NULL,
  is_recurring BOOLEAN NOT NULL DEFAULT FALSE,
  status ENUM('PENDING', 'APPROVED', 'REJECTED', 'PAID', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_exp_req_status_fy (status, financial_year),
  INDEX idx_exp_req_maker (requested_by),
  CONSTRAINT fk_exp_req_category FOREIGN KEY (category_id) REFERENCES expense_categories(id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_exp_req_vendor FOREIGN KEY (vendor_id) REFERENCES vendors(id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_exp_req_activity FOREIGN KEY (activity_id) REFERENCES activities(id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_exp_req_user FOREIGN KEY (requested_by) REFERENCES users(id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_exp_req_amount CHECK (amount > 0)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 11. invoices
--     Stores file paths and metadata only (no binary file content in DB).
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS invoices (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  expense_request_id BIGINT UNSIGNED NOT NULL,
  invoice_number VARCHAR(100) NOT NULL,
  invoice_date DATE NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  file_path VARCHAR(500) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  file_size_bytes INT UNSIGNED NOT NULL,
  uploaded_by INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_invoices_request (expense_request_id),
  CONSTRAINT fk_invoices_request FOREIGN KEY (expense_request_id) REFERENCES expense_requests(id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_invoices_user FOREIGN KEY (uploaded_by) REFERENCES users(id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 12. expense_approvals (Checker)
--     One authoritative approval/rejection record per expense_request.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS expense_approvals (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  expense_request_id BIGINT UNSIGNED NOT NULL UNIQUE,
  checker_id INT UNSIGNED NOT NULL,
  decision ENUM('APPROVED', 'REJECTED') NOT NULL,
  remarks VARCHAR(500),
  decided_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_approvals_request FOREIGN KEY (expense_request_id) REFERENCES expense_requests(id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_approvals_checker FOREIGN KEY (checker_id) REFERENCES users(id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 13. expenses (Actual Paid Expenses)
--     Separated from expense_requests/approvals so pending/rejected requests
--     are never counted as actual paid expenses.
--     Structured for 6-year YoY reporting and AI time-series prediction.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS expenses (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  expense_request_id BIGINT UNSIGNED NOT NULL UNIQUE,
  category_id INT UNSIGNED NOT NULL,
  vendor_id INT UNSIGNED NULL,
  activity_id INT UNSIGNED NULL,
  paid_by INT UNSIGNED NOT NULL,
  amount_paid DECIMAL(12,2) NOT NULL,
  payment_date DATE NOT NULL,
  expense_year SMALLINT UNSIGNED NOT NULL,
  expense_month TINYINT UNSIGNED NOT NULL,
  financial_year VARCHAR(9) NOT NULL,
  payment_mode ENUM('BANK_TRANSFER', 'UPI', 'CHEQUE', 'CASH', 'CARD') NOT NULL,
  payment_reference VARCHAR(100),
  is_recurring BOOLEAN NOT NULL DEFAULT FALSE,
  remarks VARCHAR(255),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_expenses_fy_cat (financial_year, category_id),
  INDEX idx_expenses_year_month (expense_year, expense_month),
  INDEX idx_expenses_payment_date (payment_date),
  CONSTRAINT fk_expenses_request FOREIGN KEY (expense_request_id) REFERENCES expense_requests(id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_expenses_category FOREIGN KEY (category_id) REFERENCES expense_categories(id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_expenses_vendor FOREIGN KEY (vendor_id) REFERENCES vendors(id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_expenses_activity FOREIGN KEY (activity_id) REFERENCES activities(id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_expenses_user FOREIGN KEY (paid_by) REFERENCES users(id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_expenses_amount CHECK (amount_paid > 0),
  CONSTRAINT chk_expenses_month CHECK (expense_month BETWEEN 1 AND 12)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 14. budgets
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS budgets (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  financial_year VARCHAR(9) NOT NULL,
  category_id INT UNSIGNED NULL,
  allocated_amount DECIMAL(12,2) NOT NULL,
  created_by INT UNSIGNED NOT NULL,
  notes VARCHAR(255),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_budgets_fy_category (financial_year, category_id),
  CONSTRAINT fk_budgets_category FOREIGN KEY (category_id) REFERENCES expense_categories(id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_budgets_user FOREIGN KEY (created_by) REFERENCES users(id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_budgets_amount CHECK (allocated_amount >= 0)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 15. expense_predictions (AI Service Outputs)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS expense_predictions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  category_id INT UNSIGNED NULL,
  target_year SMALLINT UNSIGNED NOT NULL,
  target_month TINYINT UNSIGNED NOT NULL,
  financial_year VARCHAR(9) NOT NULL,
  predicted_amount DECIMAL(12,2) NOT NULL,
  confidence_lower DECIMAL(12,2) NULL,
  confidence_upper DECIMAL(12,2) NULL,
  model_name VARCHAR(100) NOT NULL,
  model_version VARCHAR(50) NOT NULL,
  generated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_predictions_fy_period (financial_year, target_year, target_month),
  CONSTRAINT fk_predictions_category FOREIGN KEY (category_id) REFERENCES expense_categories(id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT chk_predictions_month CHECK (target_month BETWEEN 1 AND 12),
  CONSTRAINT chk_predictions_amount CHECK (predicted_amount >= 0)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 16. audit_logs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id BIGINT UNSIGNED NOT NULL,
  old_values JSON NULL,
  new_values JSON NULL,
  ip_address VARCHAR(45) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_entity (entity_type, entity_id),
  INDEX idx_audit_user_date (user_id, created_at),
  CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users(id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

-- ============================================================================
-- DATABASE INTEGRITY TRIGGERS
-- ============================================================================
DELIMITER $$

-- Prevent a Maker from approving/rejecting their own expense request
DROP TRIGGER IF EXISTS trg_prevent_self_approval $$
CREATE TRIGGER trg_prevent_self_approval
BEFORE INSERT ON expense_approvals
FOR EACH ROW
BEGIN
  DECLARE v_maker_id INT UNSIGNED;
  SELECT requested_by INTO v_maker_id
  FROM expense_requests
  WHERE id = NEW.expense_request_id;

  IF v_maker_id = NEW.checker_id THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Maker cannot approve or reject their own expense request.';
  END IF;
END $$

-- Prevent recording an expense payment unless the request was approved
DROP TRIGGER IF EXISTS trg_require_approved_expense $$
CREATE TRIGGER trg_require_approved_expense
BEFORE INSERT ON expenses
FOR EACH ROW
BEGIN
  DECLARE v_decision VARCHAR(20);
  SELECT decision INTO v_decision
  FROM expense_approvals
  WHERE expense_request_id = NEW.expense_request_id;

  IF v_decision IS NULL OR v_decision <> 'APPROVED' THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Only APPROVED expense requests can be recorded as actual paid expenses.';
  END IF;
END $$

DELIMITER ;

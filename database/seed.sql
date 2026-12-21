-- ============================================================================
-- Society Financial Management System with AI-Based Future Expense Prediction
-- Phase 2: Fictional Sample Seed Data
-- ============================================================================
-- NOTE: All passwords below are placeholder bcrypt-format hashes for testing.
--       Never store real passwords or secrets in SQL files.
-- ============================================================================

USE society_financial_db;

-- 1. Roles
INSERT INTO roles (id, name, description) VALUES
  (1, 'ADMIN', 'Society Chairperson / System Administrator'),
  (2, 'TREASURER', 'Society Treasurer managing collections and payments'),
  (3, 'COMMITTEE_MEMBER', 'Managing Committee Checker for expense approvals'),
  (4, 'RESIDENT', 'Society flat owner or tenant');

-- 2. Users (fictional accounts with placeholder password hashes)
INSERT INTO users (id, role_id, full_name, email, phone, password_hash, is_active) VALUES
  (1, 1, 'Aarav Kulkarni', 'aarav.admin@example.local', '9800000001', '$2b$10$PlaceholderHashOnlyNotRealPassword000000000000000001', TRUE),
  (2, 2, 'Meera Deshmukh', 'meera.treasurer@example.local', '9800000002', '$2b$10$PlaceholderHashOnlyNotRealPassword000000000000000002', TRUE),
  (3, 3, 'Rohan Joshi', 'rohan.checker@example.local', '9800000003', '$2b$10$PlaceholderHashOnlyNotRealPassword000000000000000003', TRUE),
  (4, 4, 'Priya Nair', 'priya.resident@example.local', '9800000004', '$2b$10$PlaceholderHashOnlyNotRealPassword000000000000000004', TRUE),
  (5, 4, 'Vikram Patel', 'vikram.resident@example.local', '9800000005', '$2b$10$PlaceholderHashOnlyNotRealPassword000000000000000005', TRUE);

-- 3. Flats
INSERT INTO flats (id, wing, flat_number, floor_number, flat_type, area_sqft, monthly_maintenance_base, occupancy_status) VALUES
  (1, 'A', '101', 1, '2BHK', 950.00, 2500.00, 'OCCUPIED_OWNER'),
  (2, 'A', '102', 1, '3BHK', 1250.00, 3200.00, 'OCCUPIED_OWNER'),
  (3, 'A', '201', 2, '2BHK', 950.00, 2500.00, 'OCCUPIED_TENANT'),
  (4, 'B', '101', 1, '2BHK', 960.00, 2500.00, 'OCCUPIED_OWNER'),
  (5, 'B', '202', 2, '3BHK', 1280.00, 3200.00, 'VACANT');

-- 4. Families
INSERT INTO families (id, flat_id, user_id, head_name, phone, email, member_count, resident_type, move_in_date, is_active) VALUES
  (1, 1, 4, 'Priya Nair', '9800000004', 'priya.resident@example.local', 4, 'OWNER', '2021-04-15', TRUE),
  (2, 2, 5, 'Vikram Patel', '9800000005', 'vikram.resident@example.local', 3, 'OWNER', '2022-06-01', TRUE),
  (3, 3, NULL, 'Sneha Verma', '9800000006', 'sneha.verma@example.local', 2, 'TENANT', '2024-08-10', TRUE),
  (4, 4, NULL, 'Karan Malhotra', '9800000007', 'karan.malhotra@example.local', 5, 'OWNER', '2020-01-20', TRUE);

-- 5. Maintenance Dues (April 2026 - FY 2026-2027, due on 10th)
INSERT INTO maintenance_dues (id, family_id, flat_id, billing_year, billing_month, financial_year, base_amount, late_fee, paid_amount, due_date, status) VALUES
  (1, 1, 1, 2026, 4, '2026-2027', 2500.00, 0.00, 2500.00, '2026-04-10', 'PAID'),
  (2, 2, 2, 2026, 4, '2026-2027', 3200.00, 100.00, 3300.00, '2026-04-10', 'PAID'),
  (3, 3, 3, 2026, 4, '2026-2027', 2500.00, 100.00, 1500.00, '2026-04-10', 'PARTIAL'),
  (4, 4, 4, 2026, 4, '2026-2027', 2500.00, 100.00, 0.00, '2026-04-10', 'OVERDUE');

-- 6. Maintenance Payments (shows on-time, late with INR 100 fee, and partial payment)
INSERT INTO maintenance_payments (id, due_id, family_id, amount_paid, payment_date, payment_mode, reference_number, is_late_payment, late_fee_included, recorded_by, remarks) VALUES
  (1, 1, 1, 2500.00, '2026-04-08 11:20:00', 'UPI', 'UPI-20260408-001', FALSE, 0.00, 2, 'Paid before 10th due date'),
  (2, 2, 2, 3300.00, '2026-04-14 16:45:00', 'BANK_TRANSFER', 'NEFT-20260414-002', TRUE, 100.00, 2, 'Paid after 10th with INR 100 late fee'),
  (3, 3, 3, 1500.00, '2026-04-15 10:10:00', 'UPI', 'UPI-20260415-003', TRUE, 100.00, 2, 'Partial payment; balance INR 1100 remaining');

-- 7. Expense Categories
INSERT INTO expense_categories (id, name, description, is_active) VALUES
  (1, 'Electricity & Water', 'Common area electricity, pump power, and municipal water charges', TRUE),
  (2, 'Security Services', '24x7 security agency monthly contract', TRUE),
  (3, 'Lift & Generator Maintenance', 'AMC and servicing for elevators and backup DG set', TRUE),
  (4, 'Housekeeping & Sanitation', 'Daily cleaning, garbage disposal, and pest control', TRUE),
  (5, 'Repairs & Civil Work', 'Plumbing, painting, waterproofing, and structural repairs', TRUE),
  (6, 'Society Events & Activities', 'Cultural festivals, AGM, and community welfare events', TRUE);

-- 8. Vendors
INSERT INTO vendors (id, name, service_type, contact_person, phone, email, gst_number, is_recurring, recurring_cycle, default_amount, is_active) VALUES
  (1, 'MSEDCL Common Meter', 'Electricity', 'Billing Desk', '1800000101', 'billing@msedcl.example.local', NULL, TRUE, 'MONTHLY', 18500.00, TRUE),
  (2, 'ShieldGuard Security Pvt Ltd', 'Security', 'Suresh Pawar', '9811110001', 'accounts@shieldguard.example.local', '27ABCDE1234F1Z5', TRUE, 'MONTHLY', 32000.00, TRUE),
  (3, 'Apex Elevators India', 'Lift AMC', 'Nikhil Rao', '9811110002', 'service@apexelevators.example.local', '27FGHIJ5678K1Z2', TRUE, 'QUARTERLY', 15000.00, TRUE),
  (4, 'CleanSweep Facility Services', 'Housekeeping', 'Anita More', '9811110003', 'billing@cleansweep.example.local', '27KLMNO9012P1Z8', TRUE, 'MONTHLY', 14000.00, TRUE),
  (5, 'BuildCare Civil Contractors', 'Civil Repairs', 'Ramesh Shinde', '9811110004', 'ramesh@buildcare.example.local', '27PQRST3456U1Z1', FALSE, 'NONE', NULL, TRUE);

-- 9. Activities (both cost-related and non-cost-related)
INSERT INTO activities (id, title, description, activity_date, financial_year, is_cost_related, estimated_cost, status, created_by) VALUES
  (1, 'Annual General Body Meeting (AGM)', 'Yearly society review meeting in clubhouse (no external cost)', '2026-05-17', '2026-2027', FALSE, 0.00, 'PLANNED', 1),
  (2, 'Monsoon Terrace Waterproofing Drive', 'Pre-monsoon waterproofing and drain cleaning', '2026-05-24', '2026-2027', TRUE, 25000.00, 'PLANNED', 1);

-- 10. Expense Requests (6 years of historical paid requests + current pending/rejected for testing)
INSERT INTO expense_requests (id, request_number, category_id, vendor_id, activity_id, requested_by, title, description, amount, expense_date, financial_year, is_recurring, status) VALUES
  (1,  'REQ-2021-001', 1, 1, NULL, 2, 'Common Electricity FY21-22', 'Annualized sample common electricity', 180000.00, '2021-08-15', '2021-2022', TRUE, 'PAID'),
  (2,  'REQ-2022-001', 1, 1, NULL, 2, 'Common Electricity FY22-23', 'Annualized sample common electricity', 195000.00, '2022-08-15', '2022-2023', TRUE, 'PAID'),
  (3,  'REQ-2023-001', 2, 2, NULL, 2, 'Security Contract FY23-24', 'Annualized sample security charges', 340000.00, '2023-09-10', '2023-2024', TRUE, 'PAID'),
  (4,  'REQ-2024-001', 3, 3, NULL, 2, 'Lift AMC FY24-25', 'Annualized lift maintenance', 56000.00, '2024-10-05', '2024-2025', TRUE, 'PAID'),
  (5,  'REQ-2025-001', 4, 4, NULL, 2, 'Housekeeping FY25-26', 'Annualized housekeeping services', 162000.00, '2025-11-12', '2025-2026', TRUE, 'PAID'),
  (6,  'REQ-2026-001', 2, 2, NULL, 2, 'April 2026 Security Bill', 'Monthly security guard invoice', 32000.00, '2026-04-05', '2026-2027', TRUE, 'PAID'),
  (7,  'REQ-2026-002', 5, 5, 2,    2, 'Terrace Waterproofing Advance', 'Advance for monsoon waterproofing', 25000.00, '2026-04-18', '2026-2027', FALSE, 'APPROVED'),
  (8,  'REQ-2026-003', 1, 1, NULL, 2, 'April 2026 Common Electricity', 'Pending checker review', 18900.00, '2026-04-19', '2026-2027', TRUE, 'PENDING'),
  (9,  'REQ-2026-004', 6, NULL, NULL, 2, 'Unapproved Decoration Request', 'Rejected due to missing quote', 12000.00, '2026-04-20', '2026-2027', FALSE, 'REJECTED');

-- 11. Invoices (file metadata & paths only)
INSERT INTO invoices (id, expense_request_id, invoice_number, invoice_date, file_name, file_path, mime_type, file_size_bytes, uploaded_by) VALUES
  (1, 6, 'SG-2026-0405', '2026-04-05', 'shieldguard_apr2026.pdf', '/uploads/invoices/2026-2027/shieldguard_apr2026.pdf', 'application/pdf', 245120, 2),
  (2, 7, 'BC-2026-0418', '2026-04-18', 'buildcare_quote_apr2026.pdf', '/uploads/invoices/2026-2027/buildcare_quote_apr2026.pdf', 'application/pdf', 312400, 2),
  (3, 8, 'MSEDCL-2026-04', '2026-04-19', 'msedcl_apr2026.pdf', '/uploads/invoices/2026-2027/msedcl_apr2026.pdf', 'application/pdf', 189000, 2);

-- 12. Expense Approvals (Checker id=3 is different from Maker id=2)
INSERT INTO expense_approvals (id, expense_request_id, checker_id, decision, remarks, decided_at) VALUES
  (1, 1, 3, 'APPROVED', 'Verified annual electricity bill', '2021-08-16 10:00:00'),
  (2, 2, 3, 'APPROVED', 'Verified annual electricity bill', '2022-08-16 10:00:00'),
  (3, 3, 3, 'APPROVED', 'Verified security contract', '2023-09-11 10:00:00'),
  (4, 4, 3, 'APPROVED', 'Verified lift AMC', '2024-10-06 10:00:00'),
  (5, 5, 3, 'APPROVED', 'Verified housekeeping contract', '2025-11-13 10:00:00'),
  (6, 6, 3, 'APPROVED', 'Approved April 2026 security payment', '2026-04-06 11:00:00'),
  (7, 7, 3, 'APPROVED', 'Approved for payment; not yet paid', '2026-04-19 09:30:00'),
  (8, 9, 3, 'REJECTED', 'Rejected: vendor quotation missing', '2026-04-20 15:00:00');

-- 13. Expenses (Only PAID, APPROVED requests are recorded here)
INSERT INTO expenses (id, expense_request_id, category_id, vendor_id, activity_id, paid_by, amount_paid, payment_date, expense_year, expense_month, financial_year, payment_mode, payment_reference, is_recurring, remarks) VALUES
  (1, 1, 1, 1, NULL, 2, 180000.00, '2021-08-20', 2021, 8,  '2021-2022', 'BANK_TRANSFER', 'UTR-20210820-01', TRUE, 'FY 2021-2022 electricity'),
  (2, 2, 1, 1, NULL, 2, 195000.00, '2022-08-20', 2022, 8,  '2022-2023', 'BANK_TRANSFER', 'UTR-20220820-01', TRUE, 'FY 2022-2023 electricity'),
  (3, 3, 2, 2, NULL, 2, 340000.00, '2023-09-15', 2023, 9,  '2023-2024', 'BANK_TRANSFER', 'UTR-20230915-01', TRUE, 'FY 2023-2024 security'),
  (4, 4, 3, 3, NULL, 2,  56000.00, '2024-10-10', 2024, 10, '2024-2025', 'BANK_TRANSFER', 'UTR-20241010-01', TRUE, 'FY 2024-2025 lift AMC'),
  (5, 5, 4, 4, NULL, 2, 162000.00, '2025-11-18', 2025, 11, '2025-2026', 'BANK_TRANSFER', 'UTR-20251118-01', TRUE, 'FY 2025-2026 housekeeping'),
  (6, 6, 2, 2, NULL, 2,  32000.00, '2026-04-07', 2026, 4,  '2026-2027', 'BANK_TRANSFER', 'UTR-20260407-01', TRUE, 'April 2026 security paid');

-- 14. Budgets (FY 2026-2027)
INSERT INTO budgets (id, financial_year, category_id, allocated_amount, created_by, notes) VALUES
  (1, '2026-2027', 1, 240000.00, 1, 'Annual electricity & water budget'),
  (2, '2026-2027', 2, 384000.00, 1, 'Annual security budget'),
  (3, '2026-2027', 3,  65000.00, 1, 'Lift & DG AMC budget'),
  (4, '2026-2027', 4, 175000.00, 1, 'Housekeeping budget');

-- 15. Expense Predictions (Sample placeholder AI forecast for May 2026)
INSERT INTO expense_predictions (id, category_id, target_year, target_month, financial_year, predicted_amount, confidence_lower, confidence_upper, model_name, model_version, generated_at) VALUES
  (1, 1, 2026, 5, '2026-2027', 19450.00, 18200.00, 20700.00, 'LinearRegressionBaseline', 'v0.1', '2026-04-21 10:00:00'),
  (2, 2, 2026, 5, '2026-2027', 32000.00, 31500.00, 32500.00, 'LinearRegressionBaseline', 'v0.1', '2026-04-21 10:00:00');

-- 16. Audit Logs
INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, old_values, new_values, ip_address) VALUES
  (1, 2, 'MAINTENANCE_PAYMENT_RECORDED', 'maintenance_payments', 1, NULL, '{"due_id": 1, "amount_paid": 2500.00}', '127.0.0.1'),
  (2, 3, 'EXPENSE_REQUEST_APPROVED', 'expense_approvals', 6, '{"status": "PENDING"}', '{"status": "APPROVED", "checker_id": 3}', '127.0.0.1'),
  (3, 2, 'EXPENSE_PAID', 'expenses', 6, '{"status": "APPROVED"}', '{"status": "PAID", "amount_paid": 32000.00}', '127.0.0.1');

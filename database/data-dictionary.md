# Data Dictionary

Database: `society_financial_db` (MySQL 8+ / InnoDB, `utf8mb4_unicode_ci`)

---

## 1. `roles`
Defines system access roles.
- `id` (`INT UNSIGNED`, **PK**): Unique role identifier.
- `name` (`VARCHAR(50)`, **UNIQUE**): Role code (`ADMIN`, `TREASURER`, `COMMITTEE_MEMBER`, `RESIDENT`).
- `description` (`VARCHAR(255)`): Human-readable role summary.
- `created_at`, `updated_at` (`TIMESTAMP`): Audit timestamps.

## 2. `users`
Stores authenticated system users. Passwords are stored only as hashes.
- `id` (`INT UNSIGNED`, **PK**): Unique user identifier.
- `role_id` (`INT UNSIGNED`, **FK → `roles.id`**): Assigned role.
- `full_name` (`VARCHAR(100)`): User's full name.
- `email` (`VARCHAR(150)`, **UNIQUE**): Login email address.
- `phone` (`VARCHAR(20)`): Contact number.
- `password_hash` (`VARCHAR(255)`): Bcrypt/Argon2 password hash (never plain text).
- `is_active` (`BOOLEAN`): Account active flag.
- `last_login_at` (`DATETIME`): Timestamp of last login.

## 3. `flats`
Master list of residential/commercial units in the society.
- `id` (`INT UNSIGNED`, **PK**): Unique flat identifier.
- `wing` (`VARCHAR(10)`): Building wing/block (e.g., `A`, `B`).
- `flat_number` (`VARCHAR(20)`): Unit number (e.g., `101`). Unique with `wing`.
- `floor_number` (`INT`): Floor level.
- `flat_type` (`ENUM`): `1BHK`, `2BHK`, `3BHK`, `4BHK`, `SHOP`.
- `area_sqft` (`DECIMAL(8,2)`): Carpet/built-up area.
- `monthly_maintenance_base` (`DECIMAL(12,2)`): Standard monthly maintenance charge.
- `occupancy_status` (`ENUM`): `OCCUPIED_OWNER`, `OCCUPIED_TENANT`, `VACANT`.

## 4. `families`
Stores resident family details linked to a flat and optionally a user login.
- `id` (`INT UNSIGNED`, **PK**): Unique family identifier.
- `flat_id` (`INT UNSIGNED`, **FK → `flats.id`**): Occupied flat.
- `user_id` (`INT UNSIGNED`, **FK → `users.id`**, **UNIQUE**, nullable): Optional portal login.
- `head_name` (`VARCHAR(100)`): Name of family head.
- `phone` (`VARCHAR(20)`), `email` (`VARCHAR(150)`): Contact details.
- `member_count` (`INT UNSIGNED`): Number of residents in the family.
- `resident_type` (`ENUM`): `OWNER` or `TENANT`.
- `move_in_date`, `move_out_date` (`DATE`): Occupancy period.
- `is_active` (`BOOLEAN`): Whether the family currently resides in the flat.

## 5. `maintenance_dues`
Monthly maintenance bills generated per family.
- `id` (`BIGINT UNSIGNED`, **PK**): Unique due record ID.
- `family_id` (`INT UNSIGNED`, **FK → `families.id`**): Billed family.
- `flat_id` (`INT UNSIGNED`, **FK → `flats.id`**): Billed flat.
- `billing_year` (`SMALLINT UNSIGNED`), `billing_month` (`TINYINT UNSIGNED`): Calendar billing period. Unique per `(family_id, billing_year, billing_month)`.
- `financial_year` (`VARCHAR(9)`): April–March FY label (e.g., `2026-2027`).
- `base_amount` (`DECIMAL(12,2)`): Monthly maintenance charge.
- `late_fee` (`DECIMAL(12,2)`): `0.00` or `100.00` (applied only for delayed payment past the 10th).
- `paid_amount` (`DECIMAL(12,2)`): Total amount paid so far.
- `total_due` (`DECIMAL(12,2)`, **GENERATED**): `base_amount + late_fee`.
- `outstanding_amount` (`DECIMAL(12,2)`, **GENERATED**): `base_amount + late_fee - paid_amount`.
- `due_date` (`DATE`): Always the 10th of the billing month (`DAY(due_date) = 10`).
- `status` (`ENUM`): `PENDING`, `PARTIAL`, `PAID`, `OVERDUE`.

## 6. `maintenance_payments`
Individual payment transactions against `maintenance_dues` (supports partial payments).
- `id` (`BIGINT UNSIGNED`, **PK**): Unique payment ID.
- `due_id` (`BIGINT UNSIGNED`, **FK → `maintenance_dues.id`**): Target monthly due.
- `family_id` (`INT UNSIGNED`, **FK → `families.id`**): Paying family.
- `amount_paid` (`DECIMAL(12,2)`): Amount paid in this transaction (`> 0`).
- `payment_date` (`DATETIME`): Exact date and time of payment.
- `payment_mode` (`ENUM`): `UPI`, `BANK_TRANSFER`, `CASH`, `CHEQUE`, `CARD`.
- `reference_number` (`VARCHAR(100)`): Transaction/cheque reference.
- `is_late_payment` (`BOOLEAN`): True if paid after the 10th due date.
- `late_fee_included` (`DECIMAL(12,2)`): `0.00` or `100.00`.
- `recorded_by` (`INT UNSIGNED`, **FK → `users.id`**): Treasurer/Admin who recorded it.

## 7. `expense_categories`
Standardized categories for budgeting, reporting, and AI forecasting.
- `id` (`INT UNSIGNED`, **PK**): Category ID.
- `name` (`VARCHAR(100)`, **UNIQUE**): Category name.
- `description` (`VARCHAR(255)`): Category scope.
- `is_active` (`BOOLEAN`): Active flag.

## 8. `vendors`
Service providers and recurring payment payees.
- `id` (`INT UNSIGNED`, **PK**): Vendor ID.
- `name` (`VARCHAR(150)`): Vendor/company name.
- `service_type` (`VARCHAR(100)`): Type of service (e.g., Security, Electricity).
- `contact_person`, `phone`, `email`, `gst_number`: Vendor contact & tax info.
- `is_recurring` (`BOOLEAN`), `recurring_cycle` (`ENUM`): `NONE`, `MONTHLY`, `QUARTERLY`, `YEARLY`.
- `default_amount` (`DECIMAL(12,2)`): Typical recurring bill amount.

## 9. `activities`
Tracks both cost-related and non-cost-related society events/drives.
- `id` (`INT UNSIGNED`, **PK**): Activity ID.
- `title`, `description`: Event details.
- `activity_date` (`DATE`), `financial_year` (`VARCHAR(9)`): Scheduling & FY grouping.
- `is_cost_related` (`BOOLEAN`): Distinguishes paid events from free meetings/drives.
- `estimated_cost` (`DECIMAL(12,2)`): Planned budget (`0.00` for non-cost activities).
- `status` (`ENUM`): `PLANNED`, `ONGOING`, `COMPLETED`, `CANCELLED`.
- `created_by` (`INT UNSIGNED`, **FK → `users.id`**): Creator.

## 10. `expense_requests`
Maker step in the Maker-Checker workflow.
- `id` (`BIGINT UNSIGNED`, **PK**): Request ID.
- `request_number` (`VARCHAR(30)`, **UNIQUE**): Human-readable code (e.g., `REQ-2026-001`).
- `category_id` (`INT UNSIGNED`, **FK → `expense_categories.id`**): Expense category.
- `vendor_id` (`INT UNSIGNED`, **FK → `vendors.id`**, nullable): Optional vendor.
- `activity_id` (`INT UNSIGNED`, **FK → `activities.id`**, nullable): Optional activity.
- `requested_by` (`INT UNSIGNED`, **FK → `users.id`**): **Maker** user ID.
- `title`, `description`, `amount` (`DECIMAL(12,2)`): Expense details.
- `expense_date` (`DATE`), `financial_year` (`VARCHAR(9)`): Date and FY.
- `is_recurring` (`BOOLEAN`): Recurring expense flag.
- `status` (`ENUM`): `PENDING`, `APPROVED`, `REJECTED`, `PAID`, `CANCELLED`.

## 11. `invoices`
Stores invoice file paths and metadata (never binary file blobs).
- `id` (`BIGINT UNSIGNED`, **PK**): Invoice ID.
- `expense_request_id` (`BIGINT UNSIGNED`, **FK → `expense_requests.id`**): Linked request.
- `invoice_number` (`VARCHAR(100)`), `invoice_date` (`DATE`): Vendor invoice metadata.
- `file_name` (`VARCHAR(255)`), `file_path` (`VARCHAR(500)`): Storage path.
- `mime_type` (`VARCHAR(100)`), `file_size_bytes` (`INT UNSIGNED`): File metadata.
- `uploaded_by` (`INT UNSIGNED`, **FK → `users.id`**): Uploader.

## 12. `expense_approvals`
Checker step in the Maker-Checker workflow. Trigger `trg_prevent_self_approval` blocks `checker_id = requested_by`.
- `id` (`BIGINT UNSIGNED`, **PK**): Approval ID.
- `expense_request_id` (`BIGINT UNSIGNED`, **FK → `expense_requests.id`**, **UNIQUE**): Approved/rejected request.
- `checker_id` (`INT UNSIGNED`, **FK → `users.id`**): **Checker** user ID.
- `decision` (`ENUM`): `APPROVED` or `REJECTED`.
- `remarks` (`VARCHAR(500)`), `decided_at` (`DATETIME`): Review notes and timestamp.

## 13. `expenses`
Actual disbursed/paid expenses. Trigger `trg_require_approved_expense` ensures only `APPROVED` requests can be inserted here. Used for 6-year YoY reports and AI training.
- `id` (`BIGINT UNSIGNED`, **PK**): Expense ID.
- `expense_request_id` (`BIGINT UNSIGNED`, **FK → `expense_requests.id`**, **UNIQUE**): Source approved request.
- `category_id` (`INT UNSIGNED`, **FK → `expense_categories.id`**): Category for aggregation.
- `vendor_id` (`INT UNSIGNED`, **FK → `vendors.id`**, nullable): Payee vendor.
- `activity_id` (`INT UNSIGNED`, **FK → `activities.id`**, nullable): Linked activity.
- `paid_by` (`INT UNSIGNED`, **FK → `users.id`**): Disbursing user.
- `amount_paid` (`DECIMAL(12,2)`): Actual paid amount.
- `payment_date` (`DATE`), `expense_year` (`SMALLINT UNSIGNED`), `expense_month` (`TINYINT UNSIGNED`), `financial_year` (`VARCHAR(9)`): Time-series dimensions.
- `payment_mode` (`ENUM`), `payment_reference` (`VARCHAR(100)`): Payment details.
- `is_recurring` (`BOOLEAN`): Helps AI separate fixed vs. ad-hoc costs.

## 14. `budgets`
Annual category budget allocations per April–March financial year.
- `id` (`INT UNSIGNED`, **PK**): Budget ID.
- `financial_year` (`VARCHAR(9)`), `category_id` (`INT UNSIGNED`, **FK → `expense_categories.id`**): Unique per FY + category.
- `allocated_amount` (`DECIMAL(12,2)`): Planned budget.
- `created_by` (`INT UNSIGNED`, **FK → `users.id`**): Creator.

## 15. `expense_predictions`
Stores future expense forecasts generated by the FastAPI AI service.
- `id` (`BIGINT UNSIGNED`, **PK**): Prediction ID.
- `category_id` (`INT UNSIGNED`, **FK → `expense_categories.id`**, nullable): Category (`NULL` = total society forecast).
- `target_year`, `target_month`, `financial_year`: Forecast period.
- `predicted_amount`, `confidence_lower`, `confidence_upper` (`DECIMAL(12,2)`): Forecast values.
- `model_name`, `model_version`, `generated_at`: Model lineage metadata.

## 16. `audit_logs`
Immutable audit trail for financial and approval actions.
- `id` (`BIGINT UNSIGNED`, **PK**): Log ID.
- `user_id` (`INT UNSIGNED`, **FK → `users.id`**, nullable): Acting user.
- `action` (`VARCHAR(100)`): Event name (e.g., `EXPENSE_APPROVED`).
- `entity_type` (`VARCHAR(50)`), `entity_id` (`BIGINT UNSIGNED`): Target table and row ID.
- `old_values`, `new_values` (`JSON`): Before/after snapshots.
- `ip_address` (`VARCHAR(45)`), `created_at` (`TIMESTAMP`): Client IP and timestamp.

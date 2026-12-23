# Database Documentation

## 1. Overview
- **Engine:** MySQL (`society_financial_db`)
- **Schema Objects:** `20` tables, `32` foreign key constraints, `2` `BEFORE INSERT` triggers.
- **Schema Sources:**
  - [database/schema.sql](file:///Users/rathodjairam/society%20financial%20management%20system/society-financial-management/database/schema.sql)
  - [database/migrations/phase5_2_up.sql](file:///Users/rathodjairam/society%20financial%20management%20system/society-financial-management/database/migrations/phase5_2_up.sql)
  - [database/migrations/phase7_2_up.sql](file:///Users/rathodjairam/society%20financial%20management%20system/society-financial-management/database/migrations/phase7_2_up.sql)
  - [database/data-dictionary.md](file:///Users/rathodjairam/society%20financial%20management%20system/society-financial-management/database/data-dictionary.md)

## 2. Tables by Domain
- **Identity & Governance:** `roles`, `users`, `audit_logs`
- **Society & Residents:** `flats`, `families`
- **Maintenance Billing:** `maintenance_dues`, `maintenance_payments`
- **Expenses & Vendors:** `expense_categories`, `vendors`, `expense_requests`, `invoices`, `expense_approvals`, `expenses`
- **Activities & Budgets:** `activities`, `budgets`
- **AI & Model Evaluation:** `expense_predictions`, `ai_model_evaluations`
- **Notifications & Announcements:** `notifications`, `announcements`, `notification_preferences`

## 3. Database-Level Integrity Controls
- `trg_prevent_self_approval` (`BEFORE INSERT` on `expense_approvals`): Rejects approval/rejection if `checker_id = expense_requests.requested_by`.
- `trg_require_approved_expense` (`BEFORE INSERT` on `expenses`): Ensures paid expense records tied to a request reference an `APPROVED` request.
- `notifications.idempotency_key` (`UNIQUE`): Prevents duplicate notification and reminder rows.
- Parameterized SQL (`?` placeholders) via `mysql2/promise` pool across all models.

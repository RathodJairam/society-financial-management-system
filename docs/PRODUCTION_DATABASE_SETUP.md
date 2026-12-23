# Production Database Setup Guide

**Project:** Society Financial Management System with AI-Based Future Expense Prediction  
**Database Engine:** MySQL 8 (Recommended Managed Hosting: **Aiven for MySQL**)  
**Phase:** 10.2 – Production Database Setup & Preparation

---

## 1. Current Schema & Migration Audit

Inspecting `database/schema.sql` and `database/migrations/` confirms the database consists of **21 tables**, **33 foreign keys**, **99 index entries**, and **2 triggers**:

| Step | File | Objects Created / Altered | Idempotent on Re-Run? |
|---|---|---|---|
| **1** | `database/schema.sql` | Creates `society_financial_db`, **16 base tables**, and **2 triggers** (`trg_prevent_self_approval`, `trg_require_approved_expense`) | **Yes** (`CREATE DATABASE/TABLE IF NOT EXISTS`, `DROP TRIGGER IF EXISTS`) |
| **2** | `database/migrations/phase5_2_up.sql` | Alters `expense_predictions` (adds `run_id`, `horizon_months`, `historical_avg_amount`, `data_points_used`, `confidence_level`, `notes`, index, check constraints) + creates `ai_model_evaluations` | **No** (`ALTER TABLE ... ADD COLUMN/INDEX/CONSTRAINT` fails if run twice) |
| **3** | `database/migrations/phase7_2_up.sql` | Creates `notifications`, `announcements`, `notification_preferences` | **Yes** (`CREATE TABLE IF NOT EXISTS`) |
| **4** | `database/migrations/phase9_4_up.sql` | Creates `documents` | **Yes** (`CREATE TABLE IF NOT EXISTS`) |
| **5** | `database/migrations/phase9_7_up.sql` | Creates `idx_payments_payment_date` on `maintenance_payments (payment_date)` | **No** (MySQL 8 `CREATE INDEX` fails with duplicate key name if run twice) |

> **Important:** Run `schema.sql` and the 4 `*_up.sql` files **once in exact order (1 → 5)** on a fresh database. Do not re-run `phase5_2_up.sql` or `phase9_7_up.sql` on an already-migrated database.

---

## 2. Creating the Production Database & Restricted User

1. Provision a **MySQL 8** service on **Aiven** (or Railway MySQL) with **TLS required**.
2. Using the admin user (e.g., `avnadmin`), create the database and a **least-privilege application user** (`society_app`) scoped strictly to `society_financial_db`:

```sql
CREATE DATABASE IF NOT EXISTS society_financial_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- Replace placeholder password before running; never commit credentials
CREATE USER IF NOT EXISTS 'society_app'@'%' IDENTIFIED BY '<STRONG_RANDOM_PASSWORD>';

-- Runtime DML privileges only (omit DROP, ALTER, CREATE, TRIGGER for runtime user)
GRANT SELECT, INSERT, UPDATE, DELETE ON society_financial_db.* TO 'society_app'@'%';
FLUSH PRIVILEGES;
```

> **Note:** Run `schema.sql` and migrations with the admin/migration user (`avnadmin`), and configure the Node.js backend (`DB_USER`) to use the restricted `society_app` runtime account.

---

## 3. Exact Migration Execution Order

Execute from the repository root against your managed MySQL host using TLS:

```bash
mysql -h <DB_HOST> -P <DB_PORT> -u <ADMIN_DB_USER> -p --ssl-mode=REQUIRED < database/schema.sql
mysql -h <DB_HOST> -P <DB_PORT> -u <ADMIN_DB_USER> -p --ssl-mode=REQUIRED society_financial_db < database/migrations/phase5_2_up.sql
mysql -h <DB_HOST> -P <DB_PORT> -u <ADMIN_DB_USER> -p --ssl-mode=REQUIRED society_financial_db < database/migrations/phase7_2_up.sql
mysql -h <DB_HOST> -P <DB_PORT> -u <ADMIN_DB_USER> -p --ssl-mode=REQUIRED society_financial_db < database/migrations/phase9_4_up.sql
mysql -h <DB_HOST> -P <DB_PORT> -u <ADMIN_DB_USER> -p --ssl-mode=REQUIRED society_financial_db < database/migrations/phase9_7_up.sql
```

Verify post-migration state:
```sql
USE society_financial_db;
SHOW TABLES;    -- Expect 21 tables
SHOW TRIGGERS;  -- Expect trg_prevent_self_approval, trg_require_approved_expense
```

---

## 4. Backend Connection, TLS, Pooling & Timeouts

Configured in `backend/src/config/env.js` and `backend/src/config/db.js`:

| Env Variable | Production Value | Purpose |
|---|---|---|
| `DB_HOST` | Managed MySQL hostname | Host from Aiven/Railway |
| `DB_PORT` | Managed MySQL port | Port from Aiven/Railway |
| `DB_USER` | `society_app` | Restricted runtime user |
| `DB_PASSWORD` | Strong secret | Stored in Render env vars only |
| `DB_NAME` | `society_financial_db` | Target schema |
| `DB_SSL` | `true` | Enables TLS in `mysql2` pool |
| `DB_SSL_REJECT_UNAUTHORIZED` | `true` | Verifies server TLS certificate |
| `DB_CONNECT_TIMEOUT_MS` | `10000` | `10s` TCP/handshake timeout |

- **Pool Settings:** `waitForConnections: true`, `connectionLimit: 10`, `queueLimit: 0`, `enableKeepAlive: true`, `allowPublicKeyRetrieval: false` in `production`.
- **Health & Failure Handling:** `GET /api/health/db` runs `SELECT 1 AS ok` via `checkDbConnection()`; connection/query errors are handled by `errorHandler` without exposing credentials or stack traces in `production`.

---

## 5. Data Integrity & Index Review

- **Foreign Keys (33):** Enforce referential integrity across `users`, `roles`, `flats`, `families`, `maintenance_dues`, `maintenance_payments`, `expense_requests`, `expense_approvals`, `expenses`, `budgets`, `notifications`, `documents`, and `audit_logs`.
- **Unique Constraints:** Prevent duplicate active emails, duplicate monthly dues per family (`uq_due_family_period`), duplicate payment references, duplicate budgets per FY/category, and duplicate notifications (`uq_notifications_idempotency`).
- **Maker-Checker Triggers:**
  - `trg_prevent_self_approval` (`BEFORE INSERT ON expense_approvals`) blocks `maker === checker`.
  - `trg_require_approved_expense` (`BEFORE INSERT ON expenses`) blocks recording paid expenses unless `decision = 'APPROVED'`.
- **Performance Indexes:** Composite indexes on `expenses (financial_year, category_id)`, `maintenance_dues (financial_year, status)`, `notifications (recipient_user_id, is_read, created_at)`, `documents`, and `maintenance_payments (payment_date)`.

---

## 6. Safe Production Database Verification Plan

Never run destructive tests against a live production database. On a **staging/disposable** database (or via `GET /api/health/db` on production):
1. Verify `GET /api/health/db` returns `{"status":"connected"}`.
2. Confirm `SHOW TABLES` = `21` and `SHOW TRIGGERS` = `2`.
3. On staging only, verify FK rejection, `trg_prevent_self_approval` (`SQLSTATE 45000`), `trg_require_approved_expense` (`SQLSTATE 45000`), and transaction `ROLLBACK`.

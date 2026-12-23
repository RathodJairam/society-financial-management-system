# Database Backup and Recovery Guide

**Project:** Society Financial Management System with AI-Based Future Expense Prediction  
**Database:** MySQL 8 (`society_financial_db`)  
**Phase:** 10.2 – Production Database Setup & Preparation

---

## 1. Protecting Financial Records

Financial tables (`maintenance_dues`, `maintenance_payments`, `expense_requests`, `expense_approvals`, `expenses`, `budgets`, `audit_logs`) must be protected against accidental deletion or corruption:
1. **Least-Privilege Runtime User:** `society_app` has `SELECT, INSERT, UPDATE, DELETE` on `society_financial_db.*` only — never `DROP`, `ALTER`, or `SUPER`.
2. **Application & DB Guards:** Maker-Checker triggers (`trg_prevent_self_approval`, `trg_require_approved_expense`) and `ON DELETE RESTRICT` foreign keys prevent orphan financial records.
3. **Never Run Destructive SQL Manually:** Avoid `DROP`, `TRUNCATE`, or un-filtered `DELETE` without a fresh verified backup.

---

## 2. Full Database Backup Procedure

### Managed Provider Backups (Aiven / Railway)
- Enable automatic daily snapshots in the managed MySQL console before going live.

### Manual Logical Backup (`mysqldump`)
Run from a trusted machine with TLS (`--single-transaction` ensures consistent InnoDB financial snapshots without locking tables):

```bash
mysqldump \
  -h <DB_HOST> \
  -P <DB_PORT> \
  -u <ADMIN_DB_USER> \
  -p \
  --ssl-mode=REQUIRED \
  --single-transaction \
  --routines \
  --triggers \
  --set-gtid-purged=OFF \
  society_financial_db > society_financial_backup_$(date +%Y%m%d_%H%M%S).sql
```

Compress and encrypt backups before storing off-host:
```bash
gzip society_financial_backup_*.sql
```

---

## 3. Scheduled Backup & Retention Strategy

| Backup Tier | Frequency | Retention | Storage Location |
|---|---|---|---|
| **Managed Daily Snapshot** | Daily (automated by provider) | 7–14 days (per plan) | Managed provider snapshot storage |
| **Pre-Migration / Pre-Release Dump** | Before any schema change or release | 30 days | Encrypted local/private cloud storage (never in Git) |
| **Monthly Archive** | 1st of every month | 6–12 months | Encrypted private archive |

---

## 4. Restoration Procedure

1. **Stop or pause writes** (put Render backend in maintenance or pause traffic) so partial writes do not occur mid-restore.
2. **Create a safety snapshot** of the current database before overwriting.
3. **Restore into a clean target database** (recommended: restore to a staging/temp DB first to verify):

```bash
# Decompress if gzipped
gunzip -c society_financial_backup_YYYYMMDD_HHMMSS.sql.gz > restore.sql

# Restore over TLS
mysql -h <DB_HOST> -P <DB_PORT> -u <ADMIN_DB_USER> -p --ssl-mode=REQUIRED society_financial_db < restore.sql

# Remove temporary plaintext dump after verification
rm -f restore.sql
```

---

## 5. Post-Restoration Verification

Run these read-only checks after any restore:

```sql
USE society_financial_db;
SHOW TABLES;    -- Expect 21 tables
SHOW TRIGGERS;  -- Expect trg_prevent_self_approval, trg_require_approved_expense
SELECT COUNT(*) AS users_count FROM users;
SELECT COUNT(*) AS dues_count FROM maintenance_dues;
SELECT COUNT(*) AS payments_count FROM maintenance_payments;
SELECT COUNT(*) AS expenses_count FROM expenses;
SELECT COUNT(*) AS audit_count FROM audit_logs;
```

Then verify `GET https://<your-backend>.onrender.com/api/health/db` returns `{"status":"connected"}` and cross-check Dashboard totals against `SUMMARY` report totals.

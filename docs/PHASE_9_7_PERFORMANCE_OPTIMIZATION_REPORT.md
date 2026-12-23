# Phase 9.7 – Performance Optimization & System Efficiency Report

**Project:** Society Financial Management System  
**Date:** 2026-12-23  
**Scope:** Backend query parallelization, bounded in-memory TTL caching with mutation invalidation, MySQL index audit & migration, and full regression verification.

---

## 1. Baseline Audit Findings

Before modifying code, live benchmarks were executed against the Node.js backend (`http://localhost:5001`), MySQL (`society_financial_db`), and Vite production build:

1. **Sequential Dashboard Queries (`backend/src/models/dashboard.model.js`):**
   - `getOverviewStats` executed 10 independent `pool.query(...)` calls sequentially, producing `c=1 p95: 80.32 ms` (`avg: 20.84 ms`, `48 req/s`) and `c=10 avg: 13.78 ms` (`p95: 24.66 ms`, `575.5 req/s`).
2. **Uncached Live FastAPI Fallback (`backend/src/services/prediction.service.js`):**
   - When `ai_model_evaluations` had 0 persisted rows, `getModelComparison` invoked live FastAPI `/evaluate` on every request (`c=1 avg: 23.21 ms, p95: 77.95 ms, 43.1 req/s`; `c=10 avg: 41.47 ms, p95: 48.66 ms, 205.3 req/s`).
3. **MySQL Index Audit:**
   - `expenses`, `maintenance_dues`, `expense_requests`, `notifications`, and `documents` already had appropriate composite indexes (`idx_expenses_fy_cat`, `idx_dues_fy_status`, etc.).
   - `maintenance_payments` lacked a standalone `payment_date` index for cross-family date-range queries.
4. **Frontend Bundle & Build:**
   - Vite already used route-level `React.lazy()` + `<Suspense>` and `manualChunks` (`charts-vendor` at `485.44 kB`, build time `294 ms`, `0` `oxlint` errors). No unnecessary frontend dependency changes were required.

---

## 2. Implemented Optimizations

### 2.1 Query Parallelization (`backend/src/models/dashboard.model.js`)
- Refactored `getOverviewStats` to execute all 10 independent aggregate/metadata SQL queries concurrently via `Promise.all([...])`, eliminating sequential round-trip waits while preserving exact SQL logic and filter semantics.

### 2.2 Bounded In-Memory TTL Cache (`backend/src/utils/memoryCache.js`)
- Added a zero-dependency, bounded (`MAX_ENTRIES = 200`) in-memory TTL cache (`getCachedValue`, `setCachedValue`, `invalidateCacheByPrefix`, `clearAllCache`) with a `1000 ms` minimum TTL floor.
- Applied caching to:
  - `getDashboardOverview` (`dashboard.service.js`): `15s` TTL keyed by `dashboard:overview:<filters>`.
  - `getModelComparison` (`prediction.service.js`): `60s` TTL keyed by `predictions:model-comparison:<runId|latest>` (bypassed when `deps` mocks are injected in unit tests).
- Added targeted cache invalidation after DB commits:
  - `maintenance.service.js` (`generateMonthlyDues`, `recordMaintenancePayment`) → `invalidateCacheByPrefix('dashboard:')`
  - `expense.service.js` (`createExpenseRequest`, `decideExpenseRequest`, `recordExpensePayment`) → `invalidateCacheByPrefix('dashboard:')`
  - `budget.service.js` (`createBudget`, `updateBudget`) → `invalidateCacheByPrefix('dashboard:')`
  - `prediction.service.js` (`generateActualPrediction`) → `invalidateCacheByPrefix('predictions:')`

### 2.3 Reversible MySQL Index Migration
- Added `database/migrations/phase9_7_up.sql`:
  ```sql
  CREATE INDEX idx_payments_payment_date ON maintenance_payments (payment_date);
  ```
- Added `database/migrations/phase9_7_down.sql`:
  ```sql
  DROP INDEX idx_payments_payment_date ON maintenance_payments;
  ```
- Applied `phase9_7_up.sql` to `society_financial_db` (`Created idx_payments_payment_date`).

---

## 3. Measured Before vs. After Performance

All measurements were taken live against `http://localhost:5001` with `0` errors on all non-rate-limited endpoints:

| Endpoint | Metric | Before (`c=1`) | After (`c=1`) | Before (`c=10`) | After (`c=10`) | After (`c=25`) |
|---|---|---|---|---|---|---|
| `GET /api/dashboard/overview` | Avg / p95 / RPS | 20.84 ms / 80.32 ms / 48.0 | **2.56 ms / 4.99 ms / 389.6** | 13.78 ms / 24.66 ms / 575.5 | **2.35 ms / 4.11 ms / 3817.3** | **4.64 ms / 11.73 ms / 4786.3** |
| `GET /api/predictions/model-comparison` | Avg / p95 / RPS | 23.21 ms / 77.95 ms / 43.1 | **1.72 ms / 1.87 ms / 581.9** | 41.47 ms / 48.66 ms / 205.3 | **2.40 ms / 2.91 ms / 3695.5** | **2.42 ms / 3.15 ms / 9107.4** |
| `GET /api/reports/generate` | Avg / p95 / RPS | 4.50 ms / 5.03 ms / 222.1 | 4.53 ms / 7.81 ms / 220.6 | 13.74 ms / 15.36 ms / 685.8 | **8.01 ms / 13.38 ms / 1197.6** | 15.50 ms / 19.91 ms / 1540.4 |
| `GET /api/maintenance/dues` | Avg / RPS | 2.88 ms / 346.7 | 2.89 ms / 345.4 | 4.64 ms / 1901.3 | **3.48 ms / 2745.0** | 5.66 ms / 4131.5 |
| `GET /api/expenses/requests` | Avg / RPS | 3.43 ms / 291.6 | **2.38 ms / 420.8** | 4.49 ms / 1787.7 | **3.23 ms / 2929.9** | 6.68 ms / 3493.1 |
| `GET /api/notifications` | Avg / RPS | 2.55 ms / 392.0 | **2.14 ms / 467.8** | 5.42 ms / 1694.2 | **3.58 ms / 2600.9** | 5.57 ms / 4170.0 |
| `GET /api/documents` | Avg / RPS | 3.01 ms / 332.0 | **2.17 ms / 460.9** | 4.65 ms / 1918.3 | **3.32 ms / 2704.2** | 5.69 ms / 4082.7 |

- Cold first-hit latencies after optimization: `GET /api/dashboard/overview` = `34.67 ms` (`200 OK`), `GET /api/predictions/model-comparison` = `28.90 ms` (`200 OK`).
- Note on export endpoints (`GET /api/reports/export/pdf` and `/excel`): `reports_pdf` passed `c=1` (`9.03 ms` avg, `0` errors) before triggering the Phase 9.6 export rate limiter (`429`) under rapid burst load (`c=10`/`c=25`), confirming security rate-limiting remains active.

---

## 4. Regression & Verification Summary

- **Backend Unit Tests (`node --test`):** `38/38` passed (including `4/4` new tests in `backend/tests/performance.phase97.test.js`).
- **Live End-to-End Tests (`backend/tests/e2e.live.test.js`):** `8/8` passed across all 4 roles, Maker-Checker triggers, April–March FY, ₹100 late fee, AI endpoints, and notifications.
- **FastAPI AI Service Tests (`unittest`):** `29/29` passed.
- **Frontend Lint & Production Build:** `oxlint` passed with `0` errors (31 pre-existing warnings); `vite build` completed in `294 ms`.

# Society Financial Management System with AI-Based Financial Intelligence

A third-year CSE mini project delivering transparent, role-based apartment society financial management (maintenance billing, late fees, Maker-Checker expense approvals, budgets, April–March reporting, and Resident Portal) integrated with AI expense forecasting and financial intelligence.

## Project Status: Phase 6.5 — Complete & Verified

- **Phases 1–4.10:** Core system (React + Vite + Tailwind CSS v4, Node.js + Express, 16-table MySQL `society_financial_db`, JWT + `bcryptjs` auth, DB-backed RBAC, Maintenance, Expenses/Maker-Checker, Activities/Budgets, Reports, Resident Portal).
- **Phases 5.1–5.7:** AI Expense Prediction (data sufficiency & `expense_predictions` migration, stateless FastAPI ML pipeline, secure `X-Internal-API-Key` integration, lazy-loaded React AI Predictions dashboard).
- **Phases 6.1–6.5:** Advanced Financial Intelligence (Budget Overrun Risk & Trends, Rule-Based Financial Summary, Modified Z-Score Expense Anomaly Detection, Maintenance Collection Forecasting, and Final QA).

---

## Architecture & Data Flow

```text
React Frontend (:5173, lazy-loaded routes, JWT in sessionStorage)
   │  Bearer JWT
   ▼
Node.js + Express Backend (:5001) ◄──SQL──► MySQL (:3306, society_financial_db)
   │  HTTP POST + X-Internal-API-Key (timeout-protected, anonymized aggregates only)
   ▼
Python + FastAPI AI Service (:8000) [Stateless Analytics & ML — Zero DB Credentials]
```

- **Node.js** owns authentication, DB-backed RBAC, parameterized SQL, data anonymization, audit logging, and deterministic budget/trend/summary logic.
- **FastAPI** owns statistical/ML workloads (`/predict`, `/evaluate`, `/analyze/anomalies`, `/analyze/maintenance-forecast`) and never receives personal resident info (no `familyId`, `headName`, or `flatNumber`).

---

## Phase 5 & Phase 6 Intelligence Features (Method Distinction)

| Feature | Method Type | Algorithm / Logic | Data-Sufficiency Rule |
|---|---|---|---|
| **Expense Forecasting** (`/api/predictions/*`) | **Statistical / ML** | `HistoricalAverage`, `MovingAverage3M`, `LinearRegression`, `RidgeRegression` (+ seasonal `sin`/`cos`) with expanding-window validation | `< 6` recorded months → `INSUFFICIENT`; `6–11` → `LOW`; `12–23` → `LOW`; `24+` → `MEDIUM` cap |
| **Budget Overrun & Trends** (`/api/intelligence/budget-risk`, `/trends`) | **Deterministic Financial Analytics** | April–March `paceRatio = (% spent) / (% observed months)`, `projectedYearEnd`, YoY delta | Requires `>= max(3, ceil(elapsed * 0.5))` observed months; YoY requires `>= 6` months & `|diff| <= 2` |
| **Financial Summary** (`/api/intelligence/summary`) | **Deterministic Rule-Based NLG** | Template-driven insights backed by exact numeric `evidence` (never uses an LLM) | Surfaces explicit `INSUFFICIENT_DATA` warnings when sparse |
| **Expense Anomaly Detection** (`/api/intelligence/anomalies`) | **Statistical Detection** | Modified Z-Score (`0.6745 * (x - median) / MAD`, `|z| > 3.5`); zero-MAD fallback (`x > 2.5 * median`); separates `is_recurring` when subgroups `>= 4` | `< 4` obs → `INSUFFICIENT_DATA`; `4–5` → `EXPLORATORY` (`LOW`); `>= 6` → `SUFFICIENT` (`MEDIUM`). Never labels fraud |
| **Maintenance Collection Forecast** (`/api/intelligence/maintenance-forecast`) | **Statistical Baseline** | `collectionRatio = totalCollected / totalDues` over complete periods; `estimatedNextMonth = expectedDue * collectionRatio`; `estimatedRecovery = outstanding * collectionRatio` | `< 3` complete periods → `INSUFFICIENT_DATA`; `3–5` → `EXPLORATORY` (`LOW`); `>= 6` → `READY` (`MEDIUM`) |

### Maintenance Collection Cut-Off Assumptions
- A billing period `(billing_year, billing_month)` is treated as **complete** when its 10th-of-month `due_date <= today`, `total_due > 0`, and `SUM(maintenance_dues.paid_amount)` reconciles with `SUM(maintenance_payments.amount_paid)`.
- **Important distinction:** A due date passing (`due_date <= today`) marks a period's due date as elapsed, not necessarily settled—late or partial payments can continue arriving after the 10th. Therefore, `estimatedOutstandingRecovery` applies the historical `collectionRatio` rather than assuming 100% recovery, and missing billing months are never treated as `₹0` collection.

---

## Database Tables Used

- **Expenses & Budgets:** `expenses` (authoritative recorded spend; excludes pending/rejected `expense_requests`), `expense_categories`, `budgets`, `expense_predictions`, `ai_model_evaluations`.
- **Maintenance:** `maintenance_dues`, `maintenance_payments`, `families` (`is_active`), `flats` (`monthly_maintenance_base`).
- **Governance:** `users`, `roles`, `audit_logs`.

---

## Environment Variables & Startup

Copy `.env.example` to `.env` in `backend/`, `frontend/`, and `ai-service/`. **Never commit `.env` files.**

- **Backend (`backend/.env`):** `PORT=5001`, `CORS_ORIGIN=http://localhost:5173`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `AI_SERVICE_URL=http://localhost:8000`, `AI_INTERNAL_API_KEY`, `AI_REQUEST_TIMEOUT_MS=10000`.
- **Frontend (`frontend/.env`):** `VITE_API_BASE_URL=http://localhost:5001/api`.
- **AI Service (`ai-service/.env`):** `PORT=8000`, `ENV=development`, `AI_INTERNAL_API_KEY` (must match `backend/.env`).

```bash
# 1. AI Service (http://localhost:8000)
cd ai-service && source venv/bin/activate && uvicorn app.main:app --reload --port 8000

# 2. Backend API (http://localhost:5001)
cd backend && npm run dev

# 3. Frontend UI (http://localhost:5173)
cd frontend && npm run dev
```

---

## Intelligence & Prediction APIs and RBAC

| Endpoint | `ADMIN` | `TREASURER` | `COMMITTEE_MEMBER` | `RESIDENT` |
|---|---|---|---|---|
| `GET /api/predictions/data-summary` | `200` | `200` | `200` | `403` |
| `GET /api/predictions/historical-monthly` | `200` | `200` | `200` | `403` |
| `POST /api/predictions/generate` | `200`/`201` | `200`/`201` | `403` | `403` |
| `GET /api/predictions/latest` & `/history` | `200` | `200` | `200` | `403` |
| `GET /api/intelligence/budget-risk` | `200` | `200` | `200` | `403` |
| `GET /api/intelligence/trends` | `200` | `200` | `200` | `403` |
| `GET /api/intelligence/summary` | `200` | `200` | `200` | `403` |
| `GET /api/intelligence/anomalies` | `200` | `200` | `200` | `403` |
| `GET /api/intelligence/maintenance-forecast` | `200` | `200` | `200` | `403` |

---

## Verification Commands

```bash
# Backend syntax & unit/integration tests
cd backend && find src -name "*.js" -exec node --check {} \; && node --test tests/

# FastAPI unit & auth tests
cd ai-service && venv/bin/python -m unittest discover -s tests -v

# Frontend lint & production build
cd frontend && npm run lint && npm run build
```

---

## Real-Data Limitations & Manual Browser Verification

- **Current Real-Data Limitations:** `society_financial_db` currently holds `6` recorded expenses across `57` months and `1` billing month (`2026-04`) of `maintenance_dues`. Consequently, expense forecasting, budget pace projections, YoY trend direction, category anomaly detection, and maintenance collection forecasting accurately return `INSUFFICIENT_DATA` rather than fabricating metrics.
- **Manual Browser Verification Checklist (`http://localhost:5173`):**
  1. Log in as `ADMIN` / `TREASURER` / `COMMITTEE_MEMBER` and open `/intelligence` and `/predictions` across desktop (`≥1280px`), tablet (`768px`), and mobile (`375px`) viewports.
  2. Verify Budget Risk cards, Rule-Based Summary cards (with `evidence`), Budget & YoY charts, Expense Anomaly Detection card, and Maintenance Collection Forecasting card render with zero console errors.
  3. Log in as `RESIDENT` and verify `/intelligence` and `/predictions` are hidden from navigation and blocked.

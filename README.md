# Society Financial Management System with AI-Based Future Expense Prediction

A third-year CSE mini project delivering transparent, role-based apartment society financial management (maintenance billing, late fees, Maker-Checker expense approvals, budgets, and April–March reporting) integrated with an AI-based future expense prediction service.

## Project Completion Status: Phase 5.7 — Complete

- **Phase 1–2:** Project setup, normalized 16-table MySQL schema, seed data, ERD, and data dictionary
- **Phase 3.1–3.10:** Modular Express APIs (MySQL pool, JWT + `bcryptjs` auth, DB-backed RBAC, Users, Flats/Families, Maintenance, Expenses/Invoices/Maker-Checker, Activities/Budgets, Dashboard/Reports)
- **Phase 4.1–4.10:** React frontend integration (Auth, Live Dashboard, Management modules, Reports & Analytics, Resident Portal, QA)
- **Phase 5.1–5.7:** AI Expense Prediction (data sufficiency & migration, stateless FastAPI ML pipeline, secure Node.js ↔ FastAPI integration, React AI Predictions dashboard, route-level optimization & final QA)

---

## Problem Statement & Objectives

Apartment societies often struggle with opaque spreadsheets, delayed maintenance tracking, unverified expense approvals, and reactive budgeting. This system provides:
- Automated monthly maintenance billing (due on the 10th, ₹100 late fee, partial payment & defaulter tracking).
- Maker-Checker approval workflow for expense requests and society activities.
- April–March financial-year budgeting, utilization alerts, and 6-year YoY comparisons.
- Role-specific portals (`ADMIN`, `TREASURER`, `COMMITTEE_MEMBER`, `RESIDENT`).
- Honest, data-sufficiency-aware future expense forecasting (`1`, `3`, and `6` months).

---

## Technology Stack & Architecture

| Layer | Technology | Port |
|---|---|---|
| Frontend | React.js + Vite + Tailwind CSS v4 + Recharts + Axios | `5173` |
| Backend | Node.js + Express.js (ES Modules) + `mysql2/promise` + JWT + `bcryptjs` | `5001` |
| Database | MySQL (`society_financial_db`, dedicated user `society_app`) | `3306` |
| AI Service | Python 3 + FastAPI + Uvicorn + Pandas + NumPy + Scikit-learn | `8000` |

```text
React Frontend (:5173)
   │  JWT Bearer Token (sessionStorage)
   ▼
Node.js + Express Backend (:5001) ◄──► MySQL (:3306) [Authoritative Data + RBAC + Audit Logs]
   │  HTTP POST + X-Internal-API-Key (timeout-protected)
   ▼
Python + FastAPI AI Service (:8000) [Stateless ML Pipeline — No direct DB access]
```

---

## AI Expense Prediction Design

- **Authoritative Source:** Aggregates `amount_paid` from `expenses` only (excludes `PENDING`, `APPROVED`, and `REJECTED` `expense_requests`).
- **Missing vs Zero Months:** Missing months are explicitly marked `MISSING` (`null`) and never silently zero-filled.
- **Models Implemented:** `HistoricalAverage`, `MovingAverage3M`, `LinearRegression`, `RidgeRegression`, and seasonal (`sin`/`cos` month-of-year) variants.
- **Time-Based Evaluation:** Expanding-window 1-step-ahead validation (`MAE`, `RMSE`, zero-safe `MAPE`). Random splitting is strictly avoided.
- **Data Sufficiency Rules:**
  - `0` or `1–5` recorded months (or `< 6` trailing continuous): **`INSUFFICIENT`** — returns warnings and `persisted: false`; never fabricates forecasts.
  - `6–11` continuous months: Baseline / Moving Average (`LOW` confidence).
  - `12–23` continuous months: Linear / Ridge Regression evaluated vs baseline (`LOW` confidence).
  - `24+` continuous months: Seasonal Regression evaluated vs baseline (`MEDIUM` confidence cap).
- **DEMO_TEST vs ACTUAL:** `ai-service/data/demo_expenses.csv` (36 months, seed `42`) is strictly isolated for offline ML evaluation (`DEMO_TEST`) and is never written to MySQL or shown as actual society accuracy.
- **Persistence:** Valid `ACTUAL` runs are persisted transactionally in `expense_predictions` under a UUID `run_id` with an `audit_logs` entry. Legacy seeded rows (`run_id IS NULL`) remain preserved and excluded from `/latest` and `/history`.

---

## Setup Instructions

### Prerequisites
- Node.js (v18+), npm, Python 3.10+, MySQL 8+, Git

### 1. Database Setup
1. Start MySQL and follow [`database/README.md`](database/README.md) to create `society_financial_db` and the dedicated `society_app` user.
2. Apply `database/schema.sql`, optional `database/seed.sql`, and `database/migrations/phase5_2_up.sql`.

### 2. Environment Variables & Internal API Key
Copy `.env.example` to `.env` in `backend/`, `frontend/`, and `ai-service/`. **Never commit `.env` files.**
- Generate a strong shared secret (e.g., `openssl rand -hex 32`) and set the **same** `AI_INTERNAL_API_KEY` in both `backend/.env` and `ai-service/.env`.
- Backend (`backend/.env`): `PORT=5001`, `CORS_ORIGIN=http://localhost:5173`, `DB_*`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `AI_SERVICE_URL=http://localhost:8000`, `AI_INTERNAL_API_KEY`, `AI_REQUEST_TIMEOUT_MS=10000`.
- Frontend (`frontend/.env`): `VITE_API_BASE_URL=http://localhost:5001/api`.
- AI Service (`ai-service/.env`): `PORT=8000`, `ENV=development`, `AI_INTERNAL_API_KEY`.

### 3. Start Services
```bash
# 1. AI Service (http://localhost:8000)
cd ai-service
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# 2. Backend API (http://localhost:5001)
cd backend
npm install && npm run dev

# 3. Frontend UI (http://localhost:5173)
cd frontend
npm install && npm run dev
```

---

## Roles & Prediction API Documentation

| Endpoint | Roles | Description |
|---|---|---|
| `GET /api/predictions/data-summary` | `ADMIN`, `TREASURER`, `COMMITTEE_MEMBER` | Historical counts, missing months, category sufficiency |
| `GET /api/predictions/historical-monthly` | `ADMIN`, `TREASURER`, `COMMITTEE_MEMBER` | Monthly actual series (`?financialYear=YYYY-YYYY&categoryId=`) |
| `POST /api/predictions/generate` | `ADMIN`, `TREASURER` | Body: `{"horizonMonths": 1 \| 3 \| 6}`. Calls FastAPI (`ACTUAL`) |
| `GET /api/predictions/latest` | `ADMIN`, `TREASURER`, `COMMITTEE_MEMBER` | Latest persisted actual run (`?horizon=1\|3\|6`) |
| `GET /api/predictions/history` | `ADMIN`, `TREASURER`, `COMMITTEE_MEMBER` | Paginated saved runs (`?page=1&limit=10`) |

`RESIDENT` receives `403 Forbidden` on all `/api/predictions/*` routes. See [`backend/README.md`](backend/README.md) and [`ai-service/README.md`](ai-service/README.md) for service-specific details.

---

## Verification Commands

```bash
# Backend syntax & integration tests
cd backend && find src -name "*.js" -exec node --check {} \; && node --test tests/prediction.integration.test.js

# AI service unit & auth tests
cd ai-service && venv/bin/python -m unittest discover -s tests -v

# Frontend lint & production build
cd frontend && npm run lint && npm run build
```

---

## Known Limitations

- The live `expenses` table currently holds 6 sparse records across 57 months, so `ACTUAL` predictions return `INSUFFICIENT` (`persisted: false`) until continuous monthly expense data accumulates.
- Invoice uploads store metadata and file paths only (no binary multipart file upload).
- Resident profiles are read-only (managed by `ADMIN`); `/settings` is a placeholder page.
- Visual browser verification across desktop/tablet/mobile viewports should be performed manually at `http://localhost:5173`.

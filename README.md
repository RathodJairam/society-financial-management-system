# Society Financial Management System with AI-Based Future Expense Prediction

A third-year CSE mini project delivering transparent, role-based apartment society financial management (maintenance billing, ₹100 late fees, Maker-Checker expense approvals, budgets, April–March reporting, notifications, and Resident Portal) integrated with stateless Python FastAPI AI expense forecasting and financial intelligence.

---

## 1. Project Overview & Problem Statement
- **Problem Statement:** Residential housing societies often manage monthly maintenance dues, late-payment penalties, vendor expenses, and annual budgets using manual spreadsheets or disconnected tools. This leads to calculation errors, delayed defaulter tracking, lack of Maker-Checker financial accountability, poor resident visibility, and reactive budgeting.
- **Solution:** A full-stack, role-based web platform with a normalized MySQL database, JWT + DB-backed RBAC, automated April–March financial-year accounting, Maker-Checker expense/activity approvals, event-driven notifications, and a stateless FastAPI machine learning service for future expense forecasting, anomaly detection, and collection forecasting.

## 2. Project Objectives
1. Automate monthly maintenance generation (10th due date, `₹100` late fee for delayed payments) and partial/full payment tracking.
2. Enforce Maker-Checker governance on outward expense requests and society activities at both API and MySQL trigger levels.
3. Provide April–March financial-year reporting, budget utilization tracking, and multi-year expense comparisons.
4. Integrate explainable AI expense forecasting, budget overrun risk analysis, anomaly detection, and maintenance collection forecasting without mixing demo or predicted data into actual financial records.
5. Deliver a secure Resident Portal where residents can view only their own family dues, payment history, approved activities, and announcements.

## 3. Main Features
- **Authentication & DB-Backed RBAC:** JWT login (`bcryptjs` password hashing), 4 roles (`ADMIN`, `TREASURER`, `COMMITTEE_MEMBER`, `RESIDENT`), and live MySQL role/status verification on every protected request.
- **Society, Flat & Family Management:** Flat inventory, family registration, duplicate active-flat prevention, and user account management.
- **Maintenance Management:** Bulk monthly due generation, `₹100` late-fee automation after the 10th, partial/full payments, overpayment prevention, defaulter tracking, and Resident Portal views.
- **Expense, Invoice & Maker-Checker Workflow:** Expense categories, recurring/non-recurring vendors, invoice metadata tracking, Maker-Checker approval/rejection (self-approval blocked by API and `trg_prevent_self_approval`), and paid expense recording (`trg_require_approved_expense`).
- **Activities & Budgets:** Cost-related and non-cost-related society activities with approval workflow, annual/category April–March budgets, and utilization analytics.
- **Dashboard & Reports:** Live KPI overview, monthly reports, expense/maintenance/budget analytics, recent transactions, and 6-year YoY comparison.
- **AI Expense Prediction & Financial Intelligence:** 1/3/6-month expense forecasting (`HistoricalAverage`, `MovingAverage3M`, `LinearRegression`, `RidgeRegression`), budget overrun risk, rule-based financial summary, Modified Z-Score anomaly detection, and maintenance collection forecasting.
- **Notifications & Announcements:** In-app notification bell, unread badge, mark-read/read-all, role-targeted announcements, `node-cron` IST daily maintenance reminders, and `nodemailer` SMTP retry queue (`SKIPPED` safely when unconfigured).

## 4. Technology Stack
- **Frontend:** React 19, Vite 8, Tailwind CSS v4, React Router DOM 7, Axios, Recharts 3, Lucide React
- **Backend:** Node.js (ES Modules), Express.js 4, `mysql2/promise`, `jsonwebtoken`, `bcryptjs`, `node-cron`, `nodemailer`
- **Database:** MySQL (`society_financial_db` — 20 tables, 32 foreign keys, 2 triggers)
- **AI Service:** Python 3, FastAPI, Uvicorn, Pydantic v2, Pandas, NumPy, Scikit-learn
- **Quality & Tooling:** Node.js built-in test runner (`node --test`), Python `unittest`, `oxlint`, Git

## 5. System Architecture

```text
React Frontend (:5173, lazy-loaded routes, JWT in sessionStorage)
   │  Bearer JWT
   ▼
Node.js + Express Backend (:5001) ◄──SQL──► MySQL (:3306, society_financial_db)
   │  HTTP POST + X-Internal-API-Key (timeout-protected, anonymized aggregates only)
   ▼
Python + FastAPI AI Service (:8000) [Stateless Analytics & ML — Zero DB Credentials]
```

See [docs/SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md) for full details.

## 6. Application Modules & User Roles

| Role | Access Scope |
|---|---|
| `ADMIN` | Full access: User management, Flats & Families, Maintenance, Expenses (Maker/Checker), Activities, Budgets, Reports, AI Predictions, Financial Intelligence, Notifications, Announcements. |
| `TREASURER` | Financial operations: Flats & Families (view), Maintenance generation & payment recording, Expense requests/vendors/categories/payments, Activities (create/update), Budgets (create/update), Reports, AI Predictions (generate/view), Financial Intelligence, Announcements. |
| `COMMITTEE_MEMBER` | Governance & oversight: View Flats, Families, Maintenance, Expenses, Budgets, Reports, AI Predictions (view-only), Financial Intelligence; Approve/Reject Expense Requests and Activities. |
| `RESIDENT` | Resident Portal only: Own family maintenance dues & payment history, approved society activities (`/activities/society`), own profile, own notifications, and role-permitted announcements. |

## 7. AI Expense Prediction & Financial Intelligence

| Feature | Method Type | Algorithm / Logic | Data-Sufficiency Rule |
|---|---|---|---|
| **Expense Forecasting** (`/api/predictions/*`) | **Statistical / ML** | `HistoricalAverage`, `MovingAverage3M`, `LinearRegression`, `RidgeRegression` (+ seasonal `sin`/`cos`) with expanding-window evaluation | `< 6` recorded months → `INSUFFICIENT` (not persisted); `6–23` → `LOW`; `24+` → `MEDIUM` cap |
| **Budget Overrun & Trends** (`/api/intelligence/budget-risk`, `/trends`) | **Deterministic Financial Analytics** | April–March `paceRatio`, `projectedYearEnd`, YoY delta | Requires `>= max(3, ceil(elapsed * 0.5))` observed months; missing months are never zero-filled |
| **Financial Summary** (`/api/intelligence/summary`) | **Deterministic Rule-Based NLG** | Template-driven insights backed by exact numeric `evidence` | Surfaces explicit `INSUFFICIENT_DATA` warnings when sparse |
| **Expense Anomaly Detection** (`/api/intelligence/anomalies`) | **Statistical Detection** | Modified Z-Score (`|z| > 3.5`); zero-MAD fallback (`x > 2.5 * median`); separates `is_recurring` | `< 4` obs → `INSUFFICIENT_DATA`; `4–5` → `EXPLORATORY`; `>= 6` → `SUFFICIENT` |
| **Maintenance Collection Forecast** (`/api/intelligence/maintenance-forecast`) | **Statistical Baseline** | `collectionRatio = totalCollected / totalDues` over complete periods | `< 3` complete periods → `INSUFFICIENT_DATA`; `3–5` → `EXPLORATORY`; `>= 6` → `READY` |

## 8. Database Overview
- **Schema:** 20 normalized tables (`users`, `roles`, `flats`, `families`, `maintenance_dues`, `maintenance_payments`, `expense_categories`, `vendors`, `expense_requests`, `invoices`, `expense_approvals`, `expenses`, `activities`, `budgets`, `expense_predictions`, `ai_model_evaluations`, `audit_logs`, `notifications`, `announcements`, `notification_preferences`), `32` foreign keys, and `2` Maker-Checker/expense triggers.
- See [docs/DATABASE_DOCUMENTATION.md](docs/DATABASE_DOCUMENTATION.md) and [database/data-dictionary.md](database/data-dictionary.md).

## 9. Project Folder Structure

```text
society-financial-management/
├── frontend/               # React + Vite + Tailwind CSS v4 UI (:5173)
├── backend/                # Node.js + Express.js REST API (:5001) & tests/
├── ai-service/             # Python + FastAPI ML & analytics service (:8000) & tests/
├── database/               # schema.sql, seed.sql, migrations/ (phase5_2, phase7_2)
└── docs/                   # Technical docs & Phase 8 QA/security/sign-off reports
```

## 10. Installation & Setup

### Prerequisites
- Node.js (v18+ / v20+ recommended) & npm
- Python 3.10+ & `venv`
- MySQL 8.0+
- Git

### 1. Database Setup
```bash
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS society_financial_db;"
mysql -u root -p society_financial_db < database/schema.sql
mysql -u root -p society_financial_db < database/migrations/phase5_2_up.sql
mysql -u root -p society_financial_db < database/migrations/phase7_2_up.sql
# Optional sample data:
mysql -u root -p society_financial_db < database/seed.sql
```

### 2. Environment Setup
Copy `.env.example` to `.env` in each service (`backend/.env`, `frontend/.env`, `ai-service/.env`) and fill in local values. **Never commit `.env` files.**
- **Backend (`backend/.env`):** `PORT=5001`, `NODE_ENV=development`, `CORS_ORIGIN=http://localhost:5173`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `JWT_SECRET` (`>= 32` chars in production), `JWT_EXPIRES_IN=1d`, `AI_SERVICE_URL=http://localhost:8000`, `AI_INTERNAL_API_KEY`, `AI_REQUEST_TIMEOUT_MS=10000`, plus optional `SMTP_*` variables.
- **Frontend (`frontend/.env`):** `VITE_API_BASE_URL=http://localhost:5001/api`.
- **AI Service (`ai-service/.env`):** `PORT=8000`, `ENV=development`, `AI_INTERNAL_API_KEY` (must match `backend/.env`).

### 3. Install & Run All Services
```bash
# 1. AI Service (http://localhost:8000)
cd ai-service
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# 2. Backend API (http://localhost:5001)
cd backend
npm install
npm run dev

# 3. Frontend UI (http://localhost:5173)
cd frontend
npm install
npm run dev
```

See [docs/INSTALLATION_AND_SETUP.md](docs/INSTALLATION_AND_SETUP.md) for detailed instructions.

## 11. API Overview
All endpoints are mounted under `/api`:
- `/api/health`, `/api/health/db`
- `/api/auth/login`, `/api/auth/me`
- `/api/users`, `/api/flats`, `/api/families`
- `/api/maintenance/*`, `/api/expenses/*`, `/api/activities/*`, `/api/budgets/*`
- `/api/dashboard/*`, `/api/reports/yearly-comparison`
- `/api/predictions/*`, `/api/intelligence/*`
- `/api/notifications/*`, `/api/announcements/*`

See [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) for endpoint details and RBAC rules.

## 12. Testing & Verification
```bash
# Backend unit & security tests (39 tests)
cd backend && node --test tests/security.test.js tests/email.test.js tests/intelligence.test.js tests/notification.test.js tests/prediction.integration.test.js

# Live E2E integration tests (requires MySQL, Backend :5001, Frontend :5173, AI :8000)
cd backend && node --test tests/e2e.live.test.js

# AI Service unit tests (29 tests)
cd ai-service && venv/bin/python -m unittest discover -s tests -v

# Frontend lint & production build
cd frontend && npm run lint && npm run build
```

## 13. Screenshots
- `[Placeholder: Admin Dashboard Overview]`
- `[Placeholder: Maintenance Dues & Payment Recording]`
- `[Placeholder: Expense Requests & Maker-Checker Approval]`
- `[Placeholder: AI Expense Predictions & Financial Intelligence]`
- `[Placeholder: Resident Portal & Notifications]`

## 14. Security Considerations
- Passwords hashed with `bcryptjs`; JWT verified via `authenticate` and DB-checked on every request via `authorizeRoles` (deactivated users and role changes take effect immediately).
- Sliding-window rate limiter on `POST /api/auth/login` (`20` requests / `15 min` per IP), HTTP security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`), disabled `X-Powered-By`, and `100kb` payload limit.
- Parameterized SQL queries across all backend models; FastAPI isolated behind `X-Internal-API-Key` with zero database access.
- See [docs/SECURITY_DOCUMENTATION.md](docs/SECURITY_DOCUMENTATION.md).

## 15. Future Enhancements
- File upload storage integration (e.g., S3/GCS) for physical invoice PDFs/images beyond metadata paths.
- Multi-instance distributed job queue (e.g., BullMQ/Redis) for scheduled reminders and email retries.
- Live payment gateway (UPI/Razorpay) webhook integration for resident self-service payments.

## 16. Contributors & License
- **Author / Repository Owner:** `RathodJairam` ([GitHub Repository](https://github.com/RathodJairam/society-financial-management-system))
- **License:** No open-source license file (`LICENSE`) is currently included in this repository. All rights reserved by the project author unless a license is added.

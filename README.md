# Society Financial Management System with AI-Based Future Expense Prediction

A third-year CSE mini project for transparent, role-based apartment society financial management with an upcoming AI-based future expense prediction service.

## Current Status: Phase 4.10 — Full-Stack Integration & QA Complete

Completed phases:
- **Phase 1:** Project setup (React/Vite, Express, FastAPI skeleton, MySQL folder, Git)
- **Phase 2:** Normalized 16-table MySQL schema, seed data, ERD, and data dictionary
- **Phase 3.1–3.10:** Modular Express APIs (MySQL pool, JWT + bcryptjs auth, DB-backed RBAC, Users, Flats/Families, Maintenance, Expenses/Invoices/Maker-Checker, Activities/Budgets, Dashboard/Reports)
- **Phase 4.1–4.9:** React frontend integration (Auth, Live Dashboard, Users/Flats/Families, Maintenance, Expenses & Approvals, Activities & Budgets, Reports & Analytics, Resident Portal)
- **Phase 4.10:** End-to-end integration testing, security audit, and documentation

> **Next Phase:** Phase 5 — AI-Based Future Expense Prediction (FastAPI + scikit-learn).

## Technology Stack

| Layer | Technology | Port |
|---|---|---|
| Frontend | React.js + Vite + Tailwind CSS v4 + Recharts + Axios | `5173` |
| Backend | Node.js + Express.js (ES Modules) + `mysql2/promise` + JWT + `bcryptjs` | `5001` |
| Database | MySQL (`society_financial_db`, app user `society_app`) | `3306` |
| AI Service | Python 3 + FastAPI + Uvicorn (skeleton ready for Phase 5) | `8000` |

## Folder Structure

```text
society-financial-management/
├── frontend/               # React + Vite + Tailwind CSS web application
│   └── src/
│       ├── components/     # Reusable UI, layout, and common components
│       ├── context/        # AuthContext (sessionStorage JWT handling)
│       ├── layouts/        # MainLayout (sidebar + topbar)
│       ├── pages/          # Feature pages (Admin, Committee, Resident)
│       ├── routes/         # ProtectedRoute, RoleRoute, AppRoutes
│       ├── services/       # Centralized Axios API client & domain services
│       └── utils/          # Roles, navigation, formatters, CSV export, FY helper
├── backend/                # Modular Node.js + Express REST API
│   └── src/
│       ├── config/         # env.js (startup validation), db.js (MySQL pool)
│       ├── controllers/    # HTTP request/response handlers
│       ├── middleware/     # JWT auth, DB-backed RBAC, centralized error handler
│       ├── models/         # Parameterized MySQL queries
│       ├── routes/         # Modular Express routers mounted under /api
│       ├── services/       # Business logic, transactions, Maker-Checker rules
│       ├── utils/          # ApiError, asyncHandler, JWT, password, FY helpers
│       └── validators/     # Input validation middleware
├── ai-service/             # Python + FastAPI service (health check; ML pending)
├── database/               # schema.sql, seed.sql, README.md, data dictionary
├── docs/                   # ER diagram (Mermaid) and project documentation
└── README.md
```

## Database Setup

1. Ensure MySQL is running locally.
2. Follow [`database/README.md`](database/README.md) to create `society_financial_db` and the dedicated `society_app` user (do not use `root` in `.env`).
3. Apply `database/schema.sql` (16 normalized tables, 27 foreign keys, 2 triggers).
4. Optionally load `database/seed.sql` for sample data. (Seed users use placeholder hashes; set a local password securely before logging in.)

## Environment Configuration

Copy each `.env.example` to `.env` and fill in your local values. **Never commit `.env` files or expose real secrets.**

- **Backend (`backend/.env`):** `PORT` (`5001`), `NODE_ENV`, `CORS_ORIGIN` (`http://localhost:5173`), `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `AI_SERVICE_URL`.
- **Frontend (`frontend/.env`):** `VITE_API_BASE_URL=http://localhost:5001/api`.
- **AI Service (`ai-service/.env`):** Service configuration placeholders.

## Starting the Services

```bash
# 1. Backend API (http://localhost:5001)
cd backend
npm install
npm run dev

# 2. Frontend UI (http://localhost:5173)
cd frontend
npm install
npm run dev

# 3. AI Service skeleton (http://localhost:8000)
cd ai-service
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Health checks:
- Backend: `GET http://localhost:5001/api/health`
- Database: `GET http://localhost:5001/api/health/db`
- AI Service: `GET http://localhost:8000/health`

## Roles & Permissions

Authorization is enforced in the backend by querying the user's current role and active status from MySQL on every protected request (not only from the JWT payload).

| Role | Capabilities |
|---|---|
| `ADMIN` | Full access: users, roles, flats, families, maintenance, expenses, approvals (except self), activities, budgets, dashboard, reports |
| `TREASURER` | Financial operations: maintenance dues/payments, expense requests/invoices/payments, activities, budgets, dashboard, reports (read-only flats/families; no user management) |
| `COMMITTEE_MEMBER` | Read-only financial dashboards, reports, budgets, maintenance, and Maker-Checker approval/rejection of requests & activities created by others |
| `RESIDENT` | Resident portal only: personal profile & linked flat/family details, own maintenance dues & payment history, approved society activities (no cost/internal remarks) |

## API Overview

| Module | Base Path | Key Endpoints |
|---|---|---|
| Health | `/api/health` | `GET /`, `GET /db` |
| Auth | `/api/auth` | `POST /login`, `GET /me` |
| Users | `/api/users` | `POST /`, `GET /`, `GET /:id`, `PUT /:id`, `PATCH /:id/role`, `PATCH /:id/status` |
| Flats | `/api/flats` | `POST /`, `GET /`, `GET /:id`, `PUT /:id` |
| Families | `/api/families` | `POST /`, `GET /`, `GET /:id`, `PUT /:id`, `PATCH /:id/status` |
| Maintenance | `/api/maintenance` | `POST /generate`, `GET /dues`, `GET /dues/:id`, `GET /family/:familyId`, `GET /family/:familyId/payments`, `POST /payments`, `GET /payments`, `GET /summary`, `GET /defaulters` |
| Expenses | `/api/expenses` | `GET/POST /categories`, `GET/POST /vendors`, `POST/GET/PUT /requests`, `POST/GET /requests/:id/invoices`, `POST /requests/:id/approve`, `POST /requests/:id/reject`, `POST /requests/:id/pay`, `GET /`, `GET /:id`, `GET /summary` |
| Activities | `/api/activities` | `GET /society` (resident-safe), `POST/GET/PUT /`, `GET /:id`, `POST /:id/approve`, `POST /:id/reject`, `PATCH /:id/status` |
| Budgets | `/api/budgets` | `POST/GET/PUT /`, `GET /:id`, `GET /summary`, `GET /:id/utilization` |
| Dashboard | `/api/dashboard` | `GET /overview`, `GET /monthly-report`, `GET /expense-analytics`, `GET /maintenance-analytics`, `GET /budget-analytics`, `GET /recent-transactions` |
| Reports | `/api/reports` | `GET /yearly-comparison` |

## Key Business Rules

- **Financial Year:** April to March (`YYYY-YYYY`, e.g., `2026-2027`).
- **Maintenance:** Due on the 10th of each month; ₹100 late fee applied for delayed payments; supports partial payments while preventing overpayments and duplicate monthly dues.
- **Maker-Checker:** Creators of expense requests or activities cannot approve or reject their own submissions; only approved requests can be recorded as expenses.
- **Audit Trail:** Critical financial, user, flat, family, activity, and budget mutations are recorded in `audit_logs`.

## Verification Commands

```bash
# Backend syntax check
cd backend && find src -name "*.js" -exec node --check {} \;

# Frontend lint and production build
cd frontend && npm run lint && npm run build
```

## Known Limitations

- **AI Prediction:** Only the FastAPI health-check skeleton is implemented; ML expense forecasting belongs to Phase 5.
- **Invoice Uploads:** The backend stores invoice metadata and file paths only (no binary multipart upload endpoint yet).
- **Resident Profile Editing & Announcements:** Resident profiles are read-only; updates are managed by `ADMIN`. No society announcements table/API exists.
- **Settings Page:** `/settings` is currently a placeholder route for `ADMIN`.
- **Recent Transactions:** `GET /api/dashboard/recent-transactions` spans all years without a financial-year filter.
- **Browser Testing:** Visual UI verification of all pages, charts, modals, print layouts, and responsive breakpoints should be performed manually in a browser.

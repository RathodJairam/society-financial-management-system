# System Architecture

## 1. High-Level Architecture

```text
┌───────────────────────────────────────────────────────────────────────────┐
│ React 19 + Vite 8 + Tailwind CSS v4 Frontend (http://localhost:5173)      │
│ - Lazy-loaded routes (React.lazy + Suspense)                              │
│ - Axios client (sessionStorage Bearer JWT + 401 session-expiry handler)   │
└───────────────────────────────────┬───────────────────────────────────────┘
                                    │ HTTPS / REST JSON (Bearer JWT)
                                    ▼
┌───────────────────────────────────────────────────────────────────────────┐
│ Node.js + Express.js Backend (http://localhost:5001)                      │
│ - Security headers, CORS, 100kb JSON limit, login rate limiter            │
│ - Modular layers: routes -> validators -> controllers -> services -> models│
│ - node-cron scheduler (09:00 IST reminders + SMTP retry queue)            │
└───────────────┬───────────────────────────────────────────┬───────────────┘
                │ mysql2/promise (Parameterized SQL)        │ HTTP POST + X-Internal-API-Key
                ▼                                           ▼
┌───────────────────────────────────┐       ┌───────────────────────────────┐
│ MySQL (society_financial_db:3306) │       │ Python + FastAPI (:8000)      │
│ - 20 normalized tables, 32 FKs    │       │ - Stateless ML & Analytics    │
│ - 2 Maker-Checker/Expense triggers│       │ - Zero DB credentials         │
└───────────────────────────────────┘       └───────────────────────────────┘
```

## 2. Service Responsibilities
- **Frontend (`frontend/`):** UI rendering, client-side route guards (`ProtectedRoute`, `RoleRoute`), Recharts visualizations, CSV export, and notification bell/dropdown. Never trusted as a security boundary.
- **Backend (`backend/`):** Authoritative business logic, JWT authentication, DB-backed RBAC, parameterized SQL queries, audit logging (`audit_logs`), data anonymization before AI calls, and notification/email orchestration.
- **AI Service (`ai-service/`):** Stateless analytical engine (`/health`, `/predict`, `/evaluate`, `/analyze/anomalies`, `/analyze/maintenance-forecast`) using Pandas, NumPy, and Scikit-learn. Never accesses MySQL directly and never receives personal resident identifiers (`familyId`, `headName`, `flatNumber`).

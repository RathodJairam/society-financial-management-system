# Society Financial Management System with AI-Based Future Expense Prediction

**Final Project Report (Third-Year Individual CSE Engineering Project)**

---

## 1. Abstract
Residential housing societies handle recurring financial operations such as monthly maintenance billing, late-payment penalties, vendor expense approvals, annual budgeting, and resident communication. Traditional spreadsheet-based workflows lack role-based access control, Maker-Checker accountability, audit trails, and predictive spending insights. This project implements a full-stack **Society Financial Management System with AI-Based Future Expense Prediction** using React, Vite, Tailwind CSS, Node.js, Express, MySQL 8, and a Python FastAPI machine learning microservice. The system enforces database-backed Role-Based Access Control (RBAC) across four roles (`ADMIN`, `TREASURER`, `COMMITTEE_MEMBER`, `RESIDENT`), automates April–March financial-year accounting with `₹100` late fees and MySQL Maker-Checker triggers, supports secure document uploads and PDF/Excel exports, and integrates explainable AI forecasting and anomaly detection without mixing predicted or demo data into actual financial records.

---

## 2. Introduction
Housing societies collect monthly maintenance dues from resident families and spend funds on security, housekeeping, electricity, water, lift maintenance, repairs, and community events. Transparency and financial discipline are critical because society funds belong to all residents. This project replaces manual registers and spreadsheets with a centralized web platform that records every due, payment, expense request, approval, budget, and document with full auditability and AI-assisted financial planning.

---

## 3. Problem Statement
Housing societies commonly face:
1. Manual maintenance billing and inconsistent tracking of partial payments and late fees.
2. Lack of Maker-Checker controls, allowing unilateral expense recording without independent approval.
3. Scattered paper bills and receipts with no secure role-based document access.
4. Difficulty generating accurate April–March financial-year and budget-versus-actual reports.
5. Zero forward-looking visibility into upcoming monthly expenses or unusual spending spikes.

---

## 4. Existing System and Its Limitations
- **Manual Ledgers / Spreadsheets:** Prone to formula errors, accidental overwrites, and no concurrent multi-user locking.
- **No Role Isolation:** Residents cannot securely view only their own family dues without exposing other families' data.
- **Weak Auditability:** No immutable trail of who created, approved, or rejected an expense.
- **Reactive Budgeting:** Committees only discover overspending after funds are already exhausted.

---

## 5. Proposed System
The proposed system provides a three-service web application backed by MySQL 8:
- **React + Vite Frontend:** Role-aware single-page application with lazy-loaded pages, charts, exports, and a dedicated Resident Portal.
- **Node.js + Express Backend:** REST API with `HS256` JWT authentication, live DB-backed RBAC, parameterized SQL, PDF/Excel report generation, private document management, scheduled IST maintenance reminders, and SMTP email delivery.
- **Python FastAPI AI Service:** Stateless ML microservice protected by `X-Internal-API-Key` for 1/3/6-month expense forecasting, model comparison, Modified Z-Score anomaly detection, and maintenance collection forecasting.

---

## 6. Objectives
1. Automate monthly maintenance generation (10th due date, `₹100` late fee) and partial/full payment tracking.
2. Enforce Maker-Checker governance on expense requests at both API and MySQL trigger levels.
3. Provide April–March financial-year reporting across 9 report types with PDF and Excel exports.
4. Deliver secure document upload, preview, and download with magic-byte validation and role isolation.
5. Integrate honest, explainable AI expense prediction that never fabricates forecasts when historical data is sparse.

---

## 7. Scope of the Project
- **In Scope:** User/Flat/Family management, Maintenance billing & payments, Expenses/Invoices/Approvals, Activities & Budgets, 9 Financial Reports + PDF/Excel exports, Document management, Notifications/Announcements/SMTP retries, AI Expense Prediction & Financial Intelligence, Audit logging.
- **Out of Scope:** Online payment gateway (UPI/card checkout), multi-society SaaS tenancy, native mobile apps.

---

## 8. Functional Requirements
- **FR1:** Authenticate users via email/password (`bcryptjs`) and issue `HS256` JWT tokens.
- **FR2:** Enforce 4-role permissions (`ADMIN`, `TREASURER`, `COMMITTEE_MEMBER`, `RESIDENT`).
- **FR3:** Manage flats, families, and active/inactive user accounts.
- **FR4:** Generate monthly maintenance dues, apply `₹100` late fees, record partial/full payments, and reject overpayments.
- **FR5:** Submit expense requests, attach invoices, enforce Maker-Checker approval/rejection, and record paid expenses.
- **FR6:** Manage society activities and April–March category/annual budgets.
- **FR7:** Generate 9 financial reports and export PDF/XLSX files (`ADMIN`/`TREASURER` only).
- **FR8:** Upload, preview, download, and archive PDF/PNG/JPEG documents securely.
- **FR9:** Send in-app notifications, announcements, scheduled maintenance reminders, and SMTP emails.
- **FR10:** Run AI expense predictions, model comparison, budget risk analysis, anomaly detection, and collection forecasting.

---

## 9. Non-Functional Requirements
- **Security:** `HS256` JWT pinning, DB-backed RBAC, parameterized SQL, rate limiting, security headers, private file storage, `X-Internal-API-Key` for AI.
- **Performance:** `mysql2` connection pooling, `Promise.all` parallel dashboard queries, bounded in-memory TTL caching, composite DB indexes, Vite lazy-loaded routes.
- **Reliability:** Transactional `COMMIT`/`ROLLBACK`, fail-closed AI client timeouts, graceful SMTP fallback when unconfigured.
- **Maintainability:** Modular MVC-service-model backend structure, automated unit/integration tests, and reversible SQL migrations.

---

## 10. Technology Stack
- **Frontend:** React 19, Vite 8, Tailwind CSS v4, React Router DOM 7, Axios, Recharts 3, Lucide React
- **Backend:** Node.js (ES Modules), Express 4.21.2, `mysql2` 3.12.0, `jsonwebtoken` 9.0.3, `bcryptjs` 3.0.3, `multer` 2.5.0, `pdfkit` 0.21.0, `exceljs` 4.4.0 (`unzipper` 0.12.5, `uuid` 11.1.1), `node-cron` 4.6.0, `nodemailer` 11.1.0
- **Database:** MySQL 8 (`society_financial_db` — 21 tables, 33 foreign keys, 2 triggers)
- **AI Service:** Python 3, FastAPI 0.168.3, Uvicorn 0.58.0, Pydantic 2.14.4, Pandas 3.1.2, NumPy 2.5.5, Scikit-learn 1.10.0

---

## 11. System Architecture
The React SPA (`:5173`) communicates over HTTP/HTTPS with the Express REST API (`:5001`) using `Bearer <JWT>`. Express owns all MySQL (`:3306`) queries, private document storage (`backend/storage/documents/`), `node-cron` scheduling, and Gmail SMTP (`smtp.gmail.com:587`). When AI analytics are requested, Express aggregates anonymized records from MySQL and calls FastAPI (`:8000`) with `X-Internal-API-Key`.

*(See [PROJECT_DIAGRAMS.md](PROJECT_DIAGRAMS.md) for the System Architecture diagram.)*

---

## 12. Module Description
1. **Authentication & Users (`auth`, `users`):** Login, `/auth/me`, user creation, role assignment, activation/deactivation.
2. **Flats & Families (`flats`, `families`):** Flat inventory, wing organization, family assignment, duplicate active-flat prevention.
3. **Maintenance Management (`maintenance`):** Monthly due generation, `₹100` late fee automation, payment recording, defaulter tracking, Resident Portal (`MyMaintenancePage.jsx`).
4. **Expenses & Maker-Checker (`expenses`):** Categories, vendors, expense requests, invoices, Maker-Checker approvals, paid expense recording.
5. **Activities & Budgets (`activities`, `budgets`):** Activity proposals/approvals and April–March budget utilization.
6. **Dashboard & Reports (`dashboard`, `reports`):** KPI overview, analytics charts, 9 report types, PDF & Excel exports.
7. **Documents (`documents`):** Secure upload, magic-byte validation, preview, download, archive/delete, and object-level RBAC.
8. **Notifications & Email (`notifications`, `announcements`):** Bell dropdown, unread counts, preferences, announcements, IST reminder scheduler, SMTP retry queue.
9. **AI Prediction & Financial Intelligence (`predictions`, `intelligence`):** 1/3/6-month forecasts, model comparison, budget overrun risk, Modified Z-Score anomaly detection, collection forecasting.

---

## 13. Database Design
The MySQL 8 database (`society_financial_db`, `InnoDB`, `utf8mb4_unicode_ci`) comprises **21 tables**, **33 foreign keys**, and **2 triggers**:
- **Core & Governance:** `roles`, `users`, `flats`, `families`, `audit_logs`
- **Maintenance:** `maintenance_dues` (generated `total_due` and `outstanding_amount`), `maintenance_payments`
- **Expenses & Budgets:** `expense_categories`, `vendors`, `activities`, `expense_requests`, `invoices`, `expense_approvals`, `expenses`, `budgets`
- **AI:** `expense_predictions`, `ai_model_evaluations`
- **Communication & Documents:** `notifications`, `announcements`, `notification_preferences`, `documents`
- **Triggers:** `trg_prevent_self_approval` and `trg_require_approved_expense`.

---

## 14. ER Diagram
See **Section 2 (Database ER Diagram)** in [PROJECT_DIAGRAMS.md](PROJECT_DIAGRAMS.md).

---

## 15. Data Flow Diagrams
See **Section 4 (Level 0 DFD)** and **Section 5 (Level 1 DFD)** in [PROJECT_DIAGRAMS.md](PROJECT_DIAGRAMS.md).

---

## 16. UML Use Case Diagram
See **Section 3 (Use Case Diagram)** in [PROJECT_DIAGRAMS.md](PROJECT_DIAGRAMS.md).

---

## 17. Implementation Details
- **April–March Financial Year:** Computed consistently via `getFinancialYear()` in `backend/src/utils/financialYear.js`.
- **Route Code Splitting:** `AppRoutes.jsx` uses `React.lazy()` and `<Suspense>` with Vite `manualChunks` (`charts-vendor`, `react-vendor`, `router-vendor`, `http-vendor`, `icons-vendor`).
- **Performance Caching:** `memoryCache.js` caches dashboard overview (`15s`) and model comparison (`60s`) with automatic prefix invalidation after maintenance, expense, budget, or prediction mutations.

---

## 18. AI-Based Expense Prediction Methodology
1. **Aggregation & Data-Quality Gate:** Node.js aggregates finalized `expenses` by calendar month and category. If fewer than 3 recorded months exist (live DB currently has 6 sparse records across 57 months), the pipeline returns `INSUFFICIENT` and `persisted: false` rather than fabricating forecasts.
2. **Models Evaluated:** `HistoricalAverage`, `MovingAverage3M`, `LinearRegression`, and `RidgeRegression`.
3. **Time-Based Validation:** Walk-forward evaluation on the isolated 36-month demo dataset (`ai-service/data/demo_expenses.csv`) compares models using `MAE`, `RMSE`, and `MAPE` without data leakage.
4. **Financial Intelligence:** Combines budget overrun pace checks, Modified Z-Score anomaly detection, and maintenance collection forecasting.

---

## 19. Security and Role-Based Access Control
- `HS256` JWT pinning, `bcryptjs` hashing, live DB role/status check in `authorizeRoles`, and `LOGIN_FAILED` / `ACCESS_DENIED` audit logging.
- Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `CORP`, `no-store`), sliding-window rate limiting, `100kb` JSON limit, parameterized SQL, Excel formula-injection sanitization (`sanitizeSpreadsheetCell`), magic-byte upload checks, private file storage, and `X-Internal-API-Key` for FastAPI.

---

## 20. Testing and Results
- **Backend Unit & Integration Tests (`node --test` across 11 suites):** `64 / 64 PASS`
- **Live End-to-End Integration Tests (`e2e.live.test.js`):** `8 / 8 PASS`
- **FastAPI AI Service Tests (`unittest`):** `29 / 29 PASS`
- **Total Automated Tests:** **`101 / 101 PASS`**
- **Frontend Lint & Build:** `oxlint` `0` errors; `vite build` `299 ms`
- **Dependency Audits:** `0` vulnerabilities in `backend` (`npm audit`), `frontend` (`npm audit`), and `ai-service` (`pip-audit`).
- **Fresh DB Migration Test (Phase 10.2.1):** `21` tables, `33` FKs, `2` triggers, and runtime least-privilege user verified on disposable DB.
- **Note on Manual Chrome Walkthrough:** Automated Chrome visual inspection was **BLOCKED** (`DevToolsActivePort` missing) and requires manual browser execution before final submission.

---

## 21. Screenshots
*(Insert captured Chrome screenshots here during manual walkthrough:)*
- **[Placeholder 1]:** Login Page (`LoginPage.jsx`)
- **[Placeholder 2]:** Admin Dashboard & KPI Charts (`DashboardPage.jsx`)
- **[Placeholder 3]:** Maintenance Dues & Payment Recording (`MaintenancePage.jsx`)
- **[Placeholder 4]:** Expense Requests & Maker-Checker Approval (`ExpensesPage.jsx`)
- **[Placeholder 5]:** AI Predictions & Model Comparison (`PredictionsPage.jsx`)
- **[Placeholder 6]:** Financial Intelligence (`IntelligencePage.jsx`)
- **[Placeholder 7]:** Financial Reports & PDF/Excel Export (`ReportsPage.jsx`)
- **[Placeholder 8]:** Document Upload & Preview (`DocumentManagementPage.jsx`)
- **[Placeholder 9]:** Notifications & Announcements (`NotificationsPage.jsx`)
- **[Placeholder 10]:** Resident Portal (`MyMaintenancePage.jsx`)

---

## 22. Limitations
1. Sparse live historical expenses (`6` records) trigger honest `INSUFFICIENT` forecast status until more monthly data accumulates.
2. Free-tier cloud hosting uses ephemeral local disk for `backend/storage/documents/` unless a Persistent Disk or S3/R2 is attached.
3. In-memory rate limiting and TTL caching are single-instance scoped.
4. Real-inbox email delivery awaits an explicit authorized test recipient (SMTP `verify()` succeeded).

---

## 23. Future Enhancements
1. Online payment gateway integration (UPI / Razorpay) with webhook reconciliation.
2. Cloud object storage (S3 / Cloudflare R2) for uploaded receipts and invoices.
3. Redis-backed distributed caching and rate limiting for multi-instance scaling.
4. Automated monthly retraining of ML models as live society expense history grows.

---

## 24. Conclusion
The **Society Financial Management System with AI-Based Future Expense Prediction** successfully delivers a secure, transparent, and auditable platform for residential society accounting, Maker-Checker governance, document management, and explainable AI financial intelligence.

---

## 25. References
1. React Documentation — https://react.dev/
2. Vite Documentation — https://vite.dev/
3. Express.js Documentation — https://expressjs.com/
4. MySQL 8.0 Reference Manual — https://dev.mysql.com/doc/refman/8.0/en/
5. FastAPI Documentation — https://fastapi.tiangolo.com/
6. Scikit-learn Documentation — https://scikit-learn.org/stable/

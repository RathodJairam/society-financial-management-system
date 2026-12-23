# Project Viva Questions and Answers (62 Questions)

**Project:** Society Financial Management System with AI-Based Future Expense Prediction

---

## A. Project Overview (1–6)
1. **Why did you select this project?**
   - Housing societies handle real recurring money every month, yet most still rely on error-prone spreadsheets. Building a transparent, Maker-Checker financial system with AI forecasting solves a practical real-world problem.
2. **What problem does it solve?**
   - It eliminates manual billing errors, automates `₹100` late fees, enforces independent expense approvals, isolates resident data, and provides predictive expense insights.
3. **What makes your project different from a normal society management app?**
   - It enforces Maker-Checker governance at both the Express API and MySQL trigger levels, includes 9 April–March financial reports with PDF/Excel exports, and integrates a dedicated Python FastAPI ML service with honest insufficient-data handling.
4. **Who are the four user roles?**
   - `ADMIN`, `TREASURER`, `COMMITTEE_MEMBER`, and `RESIDENT`.
5. **What financial year format does the system use?**
   - The Indian April–March financial year (e.g., `2026-2027`), computed consistently by `financialYear.js`.
6. **How is the project structured?**
   - Three decoupled services (`frontend/`, `backend/`, `ai-service/`) plus `database/` SQL schemas and migrations.

## B. Frontend Technologies (7–13)
7. **Why did you use React?**
   - React's component architecture makes it easy to build reusable UI elements (tables, modals, KPI cards) and role-specific views.
8. **Why Vite instead of Create React App?**
   - Vite offers instant dev startup and fast production bundling (`~300 ms`) with ES modules and Rollup/Rolldown chunking.
9. **How did you optimize the React bundle size?**
   - Using `React.lazy()` and `<Suspense>` for route-level code splitting in `AppRoutes.jsx` plus `manualChunks` in `vite.config.js` (`charts-vendor`, `react-vendor`, etc.).
10. **Where is the JWT token stored on the frontend?**
    - In `sessionStorage` (`sf_access_token` in `api.js`), which clears when the browser tab/session closes.
11. **How does the frontend handle unauthorized API responses?**
    - An Axios response interceptor catches `401` on protected endpoints, clears the stored token, and dispatches `sf:unauthorized` to log the user out cleanly.
12. **Which charting library is used and why?**
    - `recharts`, because it provides responsive, declarative React components for bar, line, and pie charts.
13. **How is SPA routing handled in production (Vercel)?**
    - `frontend/vercel.json` rewrites all non-file routes (`/(.*)`) to `/index.html` so refreshing nested routes does not return `404`.

## C. Backend Technologies (14–20)
14. **Why Node.js and Express?**
    - Node.js handles concurrent I/O-bound REST API requests efficiently, uses ES Modules matching React, and integrates cleanly with `mysql2/promise`.
15. **What architectural pattern does the backend follow?**
    - Routes → Middleware (Auth, RBAC, Validators, Rate Limit) → Controllers → Services (business logic & transactions) → Models (parameterized SQL) → Global `errorHandler`.
16. **How do you validate incoming requests?**
    - Dedicated validator functions check types, date ranges, IDs, and enums before controllers execute, throwing `ApiError` (`400`).
17. **How does `errorHandler` protect production environments?**
    - When `NODE_ENV === 'production'`, stack traces are omitted from JSON responses.
18. **What does `app.set('trust proxy', 1)` do?**
    - In production behind Render/Nginx reverse proxies, it lets Express read the real client IP for rate limiting and `audit_logs`.
19. **How are scheduled maintenance reminders implemented?**
    - `node-cron` runs a daily IST (`Asia/Kolkata`) job in `scheduler.service.js` that sends pre-due notices (5th–10th) and overdue notices (11th+) using idempotency keys.
20. **How does caching work in the backend?**
    - `memoryCache.js` provides a bounded (`200` entries) TTL cache (`15s` for dashboard overview, `60s` for model comparison) with prefix invalidation on financial mutations.

## D. Database and SQL (21–29)
21. **Why MySQL 8?**
    - Financial data is relational and requires strict ACID transactions, foreign keys, check constraints, and triggers.
22. **How many tables, foreign keys, and triggers exist?**
    - `21` tables, `33` foreign keys, and `2` triggers (`trg_prevent_self_approval`, `trg_require_approved_expense`).
23. **How do you prevent SQL injection?**
    - Every query uses parameterized `?` placeholders via `mysql2/promise`—never string concatenation of user input.
24. **What are generated columns in `maintenance_dues`?**
    - `total_due` and `outstanding_amount` are MySQL generated columns computed automatically from `base_amount`, `late_fee`, and `amount_paid`.
25. **How does the database enforce Maker-Checker?**
    - `trg_prevent_self_approval` (`BEFORE INSERT ON expense_approvals`) raises `SQLSTATE 45000` if `requested_by = checker_id`.
26. **How does the database prevent recording unapproved expenses?**
    - `trg_require_approved_expense` (`BEFORE INSERT ON expenses`) raises `SQLSTATE 45000` unless the request has an `APPROVED` decision.
27. **How do you handle multi-step financial writes?**
    - Inside explicit `connection.beginTransaction()`, `connection.commit()`, and `connection.rollback()` blocks.
28. **Why is `DB_SSL=true` supported?**
    - Managed cloud MySQL providers (like Aiven) require TLS encryption for remote database connections.
29. **Why does the runtime DB user have restricted privileges?**
    - Following least privilege, `society_app` only needs `SELECT, INSERT, UPDATE, DELETE` in production—not `DROP` or `ALTER`.

## E. Authentication & Authorization (30–35)
30. **How are passwords stored?**
    - Hashed using `bcryptjs` (never stored or logged in plaintext).
31. **How is JWT verification hardened?**
    - `jwt.js` pins `algorithms: ['HS256']` to prevent algorithm-confusion attacks, and `env.js` requires `JWT_SECRET >= 32` characters in production.
32. **What happens if an Admin deactivates a user who already has a valid JWT?**
    - `authorizeRoles` queries MySQL (`findUserById`) on every protected request and immediately rejects deactivated users with `401`.
33. **What happens when an inactive user tries to log in?**
    - `loginUser` logs `LOGIN_FAILED` (`ACCOUNT_INACTIVE`) to `audit_logs` and returns `403`.
34. **How is Resident data isolation enforced?**
    - Residents are blocked (`403`) from society-wide dashboards/exports and restricted to their own `family_id` maintenance and permitted documents.
35. **Can a `COMMITTEE_MEMBER` export PDF or Excel reports?**
    - No. PDF/Excel exports are restricted to `ADMIN` and `TREASURER` (`403` for `COMMITTEE_MEMBER` and `RESIDENT`).

## F. Maker-Checker & Financial Rules (36–40)
36. **Walk through the Maker-Checker expense workflow.**
    - A Maker (`ADMIN` or `TREASURER`) submits an expense request (`PENDING`). A different Checker (`ADMIN` or `COMMITTEE_MEMBER`) approves or rejects it. Only `APPROVED` requests can be paid and inserted into `expenses`.
37. **Are pending or rejected expense requests included in total recorded expenses?**
    - No. Actual spending totals read strictly from the `expenses` table.
38. **How is the `₹100` late fee applied?**
    - Maintenance dues are due on the 10th of the billing month; late payments incur a `₹100` late fee.
39. **What prevents duplicate monthly dues for the same family?**
    - Unique constraint `uq_due_family_period (family_id, billing_year, billing_month)` plus pre-check in `maintenance.service.js`.
40. **What prevents overpayment on a maintenance due?**
    - `recordMaintenancePayment` validates the payment against `outstanding_amount` inside a transaction and rejects overpayments.

## G. AI, Machine Learning & API Integration (41–50)
41. **Why is the AI service written in Python FastAPI instead of Node.js?**
    - Python provides `Pandas`, `NumPy`, and `Scikit-learn` for time-series regression and statistical anomaly detection, while FastAPI exposes fast typed endpoints.
42. **How does Node.js authenticate with FastAPI?**
    - By sending the `X-Internal-API-Key` header, verified in FastAPI with constant-time `hmac.compare_digest` (fail-closed `401`/`503`).
43. **Does FastAPI connect directly to MySQL?**
    - No. FastAPI is stateless; Node.js fetches and anonymizes historical aggregates from MySQL and sends them to FastAPI.
44. **Which ML models are compared in the AI pipeline?**
    - `HistoricalAverage`, `MovingAverage3M`, `LinearRegression`, and `RidgeRegression`.
45. **How is the best model selected?**
    - Using time-based walk-forward evaluation (`MAE`, `RMSE`, `MAPE`) without future data leakage.
46. **What happens when live society historical data is insufficient?**
    - The data-quality gate returns `INSUFFICIENT` with `persisted: false` instead of fabricating predictions or mixing demo data into MySQL.
47. **How does anomaly detection work?**
    - FastAPI separates recurring vs. non-recurring expenses and applies Modified Z-Score (with MAD fallback) to flag unusual spending for human review—never auto-labeling fraud.
48. **What happens if the AI service is offline or times out?**
    - `aiClient.service.js` catches network errors (`503`) and `AbortError` timeouts (`504`) cleanly without crashing the backend.
49. **How does Budget Overrun Prediction work?**
    - `intelligence.service.js` checks elapsed April–March months and recorded-month coverage; if coverage is sparse, it returns `INSUFFICIENT_DATA` instead of misleading annual projections.
50. **How does Maintenance Collection Forecasting work?**
    - It reconciles `maintenance_dues` and `maintenance_payments` aggregates (never sending PII to FastAPI) and evaluates collection rate and payment trends.

## H. Documents, Exports, Security, Testing & Deployment (51–62)
51. **How are PDF and Excel reports generated?**
    - Server-side via `pdfkit` (`PDF`) and `exceljs` (`XLSX`) from the same report engine so figures match the dashboard.
52. **What is Excel formula injection and how do you prevent it?**
    - Malicious strings starting with `=`, `+`, `-`, or `@` can execute formulas in Excel; `sanitizeSpreadsheetCell()` prefixes them safely.
53. **How do you validate uploaded documents?**
    - `fileSecurity.js` checks file extensions, size limits, and actual **magic bytes** (`PDF`, `PNG`, `JPEG`) to block MIME spoofing and executables.
54. **Can uploaded files be accessed via a public URL?**
    - No. Files live in private `backend/storage/documents/` and are served only through authenticated, RBAC-checked `/api/documents/:id/preview` and `/download` endpoints.
55. **How are duplicate notifications prevented?**
    - Using a unique `idempotency_key` column (`uq_notifications_idempotency`) in `notifications`.
56. **What happens if SMTP email is not configured or fails?**
    - `email.service.js` safely marks emails `SKIPPED` or `FAILED`, increments `retry_count`, and lets in-app notifications continue working.
57. **How was the `exceljs` vulnerability in Phase 10.3 fixed?**
    - Using scoped `overrides` in `backend/package.json` (`unzipper: ^0.12.5`, `uuid: ^11.1.1`) without downgrading `exceljs@4.4.0`, verified by `npm ci` and `npm audit` (`0` vulnerabilities).
58. **What automated tests exist in the project?**
    - `64` backend unit/integration tests (`node --test`), `8` live E2E tests (`e2e.live.test.js`), and `29` FastAPI `unittest` tests (`101/101` passing).
59. **What did the Phase 10.2.1 fresh database migration test prove?**
    - Running `schema.sql` and the 4 `*_up.sql` migrations on a clean database produced the exact `21` tables, `33` FKs, `99` index entries, and `2` triggers.
60. **Which hosting platforms are planned for production?**
    - Vercel (React frontend), Render (Node.js backend + Python FastAPI), and Aiven for MySQL (`DB_SSL=true`).
61. **What are the main deployment limitations on free tiers?**
    - Render free tier has ~30–50s cold starts and an ephemeral filesystem (requiring a Persistent Disk or S3/R2 for uploaded documents).
62. **What future enhancements would you add next?**
    - Online UPI/Razorpay payments, cloud object storage for documents, Redis for distributed caching/rate limiting, and continuous ML retraining as live society data grows.

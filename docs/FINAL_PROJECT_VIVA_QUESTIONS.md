# Final Project Viva Questions & Answers

**Project:** Society Financial Management System with AI-Based Expense Prediction

---

### 1. React
- **Q:** Why did you use React with Vite and lazy loading?
- **A:** React provides reusable component-based UI for role-specific views, Vite gives fast bundling (`294 ms` production build), and `React.lazy()` + `Suspense` splits heavy pages (like Charts and AI Predictions) into separate chunks so initial load stays fast.

### 2. Node.js
- **Q:** Why use Node.js (ES Modules) for the backend?
- **A:** Node.js handles concurrent I/O-bound API requests efficiently, shares JavaScript/JSON conventions with React, and uses `mysql2/promise` connection pooling with `Promise.all` for parallel database queries.

### 3. Express.js
- **Q:** How are requests structured in your Express backend?
- **A:** Routes → Security/Auth/RBAC/Validator middleware → Controllers → Services (business logic & DB transactions) → Models (parameterized SQL) → Centralized error handler.

### 4. MySQL
- **Q:** How do you prevent SQL injection and ensure financial data integrity?
- **A:** Every query uses parameterized `?` placeholders via `mysql2/promise`, multi-step writes run inside `BEGIN`/`COMMIT`/`ROLLBACK` transactions, and foreign keys + triggers enforce referential and approval integrity.

### 5. FastAPI
- **Q:** Why is the AI service a separate Python FastAPI microservice instead of running inside Node.js?
- **A:** Python has mature ML libraries (`Pandas`, `NumPy`, `Scikit-learn`). Keeping FastAPI stateless and isolated lets Node.js own all DB access, auth, and RBAC while FastAPI focuses purely on ML math over anonymized aggregates.

### 6. JWT (JSON Web Tokens)
- **Q:** How is JWT authentication secured in your system?
- **A:** Tokens are signed and verified with pinned `HS256` algorithm (`jwt.js`), checked against active user status and role in MySQL on every protected request, and failed logins are recorded in `audit_logs`.

### 7. RBAC (Role-Based Access Control)
- **Q:** What are the four roles and how is Resident isolation enforced?
- **A:** `ADMIN`, `TREASURER`, `COMMITTEE_MEMBER`, and `RESIDENT`. Residents are blocked (`403`) from society-wide dashboards, exports, and other families' maintenance or document records via ownership checks in services/models.

### 8. REST APIs
- **Q:** How do you validate API inputs and handle errors consistently?
- **A:** Dedicated validators check query params, IDs, dates, and payloads before controllers run, throwing `ApiError` instances caught by a centralized `errorHandler` that hides stack traces in production.

### 9. AI Prediction
- **Q:** How does the AI predict future expenses when actual society data is sparse?
- **A:** It enforces a data-quality gate. If actual recorded months are insufficient (currently `6` sparse months), it returns `INSUFFICIENT` and `persisted: false` rather than fabricating numbers. Model accuracy is demonstrated separately on an isolated `36`-month demo dataset.

### 10. Machine Learning Models
- **Q:** Which ML models are implemented and how is the best model selected?
- **A:** `HistoricalAverage`, `MovingAverage3M`, `LinearRegression`, and `RidgeRegression`. They are compared using time-based walk-forward evaluation (`MAE`, `RMSE`, `MAPE`) without future data leakage.

### 11. Database Triggers
- **Q:** What do your MySQL triggers enforce?
- **A:** `trg_prevent_self_approval` blocks a requester from approving their own expense request at the DB level, and `trg_require_approved_expense` ensures an actual `expenses` row can only be recorded for an `APPROVED` request.

### 12. Maker-Checker Workflow
- **Q:** How does Maker-Checker work for expenses?
- **A:** One authorized user (Maker) submits an expense request (`PENDING`). A different authorized user (Checker) must approve or reject it before payment can be recorded into `expenses`, preventing unilateral fund disbursement.

### 13. PDF and Excel Generation
- **Q:** How do you generate PDF/Excel reports safely?
- **A:** Both formats are generated server-side from the same report engine (`ADMIN`/`TREASURER` only) with `₹` INR formatting, and Excel cells pass through `sanitizeSpreadsheetCell` to neutralize CSV/formula-injection payloads (`=`, `+`, `-`, `@`).

### 14. Security
- **Q:** What document and API security controls are implemented?
- **A:** Security headers (`nosniff`, `DENY`), rate limiting (`429`), magic-byte file signature validation (PDF/PNG/JPEG only), path-traversal prevention, private non-public file storage, and `X-Internal-API-Key` authentication between Node.js and FastAPI.

### 15. Performance Optimization
- **Q:** What measurable performance improvements were achieved in Phase 9.7?
- **A:** Parallelizing `getOverviewStats` queries with `Promise.all` and adding bounded TTL caching (`memoryCache.js`) with mutation invalidation reduced `GET /api/dashboard/overview` average latency from `20.84 ms` to `2.56 ms` (`c=1`) and `GET /api/predictions/model-comparison` from `41.47 ms` to `2.40 ms` (`c=10`), alongside a `maintenance_payments(payment_date)` index.

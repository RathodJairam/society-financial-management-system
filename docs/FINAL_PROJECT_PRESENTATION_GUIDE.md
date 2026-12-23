# Final Project Presentation Guide

**Project Title:** Society Financial Management System with AI-Based Expense Prediction  
**Recommended Slide Count:** 17 Slides (10–12 Minutes)

---

## Slide-by-Slide Structure

1. **Title Slide:** Project title, student name, roll number, department (CSE 3rd Year), guide name, and academic year.
2. **Introduction:** Overview of residential housing society financial operations—monthly maintenance, vendor expenses, budgets, and resident transparency.
3. **Problem Statement:** Manual spreadsheets and disconnected tools cause calculation errors, missed late fees, weak approval accountability, and zero predictive insight.
4. **Existing System Limitations:** No role-based access control, no Maker-Checker enforcement, manual April–March reporting, scattered invoices, and reactive budgeting.
5. **Proposed System:** A unified web platform combining Express + MySQL transactional accounting, 4-role RBAC, document management, notifications, and a stateless FastAPI AI engine.
6. **Objectives:**
   - Automate April–March maintenance billing and `₹100` late fees.
   - Enforce Maker-Checker governance at API and database trigger levels.
   - Provide 9 financial reports with PDF/Excel exports.
   - Deliver explainable AI expense forecasting, anomaly detection, and budget risk analysis.
7. **Technology Stack:** React 19 + Vite + Tailwind CSS v4 | Node.js + Express | MySQL (`society_financial_db`) | Python + FastAPI + Scikit-learn | Nodemailer + Node-cron.
8. **System Architecture:** Four-tier diagram: React (`:5173`) → Express REST API (`:5001`, JWT + RBAC + Rate Limit + Cache) → MySQL (`:3306`) & Private Document Storage, plus Express → FastAPI (`:8000`, `X-Internal-API-Key`).
9. **Main Modules:** Auth & RBAC, Flats & Families, Maintenance, Expenses & Maker-Checker Approvals, Activities & Budgets, Reports & PDF/Excel Exports, Documents, Notifications & Scheduler, AI Predictions & Financial Intelligence.
10. **Database Design:** Normalized MySQL schema (`20+` tables, foreign keys, composite indexes) and two database triggers (`trg_prevent_self_approval`, `trg_require_approved_expense`).
11. **AI Expense Prediction & Financial Intelligence:**
    - Preprocessing & data-quality gate (`INSUFFICIENT` when `< 3` or `< 12` months).
    - Models: `HistoricalAverage`, `MovingAverage3M`, `LinearRegression`, `RidgeRegression` evaluated via time-based walk-forward validation on isolated `36`-month demo data.
    - Explainable Financial Intelligence: Budget overrun risk, Modified Z-Score anomaly detection, and collection forecasting.
12. **Security Features:** `HS256` JWT pinning, `bcryptjs` hashing, DB-backed RBAC, failed-login audit logging, rate limiting, security headers, magic-byte file validation, formula-injection sanitization in Excel, and `X-Internal-API-Key` for AI.
13. **Performance Optimization:** `Promise.all` parallel queries in dashboard overview (`20.84 ms` → `2.56 ms` avg), bounded TTL caching with mutation invalidation, `maintenance_payments(payment_date)` index, and Vite route-level lazy loading (`294 ms` build).
14. **Live Demonstration:** Walkthrough of Admin, Treasurer, Committee Member, and Resident workflows, PDF/Excel export, Document preview, and AI dashboard.
15. **Results:** `101/101` automated tests passing (`64` backend unit/integration + `8` live E2E + `29` FastAPI), `0` lint errors, and verified dashboard/report consistency.
16. **Future Enhancements:** Online payment gateway (UPI/Razorpay) integration, Redis-backed distributed caching/rate-limiting for multi-instance deployment, and continuous retraining as live society months accumulate.
17. **Conclusion:** Delivers a secure, transparent, high-performance, and explainable financial management platform tailored for housing societies.

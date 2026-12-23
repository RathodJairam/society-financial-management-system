# Project Presentation Structure (15 Slides)

**Project Title:** Society Financial Management System with AI-Based Future Expense Prediction

---

### Slide 1: Title
- **Bullets:** Project Title | Third-Year CSE Individual Engineering Project | Technology: React, Node.js, MySQL, FastAPI.
- **Visual:** Clean title banner with system architecture badge.
- **Speaking Note:** "Good morning. My project is the Society Financial Management System with AI-Based Future Expense Prediction, built to modernize housing society accounting and budgeting."

### Slide 2: Introduction
- **Bullets:** Residential societies manage monthly maintenance, vendor bills, budgets, and events | Transparency and auditability are essential for resident trust.
- **Visual:** Role overview diagram (`ADMIN`, `TREASURER`, `COMMITTEE_MEMBER`, `RESIDENT`).
- **Speaking Note:** "Every housing society collects monthly maintenance and pays for recurring services like security, water, and repairs. This system brings all those workflows into one role-based web platform."

### Slide 3: Problem Statement
- **Bullets:** Manual spreadsheets cause calculation mistakes | No Maker-Checker approval enforcement | No resident self-service isolation | No forward-looking expense visibility.
- **Visual:** Comparison table (Manual Register vs. Digital Platform).
- **Speaking Note:** "Manual Excel sheets do not enforce who can approve an expense or stop someone from approving their own bill, and residents have no secure portal to check their dues."

### Slide 4: Proposed Solution
- **Bullets:** Three-tier web architecture | Automated April–March billing & `₹100` late fee | Maker-Checker approvals | Secure documents & reports | Stateless FastAPI AI engine.
- **Visual:** High-level system block diagram.
- **Speaking Note:** "We built a full-stack solution where React handles the UI, Express enforces security and accounting rules, MySQL stores normalized financial records, and FastAPI runs machine learning."

### Slide 5: Objectives
- **Bullets:** Automate monthly dues and late fees | Enforce Maker-Checker governance | Provide 9 financial reports + PDF/Excel exports | Deliver honest AI forecasting & anomaly detection.
- **Visual:** 4-pillar objective icons.
- **Speaking Note:** "Our main goal is financial accuracy and transparency—ensuring pending or unapproved expenses never appear in actual spending totals."

### Slide 6: Technology Stack
- **Bullets:** Frontend: React 19, Vite 8, Tailwind CSS v4, Recharts | Backend: Node.js, Express, `mysql2`, JWT, `bcryptjs` | Database: MySQL 8 | AI: Python, FastAPI, Pandas, Scikit-learn.
- **Visual:** Tech stack logo grid.
- **Speaking Note:** "JavaScript is used across frontend and backend for unified development, MySQL 8 guarantees ACID transactions, and Python FastAPI provides Scikit-learn ML capabilities."

### Slide 7: System Architecture
- **Bullets:** React (`:5173`) → Express (`:5001`) via Bearer JWT | Express → MySQL (`:3306`) & Private Storage | Express → FastAPI (`:8000`) via `X-Internal-API-Key`.
- **Visual:** System Architecture diagram from `PROJECT_DIAGRAMS.md`.
- **Speaking Note:** "Only the Node.js backend talks to MySQL and FastAPI. The browser never connects directly to the database or the AI service."

### Slide 8: Main Modules
- **Bullets:** Auth & Users | Flats & Families | Maintenance Billing | Expenses & Maker-Checker | Activities & Budgets | Reports & Exports | Documents | Notifications & AI.
- **Visual:** Module map diagram.
- **Speaking Note:** "The system is organized into modular services—including a dedicated Resident Portal where residents only see their own family's dues and approved activities."

### Slide 9: Database Design
- **Bullets:** 21 normalized InnoDB tables | 33 foreign keys | Generated columns (`total_due`, `outstanding_amount`) | 2 database triggers (`trg_prevent_self_approval`, `trg_require_approved_expense`).
- **Visual:** Simplified ER diagram from `PROJECT_DIAGRAMS.md`.
- **Speaking Note:** "Even if someone bypassed the API, MySQL triggers block self-approval and block recording an expense that was not approved."

### Slide 10: AI-Based Expense Prediction
- **Bullets:** Models: `HistoricalAverage`, `MovingAverage3M`, `LinearRegression`, `RidgeRegression` | Time-based walk-forward evaluation on 36-month demo data | Honest `INSUFFICIENT` gate for sparse live data | Budget risk & Modified Z-Score anomaly detection.
- **Visual:** AI Prediction Workflow diagram from `PROJECT_DIAGRAMS.md`.
- **Speaking Note:** "A key design rule is honesty: our live society database currently has 6 sparse expenses, so the AI returns `INSUFFICIENT` instead of fabricating numbers, while model comparison is demonstrated on an isolated 36-month demo dataset."

### Slide 11: Security and Maker-Checker
- **Bullets:** `HS256` JWT pinning & live DB role checks | `LOGIN_FAILED` & `ACCESS_DENIED` audit logs | Magic-byte file validation & private storage | Excel formula-injection sanitization | `0` known vulnerabilities after Phase 10.3.1 remediation.
- **Visual:** Expense Maker-Checker workflow diagram.
- **Speaking Note:** "Security is enforced in layers—from rate-limited login and DB-backed RBAC down to Excel cell sanitization and magic-byte file verification."

### Slide 12: Testing and Results
- **Bullets:** `64/64` Backend unit/integration tests | `8/8` Live E2E tests | `29/29` FastAPI tests (`101/101` total) | `0` lint errors | Fresh DB migration test passed (`21` tables, `33` FKs, `2` triggers).
- **Visual:** Test summary table.
- **Speaking Note:** "All 101 automated tests across backend, live E2E, and FastAPI pass, and a fresh database migration test confirmed our schema builds cleanly from scratch."

### Slide 13: Screenshots / Demonstration
- **Bullets:** Live walkthrough plan: Admin Dashboard → Treasurer Maintenance & Expense Submission → Committee Approval → Resident Portal → PDF/Excel Export & AI Predictions.
- **Visual:** Screenshot placeholders (`Login`, `Dashboard`, `Expenses`, `Predictions`, `Resident Portal`).
- **Speaking Note:** "During the live demo, we log in across all four roles to show how permissions, Maker-Checker approvals, reports, and AI insights work end-to-end."

### Slide 14: Future Enhancements
- **Bullets:** UPI / Razorpay online maintenance payments | S3/R2 cloud document storage | Redis distributed cache & rate limiting | Continuous ML retraining as live data grows.
- **Visual:** Roadmap arrow diagram.
- **Speaking Note:** "Future upgrades include online payment gateway integration and cloud object storage for production scaling."

### Slide 15: Conclusion
- **Bullets:** Delivers transparent, auditable society accounting | Enforces Maker-Checker governance | Integrates explainable AI without compromising financial data integrity.
- **Visual:** Key achievements summary card.
- **Speaking Note:** "In conclusion, this project provides a complete, secure, and practical solution for modern housing society financial management. Thank you—I am ready for questions."

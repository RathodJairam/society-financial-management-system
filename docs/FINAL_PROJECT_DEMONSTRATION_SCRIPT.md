# Final Project Demonstration Script (10–15 Minutes)

**Project:** Society Financial Management System with AI-Based Future Expense Prediction  
**URL:** `http://localhost:5173` (Backend `:5001`, FastAPI `:8000`, MySQL `society_financial_db`)

---

## Pre-Demo Quick Check (Before Panel Enters)
1. Confirm MySQL, FastAPI (`:8000/health`), Backend (`:5001/api/health` & `/api/health/db`), and Frontend (`:5173`) are running.
2. Open Google Chrome to `http://localhost:5173/login`.

---

## Step 1: Project Introduction (1 Minute)
- **Page:** Login Page (`http://localhost:5173/login`).
- **Action:** Point to the login screen without logging in yet.
- **What to Say:** *"Good morning. My third-year CSE project is the Society Financial Management System with AI-Based Future Expense Prediction. It solves transparency, Maker-Checker governance, and budgeting challenges for residential housing societies using React, Node.js, MySQL, and Python FastAPI."*

## Step 2: Problem Statement & Role Overview (1 Minute)
- **Page:** Login Page.
- **Action:** Explain that public registration is disabled—only Admin-provisioned accounts across 4 roles (`ADMIN`, `TREASURER`, `COMMITTEE_MEMBER`, `RESIDENT`) can log in.
- **What to Say:** *"Unlike manual spreadsheets, every user has a strict database-verified role, and Residents can never access society-wide financial ledgers or other families' records."*

## Step 3: Login & Admin Dashboard (2 Minutes)
- **Page:** `LoginPage` → `DashboardPage` (`http://localhost:5173/dashboard`).
- **Action:** Log in as `ADMIN` (`aarav.admin@example.local`). Switch the Financial Year filter (`2026-2027`) and scroll through KPI cards, monthly income/expense chart, and recent transactions. Briefly open **Users** (`/users`) and **Flats & Families** (`/flats-families`).
- **Result to Show:** Live KPIs matching MySQL, role-specific Admin sidebar, and user/flat management.
- **What to Say:** *"As Admin, I see the complete April–March financial year overview, collection rate, budget utilization, and can manage users, flats, and families."*

## Step 4: Maintenance Workflow (2 Minutes)
- **Page:** `MaintenancePage` (`http://localhost:5173/maintenance`).
- **Action:** Log out and log in as `TREASURER` (`meera.treasurer@example.local`), or demonstrate Maintenance dues list, filters, `₹100` late fee rule, and payment history.
- **Result to Show:** Monthly dues due on the 10th, automatic `₹100` late fee, partial/full payment status, and overpayment protection.
- **What to Say:** *"The Treasurer manages monthly maintenance billing. Each due is due on the 10th, late payments incur a ₹100 late fee, and the backend rejects any overpayment."*

## Step 5: Expense Request & Maker-Checker Approval (2.5 Minutes)
- **Page:** `ExpensesPage` (`http://localhost:5173/expenses`).
- **Action:** As `TREASURER`, submit a sample expense request (Maker). Note that self-approval is blocked. Log out, log in as `COMMITTEE_MEMBER` (`rohan.checker@example.local`), and approve or reject the pending request (Checker).
- **Result to Show:** `PENDING` → `APPROVED` transition; pending/rejected requests do not inflate actual `expenses` totals.
- **What to Say:** *"Here is Maker-Checker governance: the Treasurer submits the request, and a different Checker must approve it. Both our Express API and MySQL trigger `trg_prevent_self_approval` block anyone from approving their own request."*

## Step 6: Invoice & Document Management (1.5 Minutes)
- **Page:** `DocumentManagementPage` (`http://localhost:5173/documents`).
- **Action:** Upload a sample PDF/PNG invoice (or preview an existing uploaded document), click **Preview**, and show **Download**.
- **Result to Show:** In-app secure preview/download; explain magic-byte validation and private non-public storage (`backend/storage/documents/`).
- **What to Say:** *"Uploaded invoices are checked by magic bytes—not just file extension—stored privately outside public static folders, and served only after object-level RBAC verification."*

## Step 7: Reports, PDF/Excel Exports & Notifications (1.5 Minutes)
- **Page:** `ReportsPage` (`http://localhost:5173/reports`) and Topbar Bell / `NotificationsPage` (`/notifications`).
- **Action:** As `ADMIN` or `TREASURER`, switch between `SUMMARY` and `BUDGET_VS_ACTUAL`, then click **Export PDF** and **Export Excel**. Open the Topbar notification bell to show unread notifications.
- **Result to Show:** Downloaded PDF and `.xlsx` report with `₹` INR formatting matching Dashboard totals; unread badge updates on click.
- **What to Say:** *"We support 9 April–March report types with server-side PDF and Excel exports, including spreadsheet formula-injection sanitization."*

## Step 8: AI Prediction & Financial Intelligence (2 Minutes)
- **Page:** `PredictionsPage` (`/predictions`) and `IntelligencePage` (`/intelligence`).
- **Action:** Open AI Predictions, show the `INSUFFICIENT` notice on sparse live data (`6` recorded expenses), switch to the **Model Comparison** section (`HistoricalAverage`, `MovingAverage3M`, `LinearRegression`, `RidgeRegression`), then open **Financial Intelligence** (Budget Risk, Trends, Anomalies, Collection Forecast).
- **Result to Show:** Honest insufficient-data gate + explainable intelligence panels.
- **What to Say:** *"Our FastAPI ML service never fabricates predictions when live history is sparse—it returns `INSUFFICIENT` honestly, while model comparison is evaluated on an isolated 36-month demo dataset."*

## Step 9: Resident Portal & Security Isolation (1.5 Minutes)
- **Page:** `MyMaintenancePage` (`/my-maintenance`) and `UnauthorizedPage` (`/unauthorized`).
- **Action:** Log in as `RESIDENT` (`priya.resident@example.local`). Show `My Maintenance`, `Society Activities`, and `Profile`. Then type `http://localhost:5173/users` in the address bar.
- **Result to Show:** Resident sees only their own family dues/payments and is redirected to `/unauthorized` when attempting Admin routes.
- **What to Say:** *"Residents only see their own family's financial records. Attempting to visit `/users` or `/reports` is immediately blocked."*

## Step 10: Conclusion (30 Seconds)
- **What to Say:** *"To summarize, the system combines transactional MySQL accounting, Maker-Checker triggers, secure document/report handling, and explainable FastAPI AI with 101/101 passing automated tests. Thank you—I am happy to take questions."*

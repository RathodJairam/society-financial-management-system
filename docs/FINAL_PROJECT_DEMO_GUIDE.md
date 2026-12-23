# Final Project Demonstration Guide

**Project:** Society Financial Management System with AI-Based Expense Prediction  
**Audience:** Third-Year CSE Project Evaluation / Live Demo

---

## 1. Prerequisites & Startup Sequence

Start the four components in order:

### Step 1: MySQL Database
- Ensure MySQL is running locally and `society_financial_db` is populated.
- Verify connection parameters in `backend/.env` (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME=society_financial_db`).

### Step 2: Python FastAPI AI Service (Port `8000`)
```bash
cd society-financial-management/ai-service
source venv/bin/activate
uvicorn app.main:app --host 127.0.0.1 --port 8000
```
- Verify health: `http://localhost:8000/health` → `{"status":"healthy"}`

### Step 3: Node.js + Express Backend (Port `5001`)
```bash
cd society-financial-management/backend
npm run dev
```
- Verify API health: `http://localhost:5001/api/health`
- Verify DB health: `http://localhost:5001/api/health/db`

### Step 4: React + Vite Frontend (Port `5173`)
```bash
cd society-financial-management/frontend
npm run dev
```
- Open Chrome at `http://localhost:5173`

---

## 2. Demo Accounts (Enter Locally Configured Passwords)

| Role | Demo Email | Purpose in Demo |
|---|---|---|
| `ADMIN` | `aarav.admin@example.local` | Full system overview, users, approvals, AI, reports, documents |
| `TREASURER` | `meera.treasurer@example.local` | Maintenance collection, expense submission, exports |
| `COMMITTEE_MEMBER` | `rohan.checker@example.local` | Maker-Checker approval/rejection, read-only oversight |
| `RESIDENT` | `priya.resident@example.local` / `vikram.resident@example.local` | Resident portal, own dues, payment history, receipts |

*(If a demo password is forgotten, reset it privately using the CLI reset utility without storing plaintext passwords in files.)*

---

## 3. Recommended Four-Role Demonstration Sequence

1. **ADMIN (`aarav.admin@example.local`):**
   - Log in → show **Dashboard** KPIs, April–March FY filter, and charts.
   - Open **Users** and **Flats & Families** to show RBAC and society structure.
   - Open **Documents** → upload/preview a sample PDF or PNG invoice/receipt.
   - Open **Announcements & Notifications** → show Topbar notification bell and preferences.
2. **TREASURER (`meera.treasurer@example.local`):**
   - Open **Maintenance** → show monthly dues, `₹100` late fee rule, and payment recording.
   - Open **Expenses** → submit a new expense request (Maker step) and confirm self-approval is blocked.
   - Open **Reports** → generate `SUMMARY` or `BUDGET_VS_ACTUAL` and export **PDF** and **Excel (.xlsx)**.
3. **COMMITTEE_MEMBER (`rohan.checker@example.local`):**
   - Log in → approve or reject the pending expense request submitted by the Treasurer (Checker step).
   - Show read-only access to **Financial Intelligence**, **Reports**, and **Documents** (exports and user management are restricted).
4. **RESIDENT (`priya.resident@example.local`):**
   - Log in → show **Resident Portal** (`My Maintenance`, `Society Activities`, `Resident Profile`, `Notifications`).
   - Confirm only the resident's own family dues, payment history, and permitted documents are visible, and attempting `/users` or `/reports` redirects to `/unauthorized`.

---

## 4. Demonstrating AI Expense Prediction & Financial Intelligence

1. Open **AI Predictions**:
   - Explain that the system separates **actual recorded expenses** (`expenses` table) from **AI forecasts**.
   - Show that with sparse live society data (`6` recorded expenses), the system honestly returns `INSUFFICIENT` instead of fabricating numbers.
   - Show the **Model Comparison** tab (`HistoricalAverage`, `MovingAverage3M`, `LinearRegression`, `RidgeRegression`) evaluated on the isolated `36`-month demo dataset.
2. Open **Financial Intelligence**:
   - Show **Budget Overrun Risk**, **Financial Trends**, **Explainable Financial Summary**, **Expense Anomaly Detection** (Modified Z-Score), and **Maintenance Collection Forecasting**.

---

## 5. Common Errors & Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `401 Invalid email or password` | Wrong password or unseeded DB | Verify user is active in MySQL and reset password via CLI |
| AI Predictions shows `503` / unavailable | FastAPI not running or `AI_INTERNAL_API_KEY` mismatch | Start `uvicorn` on `:8000` and ensure `AI_INTERNAL_API_KEY` matches in `backend/.env` and `ai-service/.env` |
| `429 Too Many Requests` on PDF/Excel export | Security rate limiter triggered by rapid repeated exports | Wait for the rate-limit window to reset before exporting again |
| MySQL connection error | MySQL service stopped or wrong credentials in `backend/.env` | Start MySQL service and verify `DB_*` values |

# Project Overview

## Society Financial Management System with AI-Based Future Expense Prediction

### 1. Background & Problem Statement
Housing societies manage recurring monthly maintenance collections, late-payment penalties, vendor contracts, civil repair requests, cultural/community activities, and annual budgets. Manual spreadsheets lack role-based access control, Maker-Checker approval enforcement, automated April–March financial-year aggregation, and predictive spending insights.

### 2. Core Capabilities
- **Governance & RBAC:** Four distinct roles (`ADMIN`, `TREASURER`, `COMMITTEE_MEMBER`, `RESIDENT`) enforced by JWT authentication and live MySQL role/status checks.
- **Maintenance Billing:** Monthly due generation linked to active families and flats, 10th-of-month due date, automatic `₹100` late fee for delayed payments, partial/full payment tracking, and overpayment rejection.
- **Expense & Maker-Checker Workflow:** Expense request creation, invoice metadata attachment, mandatory Maker-Checker separation (self-approval blocked in both Express and MySQL triggers), and paid expense recording.
- **Activities & Budgets:** Cost-related and non-cost-related society activities with approval workflow, plus April–March category and annual budgets.
- **AI & Financial Intelligence:** Stateless FastAPI ML forecasting (`1/3/6` months), budget overrun risk classification, rule-based financial summaries, Modified Z-Score anomaly detection, and maintenance collection forecasting—strictly separated from actual financial tables.
- **Notifications & Announcements:** In-app notification bell, unread counts, role-targeted announcements, scheduled daily IST maintenance reminders (`node-cron`), and SMTP email delivery with retry tracking (`nodemailer`).

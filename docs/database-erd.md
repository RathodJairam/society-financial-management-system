# Database Entity-Relationship Diagram (ERD)

This document describes the normalized MySQL database architecture for the **Society Financial Management System with AI-Based Future Expense Prediction**.

## Mermaid ER Diagram

```mermaid
erDiagram
    ROLES ||--o{ USERS : "assigned to"
    USERS ||--o| FAMILIES : "optional resident login"
    FLATS ||--o{ FAMILIES : "occupied by"
    FAMILIES ||--o{ MAINTENANCE_DUES : "billed monthly"
    FLATS ||--o{ MAINTENANCE_DUES : "for flat"
    MAINTENANCE_DUES ||--o{ MAINTENANCE_PAYMENTS : "settled by"
    FAMILIES ||--o{ MAINTENANCE_PAYMENTS : "pays"
    USERS ||--o{ MAINTENANCE_PAYMENTS : "records"

    EXPENSE_CATEGORIES ||--o{ EXPENSE_REQUESTS : "categorizes"
    VENDORS ||--o{ EXPENSE_REQUESTS : "billed by"
    ACTIVITIES ||--o{ EXPENSE_REQUESTS : "relates to"
    USERS ||--o{ EXPENSE_REQUESTS : "creates (Maker)"
    EXPENSE_REQUESTS ||--o{ INVOICES : "has attachments"
    EXPENSE_REQUESTS ||--o| EXPENSE_APPROVALS : "reviewed in (1:1)"
    USERS ||--o{ EXPENSE_APPROVALS : "decides (Checker)"

    EXPENSE_REQUESTS ||--o| EXPENSES : "disbursed as (1:1)"
    EXPENSE_CATEGORIES ||--o{ EXPENSES : "categorizes"
    VENDORS ||--o{ EXPENSES : "paid to"
    ACTIVITIES ||--o{ EXPENSES : "funded for"
    USERS ||--o{ EXPENSES : "disbursed by"

    EXPENSE_CATEGORIES ||--o{ BUDGETS : "allocated to"
    USERS ||--o{ BUDGETS : "sets"
    EXPENSE_CATEGORIES ||--o{ EXPENSE_PREDICTIONS : "forecasted for"
    USERS ||--o{ ACTIVITIES : "creates"
    USERS ||--o{ AUDIT_LOGS : "performs"
```

## Relationship Summary

### 1. One-to-One (1:1) Relationships
- **`users` ↔ `families` (Optional 1:1):** `families.user_id` is `UNIQUE` and nullable. A resident family head can have at most one portal login account, while non-portal/offline families can still be tracked.
- **`expense_requests` ↔ `expense_approvals` (1:1):** `expense_approvals.expense_request_id` is `UNIQUE`. Each expense request receives one authoritative Checker decision (`APPROVED` or `REJECTED`).
- **`expense_requests` ↔ `expenses` (1:1):** `expenses.expense_request_id` is `UNIQUE`. An approved expense request results in at most one actual paid expense record, cleanly separating approval from disbursement.

### 2. One-to-Many (1:N) Relationships
- **`roles` → `users`:** One role (`ADMIN`, `TREASURER`, `COMMITTEE_MEMBER`, `RESIDENT`) applies to many users.
- **`flats` → `families`:** One flat can have historical family records over time (e.g., previous and current tenants/owners).
- **`families` → `maintenance_dues`:** One family has one due record per billing month (`UNIQUE (family_id, billing_year, billing_month)`).
- **`maintenance_dues` → `maintenance_payments`:** One monthly due can be settled by one or more partial payments.
- **`expense_categories` → `expense_requests`, `expenses`, `budgets`, `expense_predictions`:** Each category classifies multiple requests, actual expenses, annual budgets, and AI predictions.
- **`vendors` → `expense_requests`, `expenses`:** A vendor can be associated with many expense requests and payments.
- **`activities` → `expense_requests`, `expenses`:** Cost-related activities can link to one or more expense requests and paid expenses.
- **`expense_requests` → `invoices`:** One expense request can have one or more uploaded invoice metadata records.
- **`users` → `audit_logs`:** One user generates many audit log entries.

### 3. Many-to-Many (M:N) Considerations
- No extra junction tables are needed in Phase 2 because each user holds a single primary role (`users.role_id`), and each expense request maps to a single category and optional vendor/activity. If multi-role assignments or split-category invoices are introduced later, a junction table (e.g., `user_roles`) can be added without breaking existing tables.

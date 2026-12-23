# Project Architecture and System Diagrams

**Project:** Society Financial Management System with AI-Based Future Expense Prediction

---

## 1. System Architecture Diagram

```mermaid
flowchart LR
    U["Society Users<br/>(Admin, Treasurer, Committee, Resident)"] -->|"HTTP / HTTPS"| FE["React + Vite Frontend<br/>(:5173, Tailwind CSS, Recharts)"]
    FE -->|"REST API + Bearer JWT (HS256)"| BE["Node.js + Express Backend<br/>(:5001, RBAC, Rate Limit, Cache)"]
    BE -->|"mysql2 Pool (Parameterized SQL)"| DB[("MySQL 8<br/>society_financial_db<br/>21 Tables, 2 Triggers")]
    BE -->|"Private File I/O"| ST["Private Document Storage<br/>(backend/storage/documents)"]
    BE -->|"X-Internal-API-Key (HTTP)"| AI["Python FastAPI AI Service<br/>(:8000, Scikit-learn, Pandas)"]
    BE -->|"STARTTLS (587)"| SMTP["Gmail SMTP<br/>(Nodemailer)"]
```

---

## 2. Database ER Diagram

```mermaid
erDiagram
    ROLES ||--o{ USERS : "assigned to"
    USERS ||--o| FAMILIES : "linked resident"
    FLATS ||--o{ FAMILIES : "occupied by"
    FAMILIES ||--o{ MAINTENANCE_DUES : "billed"
    FLATS ||--o{ MAINTENANCE_DUES : "for flat"
    MAINTENANCE_DUES ||--o{ MAINTENANCE_PAYMENTS : "paid via"
    EXPENSE_CATEGORIES ||--o{ EXPENSE_REQUESTS : "categorizes"
    VENDORS ||--o{ EXPENSE_REQUESTS : "billed by"
    ACTIVITIES ||--o{ EXPENSE_REQUESTS : "funds"
    USERS ||--o{ EXPENSE_REQUESTS : "requested_by (Maker)"
    EXPENSE_REQUESTS ||--o{ INVOICES : "has"
    EXPENSE_REQUESTS ||--o| EXPENSE_APPROVALS : "reviewed in"
    USERS ||--o{ EXPENSE_APPROVALS : "checker_id (Checker)"
    EXPENSE_REQUESTS ||--o| EXPENSES : "settled as"
    EXPENSE_CATEGORIES ||--o{ BUDGETS : "allocated"
    EXPENSE_CATEGORIES ||--o{ EXPENSE_PREDICTIONS : "forecasted"
    USERS ||--o{ NOTIFICATIONS : "receives"
    USERS ||--o{ ANNOUNCEMENTS : "publishes"
    USERS ||--o| NOTIFICATION_PREFERENCES : "configures"
    USERS ||--o{ DOCUMENTS : "uploads"
    USERS ||--o{ AUDIT_LOGS : "audited"
```

---

## 3. UML Use Case Diagram

```mermaid
flowchart LR
    A["ADMIN"] --> UC1["Manage Users, Flats & Families"]
    A --> UC2["Manage Budgets & Activities"]
    A --> UC3["Approve / Reject Expenses (Checker)"]
    A --> UC4["View Dashboard, AI & Export PDF/Excel"]
    A --> UC5["Manage Documents & Announcements"]

    T["TREASURER"] --> UC6["Generate Dues & Record Payments"]
    T --> UC7["Submit Expense Requests (Maker)"]
    T --> UC8["Record Approved Expenses"]
    T --> UC4

    C["COMMITTEE_MEMBER"] --> UC3
    C --> UC9["View Reports & AI Intelligence (Read-Only)"]

    R["RESIDENT"] --> UC10["View Own Profile, Dues & Payment History"]
    R --> UC11["View Approved Activities & Notifications"]
```

---

## 4. Level 0 Data Flow Diagram (Context Diagram)

```mermaid
flowchart LR
    AD["Admin / Treasurer / Committee"] -->|"Billing, Expenses, Budgets, Queries"| SYS(("0.0<br/>Society Financial<br/>Management System"))
    RES["Resident"] -->|"Login, View Dues & Receipts"| SYS
    SYS -->|"Dashboards, PDF/Excel Reports, AI Insights"| AD
    SYS -->|"Own Dues, Receipts, Notifications"| RES
    SYS <-->|"SQL Reads/Writes"| DB[("MySQL 8 Database")]
    SYS <-->|"Aggregates / Forecasts"| AI["FastAPI AI Engine"]
```

---

## 5. Level 1 Data Flow Diagram

```mermaid
flowchart TD
    U["Authenticated User"] --> P1["1.0 Auth & RBAC"]
    P1 -->|"Verified Role"| P2["2.0 Maintenance Billing & Payments"]
    P1 -->|"Verified Role"| P3["3.0 Expense & Maker-Checker"]
    P1 -->|"Verified Role"| P4["4.0 Reports, Exports & Documents"]
    P1 -->|"Verified Role"| P5["5.0 AI Prediction & Intelligence"]
    P1 -->|"Verified Role"| P6["6.0 Notifications & Scheduler"]

    P2 <--> DB1[("maintenance_dues / payments")]
    P3 <--> DB2[("expense_requests / approvals / expenses")]
    P4 <--> DB3[("documents / budgets / expenses")]
    P5 <--> AI["FastAPI ML Service"]
    P6 <--> DB4[("notifications / announcements")]
```

---

## 6. Expense Approval (Maker-Checker) Workflow

```mermaid
flowchart TD
    S(["Start"]) --> M["Maker (Admin / Treasurer)<br/>Submits Expense Request (PENDING)"]
    M --> C{"Checker (Admin / Committee)<br/>Reviews Request"}
    C -->|"Same user as Maker?"| ERR["Blocked by API &<br/>trg_prevent_self_approval"]
    C -->|"Different user: REJECT"| REJ["Status = REJECTED<br/>(Excluded from expenses)"]
    C -->|"Different user: APPROVE"| APP["Status = APPROVED<br/>(Logged in expense_approvals)"]
    APP --> PAY["Treasurer / Admin Records Payment<br/>(Validated by trg_require_approved_expense)"]
    PAY --> EXP["Row inserted in expenses<br/>Status = PAID + Audit Log"]
```

---

## 7. AI Prediction Workflow

```mermaid
flowchart LR
    REQ["Authorized User<br/>Requests Forecast (1/3/6M)"] --> NODE["Node.js Backend<br/>Fetches & Aggregates expenses"]
    NODE -->|"POST /predict + X-Internal-API-Key"| AI["FastAPI AI Service"]
    AI --> GATE{"Sufficient<br/>Historical Months?"}
    GATE -->|"No (< 3 months)"| INS["Return INSUFFICIENT<br/>(persisted: false)"]
    GATE -->|"Yes"| ML["Compare Models &<br/>Generate Horizon Forecast"]
    ML --> SAVE["Persist in expense_predictions<br/>& ai_model_evaluations"]
    INS --> UI["Display Honest Status in React"]
    SAVE --> UI
```

---

## 8. Deployment Architecture Diagram

```mermaid
flowchart LR
    BR["User Browser"] -->|"HTTPS"| VC["Vercel CDN<br/>(React + Vite dist + vercel.json)"]
    VC -->|"HTTPS + Bearer JWT"| RN["Render Web Service<br/>(Node.js + Express API)"]
    RN -->|"MySQL over TLS (DB_SSL=true)"| AV["Aiven for MySQL<br/>(Managed MySQL 8)"]
    RN -->|"HTTPS + X-Internal-API-Key"| AI["Render Python Service<br/>(FastAPI + Uvicorn)"]
    RN -->|"STARTTLS (587)"| GM["Gmail SMTP"]
```

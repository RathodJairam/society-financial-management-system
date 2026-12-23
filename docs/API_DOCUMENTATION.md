# API Documentation

All backend endpoints are mounted under `/api` on port `5001`. Protected endpoints require `Authorization: Bearer <JWT>`.

## 1. Health & Authentication
- `GET /api/health` — Public backend health status.
- `GET /api/health/db` — Public MySQL connectivity check (`SELECT 1`).
- `POST /api/auth/login` — Rate-limited (`20 / 15 min` per IP) login returning JWT + user profile.
- `GET /api/auth/me` — Returns current authenticated user profile and role.

## 2. Users, Flats & Families
- `POST / GET /api/users`, `GET / PUT /api/users/:id`, `PATCH /api/users/:id/role`, `PATCH /api/users/:id/status` — `ADMIN` only.
- `GET /api/flats`, `GET /api/flats/:id` — `ADMIN`, `TREASURER`, `COMMITTEE_MEMBER`.
- `POST /api/flats`, `PUT /api/flats/:id` — `ADMIN` only.
- `GET /api/families`, `GET /api/families/:id` — `ADMIN`, `TREASURER`, `COMMITTEE_MEMBER`.
- `POST /api/families`, `PUT /api/families/:id`, `PATCH /api/families/:id/status` — `ADMIN` only.

## 3. Maintenance
- `POST /api/maintenance/generate`, `POST /api/maintenance/payments` — `ADMIN`, `TREASURER`.
- `GET /api/maintenance/dues`, `/dues/:id`, `/payments`, `/summary`, `/defaulters` — `ADMIN`, `TREASURER`, `COMMITTEE_MEMBER`.
- `GET /api/maintenance/family/:familyId`, `/family/:familyId/payments` — `ADMIN`, `TREASURER`, `COMMITTEE_MEMBER`, and `RESIDENT` (own family only).

## 4. Expenses, Invoices & Maker-Checker
- `GET /api/expenses/categories`, `/vendors`, `/requests`, `/requests/:id`, `/requests/:id/invoices`, `/summary`, `/`, `/:id` — `ADMIN`, `TREASURER`, `COMMITTEE_MEMBER`.
- `POST /api/expenses/categories`, `POST /api/expenses/vendors`, `POST / PUT /api/expenses/requests`, `POST /api/expenses/requests/:id/invoices`, `POST /api/expenses/requests/:id/pay` — `ADMIN`, `TREASURER`.
- `POST /api/expenses/requests/:id/approve`, `POST /api/expenses/requests/:id/reject` — `ADMIN`, `COMMITTEE_MEMBER` (Maker self-approval forbidden).

## 5. Activities, Budgets, Dashboard & Reports
- `GET /api/activities/society` — All authenticated roles (approved activities only).
- `GET /api/activities`, `GET /api/activities/:id` — `ADMIN`, `TREASURER`, `COMMITTEE_MEMBER`.
- `POST / PUT /api/activities`, `PATCH /api/activities/:id/status` — `ADMIN`, `TREASURER`.
- `POST /api/activities/:id/approve`, `/reject` — `ADMIN`, `COMMITTEE_MEMBER`.
- `GET /api/budgets`, `/summary`, `/:id`, `/:id/utilization` — `ADMIN`, `TREASURER`, `COMMITTEE_MEMBER`.
- `POST / PUT /api/budgets` — `ADMIN`, `TREASURER`.
- `GET /api/dashboard/overview`, `/monthly-report`, `/expense-analytics`, `/maintenance-analytics`, `/budget-analytics`, `/recent-transactions` — `ADMIN`, `TREASURER`, `COMMITTEE_MEMBER`.
- `GET /api/reports/yearly-comparison` — `ADMIN`, `TREASURER`, `COMMITTEE_MEMBER`.
- `GET /api/reports/generate` — `ADMIN`, `TREASURER`, `COMMITTEE_MEMBER` (`403` for `RESIDENT`). Supports `reportType`, `financialYear`, `startDate`, `endDate`, `month`, `categoryId`, `wing`, `paymentStatus`, `page`, `limit`.
- `GET /api/reports/export/pdf` & `GET /api/reports/export/excel` — `ADMIN`, `TREASURER` only (`403` for `COMMITTEE_MEMBER` and `RESIDENT`). Audited in `audit_logs`.

## 6. AI Predictions & Financial Intelligence
- `GET /api/predictions/data-summary`, `/historical-monthly`, `/latest`, `/history` — `ADMIN`, `TREASURER`, `COMMITTEE_MEMBER`.
- `POST /api/predictions/generate` — `ADMIN`, `TREASURER`.
- `GET /api/intelligence/budget-risk`, `/trends`, `/summary`, `/anomalies`, `/maintenance-forecast` — `ADMIN`, `TREASURER`, `COMMITTEE_MEMBER`.

## 7. Notifications & Announcements
- `GET /api/notifications`, `/unread-count`, `PATCH /:id/read`, `PATCH /read-all` — All authenticated roles (strictly scoped to `req.user.id`).
- `POST /api/notifications/dispatch-reminders` — `ADMIN`, `TREASURER`.
- `GET /api/announcements` — All authenticated roles (role-filtered).
- `POST /api/announcements` — `ADMIN`, `TREASURER`.

## 8. Documents & Invoices
- `GET /api/documents`, `GET /api/documents/:id`, `GET /api/documents/:id/preview`, `GET /api/documents/:id/download` — All authenticated roles with strict object-level RBAC (`RESIDENT` restricted to `PUBLIC_SOCIETY` or own family receipts).
- `POST /api/documents`, `PUT /api/documents/:id`, `PATCH /api/documents/:id/archive` — `ADMIN`, `TREASURER`.
- `DELETE /api/documents/:id` — `ADMIN` only.

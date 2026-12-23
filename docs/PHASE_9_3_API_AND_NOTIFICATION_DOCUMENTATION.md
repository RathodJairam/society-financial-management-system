# Phase 9.3 – API & Notification Documentation

## 1. Notification & Preference Endpoints
- `GET /api/notifications?page=1&limit=10&unreadOnly=false&category=ALL` — All authenticated roles (strictly filtered by `recipient_user_id = req.user.id`).
- `GET /api/notifications/unread-count` — All authenticated roles.
- `PATCH /api/notifications/:id/read` & `PATCH /api/notifications/read-all` — All authenticated roles (ownership enforced).
- `GET /api/notifications/preferences` & `PUT /api/notifications/preferences` — All authenticated roles (`inAppEnabled`, `emailEnabled`, `maintenanceReminders`, audited in `audit_logs`).
- `GET /api/notifications/delivery-status` — `ADMIN`, `TREASURER` (`403` for `COMMITTEE_MEMBER` / `RESIDENT`). Aggregate counts only; never exposes `recipient_email`.
- `POST /api/notifications/test` — `ADMIN` only (`403` for all other roles).
- `POST /api/notifications/dispatch-reminders` — `ADMIN`, `TREASURER`.
- `GET /api/announcements` — All authenticated roles (role-filtered).
- `POST /api/announcements` — `ADMIN`, `TREASURER`.

## 2. Supported Notification Categories
- `MAINTENANCE`, `PAYMENT`, `EXPENSE`, `APPROVAL`, `ANNOUNCEMENT`, `SYSTEM`.

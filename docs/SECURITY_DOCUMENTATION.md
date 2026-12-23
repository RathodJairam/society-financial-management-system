# Security Documentation

## 1. Authentication & Session Security
- Passwords are hashed using `bcryptjs` and never returned in API responses (`password_hash` is stripped in `auth.service.js` and `user.service.js`).
- JWT access tokens are signed and verified strictly with pinned `HS256` (`utils/jwt.js`) using `JWT_SECRET` and stored in `sessionStorage` (`sf_access_token`) on the frontend.
- `loginUser` verifies password validity before checking `is_active` to prevent unauthenticated account-deactivation enumeration, and logs `LOGIN_FAILED` events in `audit_logs`.
- `POST /api/auth/login` (`20` attempts / `15 min` per IP) and `/api/reports/export/*` (`60` requests / `15 min` per IP) are protected by sliding-window rate limiters returning `429` + `Retry-After`.

## 2. Authorization (DB-Backed RBAC)
- `authenticate` validates the JWT signature and expiry.
- `authorizeRoles(...allowedRoles)` queries `users` + `roles` in MySQL on every protected request so role changes and account deactivations take effect immediately.
- Resident maintenance endpoints (`/api/maintenance/family/:familyId*`) verify `family.user_id === req.user.id`.
- Notification endpoints scope all queries and read mutations to `req.user.id`.

## 3. API, Database & AI Isolation
- Express disables `X-Powered-By`, sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and `Permissions-Policy`, and caps request bodies at `100kb`.
- All MySQL queries use parameterized placeholders (`?`) via `mysql2/promise`.
- MySQL triggers `trg_prevent_self_approval` and `trg_require_approved_expense` enforce Maker-Checker rules at the database layer.
- FastAPI (`:8000`) has zero database credentials, accepts only anonymized aggregates from Node.js, and requires a matching `X-Internal-API-Key` header.
- Production startup (`NODE_ENV=production`) enforces `JWT_SECRET.length >= 32` and suppresses error stack traces.

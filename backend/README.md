# Society Financial Management System — Backend

Modular Node.js + Express.js REST API (`ES Modules`, `mysql2/promise`, JWT + `bcryptjs`, DB-backed RBAC).

## Environment Variables (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` and set local values. **Never commit `.env`.**

- `PORT` (default `5001`)
- `NODE_ENV` (`development` | `production`)
- `CORS_ORIGIN` (`http://localhost:5173`)
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`
- `JWT_SECRET`, `JWT_EXPIRES_IN`
- `AI_SERVICE_URL` (`http://localhost:8000`)
- `AI_INTERNAL_API_KEY` — Shared secret sent via `X-Internal-API-Key` to FastAPI (must match `ai-service/.env`)
- `AI_REQUEST_TIMEOUT_MS` (default `10000`)

## Start & Test

```bash
npm install
npm run dev          # Starts on http://localhost:5001
node --test tests/   # Runs backend unit/integration tests
```

## AI Prediction Endpoints (`/api/predictions`)

| Method | Endpoint | Allowed Roles | Description |
|---|---|---|---|
| `GET` | `/api/predictions/data-summary` | `ADMIN`, `TREASURER`, `COMMITTEE_MEMBER` | Data-quality & sufficiency assessment from `expenses` |
| `GET` | `/api/predictions/historical-monthly` | `ADMIN`, `TREASURER`, `COMMITTEE_MEMBER` | Monthly historical series (separates `MISSING` from `RECORDED`) |
| `POST` | `/api/predictions/generate` | `ADMIN`, `TREASURER` | Calls FastAPI with `data_source: "ACTUAL"`, persists valid runs transactionally |
| `GET` | `/api/predictions/latest` | `ADMIN`, `TREASURER`, `COMMITTEE_MEMBER` | Latest persisted run (optional `?horizon=1|3|6`; excludes seeded rows) |
| `GET` | `/api/predictions/history` | `ADMIN`, `TREASURER`, `COMMITTEE_MEMBER` | Paginated history of saved runs (`?page=1&limit=20`) |

### Safety Rules
- `DEMO_TEST` payloads are never accepted or persisted.
- When actual history is `INSUFFICIENT` (`< 6` months), `POST /api/predictions/generate` returns `persisted: false` with clear warnings and writes no fabricated rows.
- Every persisted run uses a unique UUID `run_id`, writes inside a MySQL transaction, and records a `GENERATE_PREDICTION` entry in `audit_logs`.
- Legacy seeded rows (`run_id IS NULL`) remain preserved and excluded from `/latest` and `/history`.

# Project Setup and Execution Guide (From Zero)

**Project:** Society Financial Management System with AI-Based Future Expense Prediction

---

## 1. Required Software
- **Node.js:** v20+ (with `npm`)
- **Python:** 3.11+ (with `venv` and `pip`)
- **MySQL:** 8.0+ (local server running on port `3306`)
- **Browser:** Google Chrome (or any modern browser)

---

## 2. Project Folder Structure

```text
society-financial-management/
├── frontend/      # React + Vite + Tailwind CSS v4 (:5173)
├── backend/       # Node.js + Express REST API (:5001)
├── ai-service/    # Python + FastAPI ML Service (:8000)
├── database/      # schema.sql, seed.sql, migrations/
└── docs/          # Reports, diagrams, guides, and viva prep
```

---

## 3. Database Creation and Migrations

1. Ensure MySQL 8 is running locally.
2. Execute the schema and migrations **once in exact order** using an administrative MySQL account:

```bash
mysql -u root -p < database/schema.sql
mysql -u root -p society_financial_db < database/migrations/phase5_2_up.sql
mysql -u root -p society_financial_db < database/migrations/phase7_2_up.sql
mysql -u root -p society_financial_db < database/migrations/phase9_4_up.sql
mysql -u root -p society_financial_db < database/migrations/phase9_7_up.sql
```

3. *(Optional)* Load demo/sample society records:
```bash
mysql -u root -p society_financial_db < database/seed.sql
```

4. Create a restricted application user (`society_app`) scoped to `society_financial_db.*` (see `docs/PRODUCTION_DATABASE_SETUP.md`).

---

## 4. Environment Configuration (Safe Placeholders Only)

Copy each `.env.example` to `.env` and fill in your local values (never commit `.env` files):

### A. `backend/.env`
```env
PORT=5001
NODE_ENV=development
CORS_ORIGIN=http://localhost:5173

DB_HOST=localhost
DB_PORT=3306
DB_USER=society_app
DB_PASSWORD=<your_mysql_password>
DB_NAME=society_financial_db
DB_SSL=false
DB_SSL_REJECT_UNAUTHORIZED=true
DB_CONNECT_TIMEOUT_MS=10000

JWT_SECRET=<your_long_random_jwt_secret>
JWT_EXPIRES_IN=1d

AI_SERVICE_URL=http://localhost:8000
AI_INTERNAL_API_KEY=<shared_internal_api_key>
AI_REQUEST_TIMEOUT_MS=10000
```

### B. `ai-service/.env`
```env
PORT=8000
ENV=development
AI_INTERNAL_API_KEY=<same_shared_internal_api_key>
```

### C. `frontend/.env`
```env
VITE_API_BASE_URL=http://localhost:5001/api
```

---

## 5. Starting All Three Services

Open three terminals from `society-financial-management/`:

### Terminal 1 – AI Service (`:8000`)
```bash
cd ai-service
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000
```
- Verify: `http://localhost:8000/health`

### Terminal 2 – Backend API (`:5001`)
```bash
cd backend
npm ci
npm run dev
```
- Verify API: `http://localhost:5001/api/health`
- Verify DB: `http://localhost:5001/api/health/db`

### Terminal 3 – Frontend (`:5173`)
```bash
cd frontend
npm ci
npm run dev
```
- Open `http://localhost:5173` in Chrome.

---

## 6. Login and Four-Role Testing
Use your locally configured passwords for the seeded role accounts:
- `ADMIN`: `aarav.admin@example.local`
- `TREASURER`: `meera.treasurer@example.local`
- `COMMITTEE_MEMBER`: `rohan.checker@example.local`
- `RESIDENT`: `priya.resident@example.local` / `vikram.resident@example.local`

*(If a local demo password is forgotten, reset it privately via a one-time CLI prompt without writing plaintext passwords to files.)*

---

## 7. Troubleshooting Common Errors

| Issue | Cause | Solution |
|---|---|---|
| `ER_ACCESS_DENIED_ERROR` | Wrong `DB_USER`/`DB_PASSWORD` | Verify MySQL user exists and matches `backend/.env`. |
| `401 Invalid email or password` | Wrong password or unseeded user | Check `users` row is `is_active = 1` and reset password via CLI. |
| AI Predictions `502` / `503` | FastAPI stopped or key mismatch | Start `uvicorn` on `:8000` and match `AI_INTERNAL_API_KEY` in both `.env` files. |
| CORS error in browser | `CORS_ORIGIN` mismatch | Set `CORS_ORIGIN=http://localhost:5173` in `backend/.env`. |

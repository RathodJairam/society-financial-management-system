# Installation and Setup Guide

## 1. Prerequisites
- **Node.js:** v18+ / v20+ and `npm`
- **Python:** 3.10+ with `venv`
- **MySQL:** 8.0+
- **Git**

## 2. Database Setup
1. Create the database and dedicated application user (`society_app`) with least-privilege permissions on `society_financial_db`.
2. Apply schema and migrations:
   ```bash
   mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS society_financial_db;"
   mysql -u root -p society_financial_db < database/schema.sql
   mysql -u root -p society_financial_db < database/migrations/phase5_2_up.sql
   mysql -u root -p society_financial_db < database/migrations/phase7_2_up.sql
   ```
3. (Optional) Load sample records:
   ```bash
   mysql -u root -p society_financial_db < database/seed.sql
   ```

## 3. Environment Configuration
Copy `.env.example` to `.env` in each component:
- `backend/.env` (from `backend/.env.example`): Configure `DB_*`, `JWT_SECRET` (`>= 32` chars in production), `AI_INTERNAL_API_KEY`, `CORS_ORIGIN`, and optional `SMTP_*` variables.
- `frontend/.env` (from `frontend/.env.example`): Set `VITE_API_BASE_URL=http://localhost:5001/api`.
- `ai-service/.env` (from `ai-service/.env.example`): Set `AI_INTERNAL_API_KEY` to match `backend/.env`.

## 4. Install & Start Services
```bash
# Terminal 1: AI Service (:8000)
cd ai-service
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Terminal 2: Backend API (:5001)
cd backend
npm install
npm run dev

# Terminal 3: Frontend UI (:5173)
cd frontend
npm install
npm run dev
```

## 5. Production Notes
- Set `NODE_ENV=production` in `backend/.env` (disables stack traces in API error responses, disables `allowPublicKeyRetrieval`, and enforces `JWT_SECRET.length >= 32`).
- Build frontend static assets via `cd frontend && npm run build` (`frontend/dist/`).

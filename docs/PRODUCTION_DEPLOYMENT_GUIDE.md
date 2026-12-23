# Production Deployment Guide

**Project:** Society Financial Management System with AI-Based Future Expense Prediction  
**Phase:** 10.1 – Production Deployment Planning & Configuration

---

## 1. Selected Hosting Architecture

For a third-year CSE individual project prioritizing **simplicity, low cost, GitHub integration, and managed HTTPS**, the recommended architecture is:

- **Frontend:** **Vercel** (`frontend/` root directory, Vite static build + `frontend/vercel.json` SPA rewrites)
- **Backend API:** **Render** Web Service (`backend/` root directory, Node.js `npm start`)
- **MySQL Database:** **Aiven for MySQL** Free Tier (or **Railway MySQL** if bundled)
- **AI Service:** **Render** Web Service (`ai-service/` root directory, Python + Uvicorn)

---

## 2. Hosting Provider Comparison

| Layer | Option A (Selected) | Option B | Reason for Selection |
|---|---|---|---|
| **Frontend** | **Vercel** | Netlify | Zero-config Vite detection, automatic HTTPS, global CDN, clean `vercel.json` SPA rewrite support, generous Hobby tier. |
| **Backend** | **Render** | Railway | Simple GitHub auto-deploy for Node.js ES modules, built-in HTTPS, clear environment variable UI, predictable free/starter tier. |
| **MySQL** | **Aiven for MySQL** | Railway MySQL | Dedicated managed MySQL 8 free tier (5 GB storage, automated backups, TLS required), whereas Render does not offer managed MySQL natively. |
| **AI Service** | **Render (Python)** | Railway | Keeps Backend and AI Service on the same platform/region for low-latency HTTPS/private-network calls (`X-Internal-API-Key`). |

> **Important Note:** Free tiers are not guaranteed to remain free indefinitely and carry cold-start or resource limits (see Section 13).

---

## 3. Required Accounts and Prerequisites

1. **GitHub** account with the repository pushed (never commit `.env` or `.env.save` files).
2. **Vercel** account connected to GitHub.
3. **Render** account connected to GitHub.
4. **Aiven** (or **Railway**) account for Managed MySQL 8.
5. **Local CLI tools** for DB initialization: `mysql` client, `node` (v20+), `python3`.

---

## 4. Production Environment Variables

### Frontend (`frontend/.env.example`)
| Variable | Example / Production Value | Notes |
|---|---|---|
| `VITE_API_BASE_URL` | `https://<your-backend>.onrender.com/api` | Public API URL only; **never** put secrets in `VITE_*`. |

### Backend (`backend/.env.example`)
| Variable | Production Requirement | Notes |
|---|---|---|
| `PORT` | Provided by Render (fallback `5001`) | Express listens on `process.env.PORT`. |
| `NODE_ENV` | `production` | Enables `trust proxy`, disables stack traces, enforces 32+ char `JWT_SECRET`, disables `allowPublicKeyRetrieval`. |
| `CORS_ORIGIN` | `https://<your-frontend>.vercel.app` | Comma-separated list of allowed frontend origins. |
| `DB_HOST` | Managed MySQL host | From Aiven/Railway dashboard. |
| `DB_PORT` | Managed MySQL port (e.g. `3306` or Aiven port) | From Aiven/Railway dashboard. |
| `DB_USER` | Managed MySQL user | From Aiven/Railway dashboard. |
| `DB_PASSWORD` | Managed MySQL password | Secret; never commit to Git. |
| `DB_NAME` | `society_financial_db` | Target schema name. |
| `DB_SSL` | `true` | Enables TLS for cloud MySQL. |
| `DB_SSL_REJECT_UNAUTHORIZED` | `true` | Keep `true` for verified TLS certificates. |
| `JWT_SECRET` | Random 32+ char hex/base64 string | Required >= 32 chars in `production` by `validateEnv()`. |
| `JWT_EXPIRES_IN` | `1d` | Token lifetime. |
| `AI_SERVICE_URL` | `https://<your-ai-service>.onrender.com` | Or Render private internal URL if on same private network. |
| `AI_INTERNAL_API_KEY` | Random 32+ char shared secret | Must match `ai-service` `AI_INTERNAL_API_KEY`. |
| `AI_REQUEST_TIMEOUT_MS` | `15000` | Allows for cold starts if needed. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Gmail SMTP (`smtp.gmail.com`, `587`, `false`) | Optional; email delivery skips safely if blank. |
| `EMAIL_RETRY_INTERVAL_MINUTES`, `EMAIL_MAX_RETRIES` | `15`, `3` | Retry scheduler settings. |

### AI Service (`ai-service/.env.example`)
| Variable | Production Requirement | Notes |
|---|---|---|
| `ENV` | `production` | Environment label. |
| `AI_INTERNAL_API_KEY` | Same random 32+ char shared secret as Backend | Enforced by `verify_internal_api_key`. |

---

## 5. Frontend Deployment Steps (Vercel)

1. Import the GitHub repository into Vercel.
2. Set **Root Directory** to `frontend`.
3. Confirm **Build Command**: `npm run build` and **Output Directory**: `dist`.
4. Add environment variable `VITE_API_BASE_URL=https://<your-backend>.onrender.com/api`.
5. `frontend/vercel.json` is already configured to rewrite all routes to `/index.html` for React Router SPA navigation.
6. Deploy and note the assigned `https://<your-frontend>.vercel.app` URL.

---

## 6. MySQL Database Deployment Steps (Aiven / Managed MySQL)

1. Create a MySQL 8 service in Aiven (or Railway) and create database `society_financial_db`.
2. Note `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and enable SSL (`DB_SSL=true`).
3. Initialize schema and migrations from your local machine (see Section 10).
4. **Never** enable `0.0.0.0/0` without TLS; restrict IP allowlists where the provider supports it.

---

## 7. AI Service Deployment Steps (Render Python Service)

1. Create a new **Web Service** on Render pointing to the GitHub repo.
2. Set **Root Directory** to `ai-service`.
3. Set **Build Command**: `pip install -r requirements.txt`.
4. Set **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
5. Add `ENV=production` and `AI_INTERNAL_API_KEY=<shared-secret>`.
6. Deploy and verify `GET https://<your-ai-service>.onrender.com/health`.

---

## 8. Backend Deployment Steps (Render Node.js Service)

1. Create a new **Web Service** on Render pointing to the GitHub repo.
2. Set **Root Directory** to `backend`.
3. Set **Build Command**: `npm ci --omit=dev`.
4. Set **Start Command**: `npm start` (runs `node src/server.js`).
5. Add all Backend environment variables from Section 4 (`NODE_ENV=production`, `CORS_ORIGIN=https://<your-frontend>.vercel.app`, `DB_*`, `JWT_SECRET`, `AI_SERVICE_URL`, `AI_INTERNAL_API_KEY`, `SMTP_*`).
6. Configure Health Check Path to `/api/health`.
7. Deploy and verify `/api/health` and `/api/health/db`.

---

## 9. Service-to-Service Communication

- **Browser → Vercel → Render Backend:** HTTPS with `Authorization: Bearer <JWT>`. CORS allows only `CORS_ORIGIN`.
- **Render Backend → Managed MySQL:** `mysql2/promise` pool with TLS (`DB_SSL=true`) and parameterized queries.
- **Render Backend → Render FastAPI:** HTTPS / internal URL with `X-Internal-API-Key` header; FastAPI rejects unauthenticated calls with `401`.

---

## 10. Database Initialization

Run against your managed MySQL instance in order:

```bash
# 1. Core schema (tables, foreign keys, indexes, triggers)
mysql -h <DB_HOST> -P <DB_PORT> -u <DB_USER> -p --ssl-mode=REQUIRED society_financial_db < database/schema.sql

# 2. Apply incremental migrations in exact order (once only on a fresh DB)
mysql -h <DB_HOST> -P <DB_PORT> -u <DB_USER> -p --ssl-mode=REQUIRED society_financial_db < database/migrations/phase5_2_up.sql
mysql -h <DB_HOST> -P <DB_PORT> -u <DB_USER> -p --ssl-mode=REQUIRED society_financial_db < database/migrations/phase7_2_up.sql
mysql -h <DB_HOST> -P <DB_PORT> -u <DB_USER> -p --ssl-mode=REQUIRED society_financial_db < database/migrations/phase9_4_up.sql
mysql -h <DB_HOST> -P <DB_PORT> -u <DB_USER> -p --ssl-mode=REQUIRED society_financial_db < database/migrations/phase9_7_up.sql
```

*(Optionally load `database/seed.sql` only for demo/evaluation environments, then set ADMIN/user passwords privately via CLI.)*

---

## 11. Health-Check URLs

- **Frontend:** `https://<your-frontend>.vercel.app/` (HTTP `200`)
- **Backend API:** `https://<your-backend>.onrender.com/api/health` (`status: "healthy"`)
- **Backend + MySQL:** `https://<your-backend>.onrender.com/api/health/db` (`status: "connected"`)
- **FastAPI AI:** `https://<your-ai-service>.onrender.com/health` (`status: "healthy"`)

---

## 12. Troubleshooting Common Deployment Errors

| Error | Likely Cause | Fix |
|---|---|---|
| `404` on page refresh in Vercel | Missing SPA rewrite rule | Ensure `frontend/vercel.json` is committed in `frontend/`. |
| CORS blocked in browser | `CORS_ORIGIN` mismatch or trailing slash | Set `CORS_ORIGIN=https://<your-frontend>.vercel.app` (exact origin, no trailing `/`). |
| `JWT_SECRET must be at least 32 characters` | Short `JWT_SECRET` in `production` | Generate a 32+ char random secret (`openssl rand -hex 32`). |
| MySQL `HANDSHAKE_SSL_ERROR` / connection refused | `DB_SSL` disabled on TLS-only cloud DB | Set `DB_SSL=true` in Backend env vars. |
| AI service `502` / `503` / timeout | Cold start on free tier or key mismatch | Verify `AI_INTERNAL_API_KEY` matches on both services and increase `AI_REQUEST_TIMEOUT_MS=15000`. |
| Uploaded documents lost after Render restart | Render free/ephemeral disk resets on redeploy | Upgrade to a Render Persistent Disk mounted at `backend/storage/documents` or migrate to S3/R2 for production persistence. |

---

## 13. Estimated Hosting Costs and Free-Tier Limitations (Estimates)

| Component | Free / Hobby Tier Estimate | Paid Starter Estimate | Key Limitation |
|---|---|---|---|
| **Vercel (Frontend)** | \$0/month (Hobby) | ~\$20/month (Pro) | Non-commercial / personal use on Hobby tier. |
| **Render (Backend)** | \$0/month (Free) | ~\$7/month (Starter) | Free tier spins down after 15 min idle (~30–50s cold start) and has ephemeral filesystem (uploaded docs reset on deploy unless persistent disk is attached). |
| **Render (AI Service)** | \$0/month (Free) | ~\$7/month (Starter) | 512 MB RAM limit on free tier; spins down when idle. |
| **Aiven (MySQL)** | \$0/month (Free tier) | ~\$15–\$25/month | Free tier has limited connections/CPU; check provider retention policy. |

*(All pricing and limits above are estimates for planning and subject to provider changes.)*

---

## 14. Rollback and Recovery Instructions

1. **Application Rollback:** In Vercel and Render dashboards, select the previous healthy deployment and click **Redeploy / Rollback**.
2. **Database Migration Rollback:** Use the paired `*_down.sql` migration scripts (`phase9_7_down.sql`, `phase9_4_down.sql`, `phase7_2_down.sql`) only after taking a managed MySQL snapshot/backup.
3. **Secret Rotation:** If any secret is suspected exposed, immediately rotate `JWT_SECRET`, `DB_PASSWORD`, `AI_INTERNAL_API_KEY`, and `SMTP_PASS` in the hosting dashboards and restart services.

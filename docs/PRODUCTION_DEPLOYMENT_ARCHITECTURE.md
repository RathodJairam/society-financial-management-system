# Production Deployment Architecture

**Project:** Society Financial Management System with AI-Based Future Expense Prediction  
**Phase:** 10.1 – Production Deployment Planning & Configuration

---

## 1. Selected Production Architecture

| Tier | Recommended Provider | Runtime / Technology | Communication Path |
|---|---|---|---|
| **Frontend** | **Vercel** (Static / CDN) | React 19 + Vite 8 + Tailwind CSS v4 (`dist/`) | HTTPS from Browser; calls Backend via `VITE_API_BASE_URL` |
| **Backend API** | **Render** (Web Service) | Node.js + Express (`npm start`) | Public HTTPS (`CORS_ORIGIN` restricted to Vercel origin) |
| **Database** | **Aiven for MySQL** (or **Railway MySQL**) | Managed MySQL 8 (`society_financial_db`) | TLS (`DB_SSL=true`) from Backend `mysql2` pool only |
| **AI Service** | **Render** (Private/Internal Python Web Service) | Python 3 + FastAPI + Uvicorn | HTTPS / Private Network from Backend with `X-Internal-API-Key` |

---

## 2. Deployment Architecture Diagram

```mermaid
flowchart LR
    U["User / Browser"] -->|"HTTPS (TLS)"| FE["React + Vite Frontend<br/>(Vercel CDN + vercel.json SPA rewrites)"]
    FE -->|"HTTPS + Bearer JWT<br/>CORS_ORIGIN restricted"| BE["Node.js + Express Backend<br/>(Render Web Service, trust proxy)"]
    BE -->|"MySQL over TLS (DB_SSL=true)<br/>mysql2 parameterized pool"| DB["Managed MySQL 8<br/>(Aiven / Railway MySQL:<br/>society_financial_db)"]
    BE -->|"HTTPS / Private Network<br/>Header: X-Internal-API-Key"| AI["Python + FastAPI AI Service<br/>(Render Python Service, Uvicorn)"]
    BE -->|"STARTTLS (Port 587)<br/>App Password"| SMTP["Gmail SMTP<br/>(smtp.gmail.com)"]
```

---

## 3. Security & Isolation Boundaries

1. **No Direct Browser-to-DB or Browser-to-AI Calls:** The React frontend communicates exclusively with the Node.js backend (`VITE_API_BASE_URL`). MySQL and FastAPI credentials never leave the server environment.
2. **Internal AI Authentication:** FastAPI endpoints (`/predict`, `/evaluate`, `/anomalies/analyze`, `/maintenance/forecast`) require `X-Internal-API-Key` verified with constant-time `hmac.compare_digest` (fail-closed `503`/`401`).
3. **Database TLS & Triggers:** Cloud MySQL connections use `DB_SSL=true` (`DB_SSL_REJECT_UNAUTHORIZED=true`), `allowPublicKeyRetrieval` disabled in `production`, and Maker-Checker triggers enforced at the database layer.
4. **Reverse Proxy & CORS:** `app.set('trust proxy', 1)` is enabled in `production` for accurate rate-limiter and audit-log IP tracking, and `CORS_ORIGIN` restricts browser access to the deployed Vercel origin(s).

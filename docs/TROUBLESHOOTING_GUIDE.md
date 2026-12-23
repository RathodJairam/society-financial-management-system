# Troubleshooting Guide – Society Financial Management System

Use `./scripts/doctor.sh` first to pinpoint which layer failed.

| Error / Symptom | Likely Cause | Exact Mac Terminal Command to Diagnose | Safe Resolution Steps |
|---|---|---|---|
| **`Cannot reach the backend server` / `Network Error`** | Backend (`:5001`) is stopped | `lsof -iTCP:5001 -sTCP:LISTEN -P -n` | Run `./scripts/start-dev.sh` (or `cd backend && npm run start`). |
| **`EADDRINUSE` on port `5001` / `8000` / `5173`** | Previous server process is still listening | `lsof -iTCP:5001 -sTCP:LISTEN -P -n` | Run `./scripts/stop-dev.sh` or stop the old PID, then start once. |
| **`ECONNREFUSED` on `3306` / `MySQL connection refused`** | MySQL server is stopped | `lsof -iTCP:3306 -sTCP:LISTEN -P -n` | Start MySQL (`brew services start mysql`) and re-check `/api/health/db`. |
| **`Access denied for user` (MySQL)** | Wrong `DB_USER` / `DB_PASSWORD` in `backend/.env` | `./scripts/doctor.sh` | Verify `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` in `backend/.env`. |
| **`CORS blocked`** | `CORS_ORIGIN` in `backend/.env` does not match browser URL | `grep CORS_ORIGIN backend/.env` | Set `CORS_ORIGIN=http://localhost:5173` and restart backend. |
| **`401 Invalid email or password`** | Wrong password entered | `curl -s http://localhost:5001/api/health/db` | Re-enter password carefully or reset demo password via CLI utility. |
| **`JWT expired` / redirected to `/login`** | Session token expired (`JWT_EXPIRES_IN=1d`) | — | Log in again; Axios clears expired `sessionStorage` tokens automatically. |
| **`403 Forbidden`** | Role lacks permission (e.g. `RESIDENT` opening `/users`) | — | Expected RBAC protection; log in with the appropriate role (`ADMIN`/`TREASURER`). |
| **`AI service unavailable` (`502` / `503`)** | FastAPI (`:8000`) stopped or `AI_INTERNAL_API_KEY` mismatch | `curl -s http://127.0.0.1:8000/health` | Run `./scripts/start-dev.sh` and confirm `AI_INTERNAL_API_KEY` matches in `backend/.env` and `ai-service/.env`. |
| **`Missing required environment variable(s)`** | `.env` file missing or incomplete | `./scripts/doctor.sh` | Copy from `.env.example` and fill required keys without committing `.env`. |
| **API timeout (`Request timed out`)** | Backend or AI service stalled or cold-starting | `curl -s http://localhost:5001/api/health/ready` | Check `.logs/backend.log` and `.logs/ai-service.log`; retry safe read operations. |
| **Python virtual environment problems** | `ai-service/venv` missing or corrupted | `ls -la ai-service/venv/bin/uvicorn` | Recreate venv: `cd ai-service && python3 -m venv venv && venv/bin/pip install -r requirements.txt`. |
| **Dependency installation problems** | Stale or missing `node_modules` | `cd backend && npm ls --depth=0` | Run `cd backend && npm ci` and `cd frontend && npm ci`. |
| **`Vite build failed`** | Missing `node_modules` or syntax error | `cd frontend && npm run lint && npm run build` | Run `cd frontend && npm ci` and re-run `npm run build`. |
| **Blank frontend page** | Uncaught JS render error or stale dev cache | Open Chrome DevTools Console | `ErrorBoundary` now shows a reload card; hard-refresh (`Cmd+Shift+R`) and check console. |

### Safe Restart & Diagnostic Commands (macOS)
```bash
cd society-financial-management
./scripts/doctor.sh      # Check ports, env presence, MySQL, and service health
./scripts/stop-dev.sh    # Safely stop managed dev processes
./scripts/start-dev.sh   # Start AI, Backend, and Frontend without duplicates
```

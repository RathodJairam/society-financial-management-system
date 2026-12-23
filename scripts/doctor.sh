#!/usr/bin/env bash
set -u

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PASS=0
FAIL=0

ok() { echo "[OK]   $1"; PASS=$((PASS + 1)); }
warn() { echo "[WARN] $1"; }
fail() { echo "[FAIL] $1"; FAIL=$((FAIL + 1)); }

check_env_keys() {
  local env_file="$1"
  shift
  if [[ ! -f "$env_file" ]]; then
    fail "Missing env file: $env_file"
    return
  fi
  for key in "$@"; do
    if grep -qE "^${key}=.+" "$env_file"; then
      ok "$env_file has non-empty $key"
    else
      fail "$env_file is missing or has empty $key"
    fi
  done
}

echo "=== Society Financial Management System Diagnostics ==="

command -v node >/dev/null 2>&1 && ok "Node.js: $(node -v)" || fail "Node.js not found"
command -v npm >/dev/null 2>&1 && ok "npm: $(npm -v)" || fail "npm not found"
[[ -d "$ROOT_DIR/frontend/node_modules" ]] && ok "frontend/node_modules present" || fail "frontend/node_modules missing (run npm ci)"
[[ -d "$ROOT_DIR/backend/node_modules" ]] && ok "backend/node_modules present" || fail "backend/node_modules missing (run npm ci)"
[[ -x "$ROOT_DIR/ai-service/venv/bin/python" ]] && ok "ai-service/venv python present" || fail "ai-service/venv missing"

check_env_keys "$ROOT_DIR/frontend/.env" VITE_API_BASE_URL
check_env_keys "$ROOT_DIR/backend/.env" DB_HOST DB_PORT DB_USER DB_PASSWORD DB_NAME JWT_SECRET AI_SERVICE_URL AI_INTERNAL_API_KEY
check_env_keys "$ROOT_DIR/ai-service/.env" AI_INTERNAL_API_KEY

lsof -iTCP:3306 -sTCP:LISTEN -P -n >/dev/null 2>&1 && ok "MySQL listening on port 3306" || fail "MySQL not listening on port 3306"
lsof -iTCP:5001 -sTCP:LISTEN -P -n >/dev/null 2>&1 && ok "Backend listening on port 5001" || warn "Backend not listening on port 5001"
lsof -iTCP:8000 -sTCP:LISTEN -P -n >/dev/null 2>&1 && ok "AI service listening on port 8000" || warn "AI service not listening on port 8000"
lsof -iTCP:5173 -sTCP:LISTEN -P -n >/dev/null 2>&1 && ok "Frontend listening on port 5173" || warn "Frontend not listening on port 5173"

curl -fsS "http://127.0.0.1:5001/api/health" >/dev/null 2>&1 && ok "Backend /api/health OK" || warn "Backend /api/health unreachable"
curl -fsS "http://127.0.0.1:5001/api/health/db" >/dev/null 2>&1 && ok "Backend /api/health/db OK" || warn "Backend /api/health/db unreachable"
curl -fsS "http://127.0.0.1:8000/health" >/dev/null 2>&1 && ok "AI service /health OK" || warn "AI service /health unreachable"
[[ -d "$ROOT_DIR/frontend/dist" ]] && ok "frontend/dist production build present" || warn "frontend/dist not built yet"

echo "Summary: $PASS passed, $FAIL failed"
exit $(( FAIL > 0 ? 1 : 0 ))

#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOG_DIR="$ROOT_DIR/.logs"
mkdir -p "$LOG_DIR"

require_cmd() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "ERROR: '$1' is not installed or not in PATH."
    exit 1
  fi
}

port_in_use() {
  lsof -iTCP:"$1" -sTCP:LISTEN -P -n >/dev/null 2>&1
}

wait_for_url() {
  local url="$1"
  local name="$2"
  local retries=25
  while (( retries > 0 )); do
    if curl -fsS "$url" >/dev/null 2>&1; then
      echo "READY: $name ($url)"
      return 0
    fi
    sleep 0.5
    retries=$((retries - 1))
  done
  echo "WARNING: $name did not respond at $url yet. Check logs in $LOG_DIR."
  return 1
}

require_cmd node
require_cmd npm
require_cmd lsof
require_cmd curl

if ! port_in_use 3306; then
  echo "ERROR: MySQL does not appear to be listening on port 3306. Start MySQL first (e.g. 'brew services start mysql')."
  exit 1
fi

echo "=== Starting Society Financial Management System ==="

# 1. AI Service (:8000)
if port_in_use 8000; then
  echo "INFO: AI service already running on port 8000 (skipping duplicate start)."
else
  if [[ ! -x "$ROOT_DIR/ai-service/venv/bin/uvicorn" ]]; then
    echo "ERROR: ai-service/venv/bin/uvicorn not found. Set up Python venv first."
    exit 1
  fi
  (
    cd "$ROOT_DIR/ai-service"
    nohup "$ROOT_DIR/ai-service/venv/bin/uvicorn" app.main:app --host 127.0.0.1 --port 8000 >"$LOG_DIR/ai-service.log" 2>&1 &
    echo $! >"$LOG_DIR/ai-service.pid"
  )
  wait_for_url "http://127.0.0.1:8000/health" "FastAPI AI Service"
fi

# 2. Backend (:5001)
if port_in_use 5001; then
  echo "INFO: Backend already running on port 5001 (skipping duplicate start)."
else
  (
    cd "$ROOT_DIR/backend"
    nohup npm run start >"$LOG_DIR/backend.log" 2>&1 &
    echo $! >"$LOG_DIR/backend.pid"
  )
  wait_for_url "http://localhost:5001/api/health" "Node.js Backend"
fi

# 3. Frontend (:5173)
if port_in_use 5173; then
  echo "INFO: Frontend already running on port 5173 (skipping duplicate start)."
else
  (
    cd "$ROOT_DIR/frontend"
    nohup npm run dev >"$LOG_DIR/frontend.log" 2>&1 &
    echo $! >"$LOG_DIR/frontend.pid"
  )
  wait_for_url "http://localhost:5173" "React Vite Frontend"
fi

echo ""
echo "Services:"
echo "  Frontend: http://localhost:5173"
echo "  Backend:  http://localhost:5001/api/health"
echo "  AI:       http://127.0.0.1:8000/health"
echo "Logs:       $LOG_DIR"
echo "Stop with:  ./scripts/stop-dev.sh"

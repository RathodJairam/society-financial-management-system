#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOG_DIR="$ROOT_DIR/.logs"

stop_pid_file() {
  local name="$1"
  local pid_file="$LOG_DIR/$2"
  if [[ -f "$pid_file" ]]; then
    local pid
    pid="$(cat "$pid_file")"
    if [[ -n "$pid" ]] && kill -0 "$pid" >/dev/null 2>&1; then
      kill "$pid" >/dev/null 2>&1 || true
      echo "Stopped $name (PID $pid)"
    else
      echo "$name PID $pid is not running"
    fi
    rm -f "$pid_file"
  else
    echo "$name has no managed PID file in $LOG_DIR"
  fi
}

stop_pid_file "Frontend" "frontend.pid"
stop_pid_file "Backend" "backend.pid"
stop_pid_file "AI Service" "ai-service.pid"

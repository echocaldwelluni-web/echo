#!/usr/bin/env bash
# One-command dev launcher: sets up Python venv + node deps on first run,
# then starts the FastAPI backend (:8000) and the Vite frontend (:5173) together.
set -euo pipefail
cd "$(dirname "$0")"

VENV=backend/.venv
PY=${PYTHON:-python3}

# ── Backend deps ──────────────────────────────────────────────────────
if [ ! -x "$VENV/bin/uvicorn" ]; then
  echo "▶ Creating Python venv in $VENV"
  "$PY" -m venv "$VENV"
  "$VENV/bin/pip" install --quiet --upgrade pip
  "$VENV/bin/pip" install --quiet -r backend/requirements.txt
fi

# ── Frontend deps ─────────────────────────────────────────────────────
if [ ! -d node_modules ]; then
  echo "▶ Installing root node packages"; npm install --silent
fi
if [ ! -d frontend/node_modules ]; then
  echo "▶ Installing frontend node packages"; (cd frontend && npm install --silent)
fi

# ── Env check ─────────────────────────────────────────────────────────
if [ ! -f backend/.env ]; then
  cp backend/.env.example backend/.env
  echo "⚠ Created backend/.env from .env.example — fill in your keys."
fi

# ── Run both ──────────────────────────────────────────────────────────
exec npx concurrently -n api,ui -c "blue.bold,green.bold" --kill-others-on-fail \
  "cd backend && ../$VENV/bin/uvicorn app.main:app --reload --port 8000" \
  "cd frontend && npm run dev"

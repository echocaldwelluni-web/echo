# ── Stage 1: Build React frontend ─────────────────────────────────────
FROM node:20-alpine AS frontend-builder
WORKDIR /build
COPY frontend/package*.json ./
RUN npm ci --silent
COPY frontend/ ./
RUN npm run build

# ── Stage 2: Python backend serving everything ─────────────────────────
FROM python:3.12-slim AS production
WORKDIR /app

# Install Python dependencies
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Copy backend application code
COPY backend/app ./app
COPY backend/server.py ./server.py

# Copy compiled frontend assets from Stage 1
COPY --from=frontend-builder /build/dist ./frontend/dist

# FRONTEND_PATH must point to the parent of the dist/ folder
ENV FRONTEND_PATH=/app/frontend

EXPOSE 8000

# PORT is injected by Render (and other platforms); falls back to 8000 locally
CMD uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}

# Autonomous AI QA Engineer (Backend + Frontend + Playwright Chromium)
FROM node:22-bookworm-slim

ENV NODE_ENV=production
WORKDIR /app

# OpenSSL is required by Prisma query engine; ca-certificates for HTTPS requests
RUN apt-get update && apt-get install -y --no-install-recommends \
  openssl \
  ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# Install workspace dependencies
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
COPY demo-app/package.json ./demo-app/package.json

RUN npm ci --include=dev

# Copy application source
COPY backend ./backend
COPY frontend ./frontend

# Generate Prisma Client & build backend + frontend
RUN npm --workspace=backend run prisma:generate \
  && npm --workspace=backend run build \
  && npm --workspace=frontend run build

# Install Chromium and all required OS shared libraries for Playwright
RUN npx playwright install --with-deps chromium

# Ensure artifact storage directory exists
RUN mkdir -p /app/backend/storage/artifacts

WORKDIR /app/backend

ENV PORT=4000
ENV HOST=0.0.0.0
ENV SERVE_FRONTEND=true
ENV PLAYWRIGHT_HEADLESS=true

EXPOSE 4000

CMD ["sh", "-c", "../node_modules/.bin/prisma migrate deploy && node dist/index.js"]

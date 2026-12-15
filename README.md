# Autonomous AI QA Engineer

An AI-assisted QA testing platform that explores authorised websites with Playwright, generates structured test scenarios with Google Gemini (`@google/genai`), executes restricted browser actions in isolated Chromium contexts, and generates evidence-backed bug reports stored in PostgreSQL.

## Technology Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Lucide Icons, Recharts
- **Backend:** Node.js, TypeScript, Fastify v5, Zod
- **Database:** PostgreSQL + Prisma ORM
- **Browser Automation:** Playwright (Headless Chromium)
- **AI Integration:** Official Google Gen AI SDK (`@google/genai`) with structured JSON schemas
- **File Storage:** Modular `ArtifactStorageProvider` (`LocalArtifactStorage` under `backend/storage/artifacts`)

## Folder Structure

```text
Autonomous AI QA Engineer/
├── Dockerfile                # Production QA Platform image (Backend + Frontend + Playwright Chromium)
├── render.yaml               # Render Blueprint (PostgreSQL + QA Platform + Separate Demo App)
├── railway.toml              # Railway config for QA Platform service
├── backend/                  # Fastify API, Prisma schema, Playwright explorer & executor, Gemini SDK
│   ├── prisma/schema.prisma
│   ├── storage/artifacts/    # Failure screenshots served at /artifacts/*
│   ├── tests/                # Node test runner suites (Phase 1-6)
│   └── src/
│       ├── config/env.ts
│       ├── db/prisma.ts
│       ├── security/         # SSRF urlGuard.ts + credential sanitizer.ts
│       ├── storage/          # Modular artifact storage
│       ├── services/         # explorationService, geminiService, executionEngine, bugReportService
│       └── routes/           # REST API endpoints
├── frontend/                 # React + Tailwind developer dashboard (11 pages)
└── demo-app/                 # Isolated Student Attendance Portal demo website
    ├── Dockerfile            # Standalone container for deploying Demo App on its own URL
    ├── railway.toml          # Railway config for Demo App service
    └── src/server.ts
```

## Local Setup & Execution

1. **Install dependencies and Playwright Chromium:**

```bash
npm install
npm --workspace=backend exec -- playwright install chromium
```

2. **Configure environment variables:**

Copy `backend/.env.example` to `backend/.env` and set PostgreSQL and your Gemini API key:

```bash
cp backend/.env.example backend/.env
```

In `backend/.env`:
- `DATABASE_URL="postgresql://<your-pg-user>@localhost:5432/autonomous_qa?schema=public"`
- `GEMINI_API_KEY="your-google-ai-studio-key"`

3. **Create the PostgreSQL database and run Prisma migrations:**

```bash
createdb autonomous_qa
npm run prisma:migrate
```

4. **Start all three services locally:**

```bash
# Terminal 1 — Backend API (http://localhost:4000)
npm run dev:backend

# Terminal 2 — Frontend Dashboard (http://localhost:5173)
npm run dev:frontend

# Terminal 3 — Local Demo Target Website (http://localhost:4100)
npm run dev:demo
```

5. **Run Automated Verification Tests:**

```bash
npm run build
npm run test:backend
```

---


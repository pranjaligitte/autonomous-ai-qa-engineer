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

## Deploying to Render (Recommended — Single Blueprint)

`render.yaml` deploys **three separate resources** automatically:
1. **`autonomous-qa-db`** — Managed PostgreSQL database
2. **`autonomous-ai-qa`** — QA Platform (Fastify API + built React SPA + Playwright Chromium)
3. **`student-attendance-demo`** — Standalone Student Attendance Portal with its own independent `https://...onrender.com` URL

### Steps on Render
1. Initialize a Git repository and push this folder to GitHub/GitLab:
   ```bash
   git init
   git add .
   git commit -m "Initial Autonomous AI QA Engineer platform"
   git remote add origin <your-github-repo-url>
   git push -u origin main
   ```
2. In the [Render Dashboard](https://dashboard.render.com), click **New +** → **Blueprint**.
3. Connect your repository; Render automatically detects `render.yaml`.
4. When prompted for `GEMINI_API_KEY`, paste your Google AI Studio API key.
5. Click **Apply**. Render will build both Docker services and run `prisma migrate deploy` automatically on `autonomous-ai-qa`.
6. Once live:
   - Open your `student-attendance-demo` URL (e.g. `https://student-attendance-demo.onrender.com`) to confirm the demo portal is live.
   - Open your `autonomous-ai-qa` URL, click **New Testing Project**, and enter your deployed `student-attendance-demo` HTTPS URL!
   - *(Optional)* Attach a Render Persistent Disk mounted at `/app/backend/storage/artifacts` on `autonomous-ai-qa` so failure screenshots survive container restarts.

---

## Deploying to Railway (Two Separate Services + PostgreSQL)

1. Push this repository to GitHub.
2. Create a new **Railway Project** and add:
   - **PostgreSQL** database plugin.
   - **Service 1 (`autonomous-ai-qa`)**: Connect your repo with Root Directory `/` (uses `railway.toml` + `Dockerfile`).
     - Set environment variables:
       - `DATABASE_URL=${{Postgres.DATABASE_URL}}`
       - `GEMINI_API_KEY=<your-key>`
       - `NODE_ENV=production`
       - `SERVE_FRONTEND=true`
       - `CORS_ORIGIN=*`
       - `ALLOW_LOCAL_DEMO_TESTING=false`
     - *(Optional)* Add a Volume mounted at `/app/backend/storage/artifacts`.
   - **Service 2 (`student-attendance-demo`)**: Connect the same repo as a second service with **Root Directory** `/demo-app` (uses `demo-app/railway.toml` + `demo-app/Dockerfile`).
     - Generate a public domain for Service 2 under **Settings → Networking**.
3. Open Service 1's public domain and test Service 2's public domain independently!

## Security & Reliability Controls

- **SSRF Protection (`urlGuard.ts`):** Blocks `file://`, embedded URL credentials, `localhost`, private/reserved IPv4 & IPv6 ranges, DNS resolutions to private IPs, and cloud metadata endpoints (`169.254.169.254`, `metadata.google.internal`). In production (`ALLOW_LOCAL_DEMO_TESTING=false`), only public HTTPS/HTTP targets (such as your independently deployed `student-attendance-demo` URL) are permitted.
- **Restricted Action Engine:** Only executes the 9 whitelisted actions (`navigate`, `click`, `fill`, `select`, `scroll`, `assertVisible`, `assertText`, `assertUrl`, `waitForElement`). Never executes AI-generated JavaScript.
- **Evidence-First Outcomes:** Tests without explicit verified assertions are classified `INCONCLUSIVE` rather than silently marked `PASSED`. CAPTCHA/anti-bot gates immediately stop execution as `BLOCKED`.
- **Credential Redaction:** Password field values are masked as `[REDACTED]` in stored step logs.

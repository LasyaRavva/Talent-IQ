<h1 align="center">Talent IQ — Full-Stack Technical Interview & Career Prep Platform</h1>

![Demo App](/frontend/public/screenshot-for-readme.png)

## Features

- **Collaborative Interview Rooms**: Real-time HD video calls, mic/camera toggles, screen sharing, call recording, and room chat powered by Stream Video & Stream Chat (`2` to `5` configurable participants per room, joinable by room code).
- **VS Code-Style Coding Workspace**: Monaco Editor supporting JavaScript, Python, and Java with isolated remote execution via Judge0 (`/api/code/execute`), rate limiting, execution timeouts, and automated test-case pass/fail feedback with confetti notifications.
- **Practice Problems Library**: Solo coding workspace with problem descriptions, examples, constraints, starter code, and instant run output.
- **AI Coach & Mock Interview Studio (`/ai-coach`)**:
  - Dedicated **Chat** and **Voice** navigation modes (live transcript + hands-free mic/TTS flow appear in Voice mode; clean Markdown + syntax-highlighted code blocks appear in Chat mode).
  - Switch between **Coach** mode (concept explanations, complexity analysis) and **Interview** mode (structured mock questions + question/response/feedback cards) with configurable **Topic** and **Difficulty**.
  - Supports browser speech recognition (Chrome/Edge) and optional server-side audio transcription (`/api/ai/transcribe`).
- **Real-Time Resume Checker (`/resume-checker`)**:
  - Upload **PDF** (`pdf-parse`), **DOCX** (`mammoth`), or **TXT** resumes (up to 5 MB) or paste resume text directly.
  - Compares resume content against a target role and job description to stream evidence-first **Match Score**, **Section Scores**, **Strong Matches**, **Gaps**, **Risk Flags**, **Rewrite Suggestions**, and **Verdict**, with one-click copy and PDF report export.
- **Dashboard & Services**: Live stats, active/recent session management, host room creation (`2`–`5` members), room-code joining, and an in-app Services overview.
- **Mobile-Responsive UI**: Single-mounted tabbed layouts on mobile/tablet (`< 1024px`) for solo coding (`Problem | Code | Output`) and live sessions (`Call | Problem | Code | Output`), overlay session chat on small screens, and viewport-fitted AI Coach views.
- **Auth & Background Jobs**: Authentication via Clerk (`@clerk/express` + `@clerk/clerk-react`), MongoDB + Mongoose persistence, TanStack Query state management, and Inngest background user sync.

---

## Tech Stack

- **Frontend**: React 19, Vite 7, Tailwind CSS v4, DaisyUI 5, React Router 7, TanStack Query, Monaco Editor, Stream Video & Stream Chat SDKs, Lucide Icons
- **Backend**: Node.js, Express 5, MongoDB & Mongoose, Clerk Express, Stream Node SDK & Stream Chat, Inngest, Multer, `pdf-parse`, `mammoth`
- **AI Providers (Configurable Fallback Chain)**: Google Gemini, OpenAI-compatible APIs (OpenAI, Groq, OpenRouter), optional local Ollama, plus offline local fallback

---

## Environment Variables Setup

### Local Development (Root `.env` or `backend/.env` + `frontend/.env`)

#### Backend (`backend/.env` or root `.env`)

```env
PORT=3000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

DB_URL=your_mongodb_connection_string

CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
CLERK_SECRET_KEY=your_clerk_secret_key

STREAM_API_KEY=your_stream_api_key
STREAM_API_SECRET=your_stream_api_secret

INNGEST_EVENT_KEY=your_inngest_event_key
INNGEST_SIGNING_KEY=your_inngest_signing_key

# AI Provider Configuration (recommended for cloud/live & dev: gemini or openai)
AI_PROVIDER=gemini

# Google Gemini
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.8-flash

# OpenAI-compatible fallback / secondary provider (OpenAI, Groq, OpenRouter, etc.)
OPENAI_API_KEY=your_openai_compatible_api_key
OPENAI_MODEL=gpt-4o-mini
OPENAI_BASE_URL=https://api.openai.com/v1
```

#### Optional Local AI With Ollama (Development Only)

If you want to use a local Ollama model instead of cloud APIs during local development:

```env
AI_PROVIDER=ollama
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=llama3.1:8b
```

```bash
ollama pull llama3.1:8b
ollama serve
```

> **Note:** Do **not** set `OLLAMA_BASE_URL`, `OLLAMA_MODEL`, or `AI_PROVIDER=ollama` in cloud deployments (such as Render) unless you host a reachable Ollama instance. When `OLLAMA_BASE_URL` is omitted and `AI_PROVIDER` is not `ollama`, the backend automatically skips Ollama and uses `GEMINI_API_KEY` / `OPENAI_API_KEY` (with automatic fallback between configured providers).

#### Frontend (`frontend/.env`)

```env
VITE_CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
VITE_API_URL=http://localhost:3000/api
VITE_STREAM_API_KEY=your_stream_api_key
```

---

## Run Locally

### 1. Install dependencies

From the repository root:

```bash
npm run install:all
```

### 2. Start the Backend

```bash
cd backend
npm run dev
```

### 3. Start the Frontend

```bash
cd frontend
npm run dev
```

---

## Single-Site Production Deployment (Render / Railway / VPS)

This repository deploys as a single web service:

- `npm run build` compiles the Vite React app into `frontend/dist` and copies it into `backend/dist` via [scripts/copy-frontend-build.mjs](scripts/copy-frontend-build.mjs).
- Express (`backend/src/server.js`) serves API routes under `/api/*`, health checks at `/api` and `/health`, and the built React SPA from `backend/dist`.
- A [render.yaml](render.yaml) blueprint is included at the repository root.

### Production Environment Variables

Configure these environment variables on Render (or your host):

```env
NODE_ENV=production
PORT=3000
CLIENT_URL=https://your-domain.com

DB_URL=your_mongodb_connection_string

CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
CLERK_SECRET_KEY=your_clerk_secret_key
VITE_CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
VITE_STREAM_API_KEY=your_stream_api_key

STREAM_API_KEY=your_stream_api_key
STREAM_API_SECRET=your_stream_api_secret

INNGEST_EVENT_KEY=your_inngest_event_key
INNGEST_SIGNING_KEY=your_inngest_signing_key

AI_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.8-flash

OPENAI_API_KEY=your_openai_compatible_api_key
OPENAI_MODEL=gpt-4o-mini
OPENAI_BASE_URL=https://api.openai.com/v1
```

> For same-domain deployment, `VITE_API_URL` is optional—when omitted at build time, the frontend calls `/api` on the current origin automatically. Avoid setting `OLLAMA_BASE_URL` or `AI_PROVIDER=ollama` in production.

### Build and Start Commands

Run from the repository root:

```bash
npm run build
npm start
```

On Render / Railway / VPS:

- **Root Directory**: repository root (`.`)
- **Build Command**: `npm run build`
- **Start Command**: `npm start`
- **Clerk Setup**: Add your production URL to Clerk allowed origins and redirect URLs

# VERONICA: Plan My Project

> **Clarify before create. AI recommends, humans decide.**

VERONICA turns vague, messy client messages (including typos, slang, Hinglish, and Marathi mixed with English) into structured, evidence-locked project briefs where every **Confirmed** requirement is backed by the client's exact words and everything else is explicitly flagged as **Unclear** or **Missing**.

Built by **Team Hexa Agents**.

---

## Architecture & File Structure

Single Node.js 20+ service: Express + TypeScript API serving a built React + Vite + Tailwind CSS frontend. No database, no login — working projects live in browser `localStorage` with JSON Export/Import.

```
├── package.json
├── tsconfig.json / tsconfig.server.json / tsconfig.client.json
├── vite.config.ts / tailwind.config.ts / postcss.config.js / vitest.config.ts
├── render.yaml                    # One-click Render Blueprint (free tier)
├── .env.example
├── shared/
│   ├── schema.ts                  # Shared Zod schemas & TypeScript types
│   ├── evidenceLock.ts            # Deterministic verbatim quote check & offset calculator
│   └── readiness.ts               # Deterministic readiness rules, question sorter & EARS filter
├── server/src/
│   ├── index.ts                   # Express server (trust proxy, helmet, rate limit, SPA fallback)
│   ├── env.ts                     # Zod-validated environment config
│   ├── llm/gemini.ts              # Single swappable Gemini adapter (JSON mode, temp 0, retry)
│   ├── prompts.ts                 # Injection-hardened prompts & JSON Schemas
│   ├── services/pipeline.ts       # Pass 1 -> Quote-Lock -> Pass 2 Audit -> Readiness
│   └── routes/api.ts              # /api/health, /api/analyze, /api/reanalyze, /api/tripwire
├── client/
│   ├── index.html
│   └── src/
│       ├── App.tsx                # Workspace & /answer route switcher
│       ├── data/samples.ts        # 3 sample client requests
│       ├── hooks/useProject.ts    # State + localStorage + edit/tripwire actions
│       ├── lib/                   # api.ts, storage.ts, clientLink.ts, export.ts
│       └── components/            # Blueprint UI across all 7 stages + AnswerPage + Tripwire
└── tests/
    ├── evidenceLock.test.ts
    ├── readiness.test.ts
    └── clientLink.test.ts
```

---

## How Evidence-Lock Works

1. **Pass 1 (AI Extract / Re-analyze):** Gemini extracts items across `deliverables`, `features`, `constraints`, `deadline`, `budget`, `users`, and `platform`, classifying each on **Clarity** (`Confirmed` / `Unclear` / `Missing`) × **Impact** (`Foundational` / `Flexible` / `Optional`).
2. **Deterministic Quote-Lock (Code):** Every `Confirmed` item must supply a quote that genuinely exists inside the client's source text. Character offsets are **always computed in code**, never trusted from the AI. Missing/fabricated quotes are downgraded to `Unclear`.
3. **Pass 2 (AI Entailment Audit):** A separate Gemini verification call checks whether each verbatim quote actually *supports* the claim without exaggerating vague terms (e.g., `"quickly"` does not confirm `"2 weeks"`). Failures (or audit outages) **fail closed** and downgrade the item to `Unclear`.
4. **Deterministic Readiness (Code):**
   - `Ready`: All Foundational items confirmed & zero open contradictions
   - `Needs Clarification`: Some Foundational items Unclear, a few Missing, or minor contradictions open
   - `Not Ready`: Most Foundational items Missing (`>= ceil(total / 2)`) or any major contradiction open

---

## Local Setup

### Prerequisites
- **Node.js 20+** and **npm**
- A **Google Gemini API key** from [Google AI Studio](https://aistudio.google.com/apikey)

### Steps
```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# Edit .env and set GEMINI_API_KEY (and optionally GEMINI_MODEL, default: gemini-3.8-flash)

# 3. Run unit tests
npm test

# 4. Start development servers (API on :3000, Vite on :5173 with /api proxy)
npm run dev
```

To run the production build locally:
```bash
npm run build
npm start
# Open http://localhost:3000
```

---

## Step-by-Step Render Deployment (from GitHub)

1. Push this repository to GitHub (confirm `.env` is ignored by `.gitignore` and never committed).
2. Log in to [Render](https://render.com) and click **New → Blueprint**.
3. Connect your GitHub repository. Render automatically detects `render.yaml` with:
   - `type: web`, `runtime: node`, `plan: free`
   - `buildCommand: npm ci --include=dev && npm run build`
   - `startCommand: npm start`
   - `healthCheckPath: /api/health`
4. When prompted for environment variables, enter your **`GEMINI_API_KEY`** (`sync: false` keeps secrets out of Git).
   - `GEMINI_MODEL` defaults to `gemini-3.8-flash` (you can override it in Render's Environment tab if desired).
5. Click **Apply** and wait for the build to complete.
6. Verify deployment by opening `https://<your-app>.onrender.com/api/health` — it should return `"status": "ok"` and `"modelConfigured": true`.
7. Test `/answer` directly on refresh — Express falls back to `dist/client/index.html` for all non-API routes.

> **Note:** On Render's free tier, the service sleeps after idle periods. VERONICA automatically displays a **"Waking up the server"** notice if the first request takes longer than a few seconds.

---

## 3-Minute Demo Script

- **0:00–0:25 (Problem & Stage 1 — Input):** Open VERONICA, point out the blueprint layout, motto (*"Clarify before create"*), and privacy notice. Click the **Hinglish Cafe App** or **Vague English** sample and click **Analyze Request**.
- **0:25–1:00 (Stages 2–3 — Evidence-Lock & Expectation Gaps):** Show the **Evidence-Lock Report** (verbatim check + second AI audit). Click any quote to highlight its exact phrase inside the sticky **Source Evidence** panel with character offsets. Scroll to **Expectation Gap View** and click **Turn into client question** on a vague phrase like `"modern"` or `"ASAP"`.
- **1:00–1:45 (Stages 4–5 — Clarify & No-DB Client Link):** Show the max 5 prioritized questions. Click **Client Answer Link** to show the `/answer#data=...` compressed link + privacy warning. Answer a question with a deliberate contradiction (e.g., `"Actually 5 pages with online payment cart"`) and click **Re-analyze with Answers**.
- **1:45–2:15 (Stage 6 — Deterministic Readiness & Human Gate):** Point out the contradiction alert and code-computed **NOT READY** badge. Resolve the contradiction (or note the human override), then click **Approve Brief & Handover**.
- **2:15–3:00 (Stage 7 — Brief, EARS, Tripwire & Export):** Show the editable brief, **Confirmed-only EARS requirements**, and deliverables checklist. Paste a follow-up message in **Scope-Creep Tripwire** (`"Also add an admin dashboard and launch Friday!"`), accept or reject it, and finish with **Copy as Markdown** and **Print / Save PDF**.

---

## Known Limitations

- **No server persistence or accounts:** All state lives in browser `localStorage` (`Export JSON` / `Import` for backups and sharing across devices).
- **Client link size limit:** URLs longer than 4,000 characters trigger the JSON file fallback so chat apps don't truncate links.
- **No encryption on client links:** Compressed URL fragments are readable by anyone holding the link (warning shown prominently).
- **Free-tier cold starts & API quotas:** Render free web services sleep when idle (~30–60s wakeup). Gemini rate limits (HTTP 429) trigger one automatic retry before showing a clear message while keeping user input intact.
- **Second verification pass latency:** Evidence-Lock makes two sequential LLM calls per analysis when Confirmed items exist.
- **Model availability:** `GEMINI_MODEL` defaults to `gemini-3.8-flash` per project configuration; ensure your Gemini API key has access to the configured model ID or override `GEMINI_MODEL` in `.env` / Render environment variables.

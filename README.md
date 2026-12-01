# PersonaUX AI
### *Test your website through the eyes of real users*

> **AI Persona-Based UX Testing Agent** — Simulate real user personas with Playwright, run automated browser journeys, detect usability and WCAG accessibility issues (`axe-core` + Gemini AI + rule-based heuristics), replay step-by-step screenshots, review findings, compare before-and-after runs, and export PDF/CSV reports.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 · TypeScript · Vite · Tailwind CSS · Recharts · Lucide Icons |
| Backend | Python 3.12 · FastAPI · Uvicorn · Pydantic v2 |
| Database | SQLite · SQLAlchemy 2.0 |
| Browser Automation | Playwright (Chromium) + Server-Sent Events (SSE) |
| Accessibility | axe-core v4.10.2 (WCAG 2.0/2.1 A & AA) |
| AI Analysis | Google Gemini API (`google-generativeai`) + deterministic rule-based fallback |
| Exports | `fpdf2` (PDF) · Python `csv` (CSV) |
| Demo Target App | ShopEasy E-Commerce (React + TypeScript + Vite on port 3001, with UX Issue Mode toggle) |

---

## Prerequisites (Windows + VS Code)

- **Node.js** >= 20
- **Python** >= 3.11
- **VS Code** (recommended, open the `personaux-ai` folder)

---

## Quick Start (Windows)

### Option A — One-Click Startup Scripts (Recommended)

From the project root (`personaux-ai/`), run:

```bat
start_all.bat
```

Or start each service individually:

```bat
start_backend.bat
start_demo.bat
start_frontend.bat
```

### Option B — VS Code Integrated Terminals

Open 3 terminals in VS Code:

**Terminal 1 — Backend (`http://localhost:8000`)**
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
playwright install chromium
python run.py
```

**Terminal 2 — Demo Website (`http://localhost:3001`)**
```powershell
cd demo-app
npm install
npm run dev
```

**Terminal 3 — Frontend Dashboard (`http://localhost:5173`)**
```powershell
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** in your browser.

---

## AI API Configuration (Optional)

PersonaUX AI works with or without a Gemini API key:
- **With `GEMINI_API_KEY`**: Performs evidence-backed multimodal/contextual UX analysis alongside `axe-core` and rule-based detection.
- **Without `GEMINI_API_KEY`**: Browser automation, `axe-core` WCAG scanning, and rule-based UX detection continue to operate normally.

To enable Gemini AI:
1. Copy `.env.example` to `backend/.env` (if not already created).
2. Add your key in `backend/.env`:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   BROWSER_HEADLESS=true
   ```
3. Restart the backend (`start_backend.bat`) and check **Settings** (`http://localhost:5173/settings`) to confirm **Gemini AI Configured**.

---

## How to Run the Live Demo

1. Start all 3 services (`start_all.bat`).
2. Open **http://localhost:5173** and inspect live metrics on the **Dashboard**.
3. Go to **New Test** (`/new-test`):
   - Select **Demo App (ShopEasy)** (`http://localhost:3001`).
   - Toggle **UX Issue Mode ON** (baseline), select 3+ personas (e.g., *First-Time User*, *Elderly User*, *User with Low Vision*) and a journey (e.g., *User Registration*).
   - Click **Start Test** and watch live Playwright progress, URLs, actions, and screenshots stream in real time.
4. Once completed, open **Journey Replay** (`/test-runs/:id/replay`) to step through screenshots, durations, and AI observations.
5. Open **Findings** (`/findings`) to filter, sort, review (**Accept / Mark as Resolved / Reject / Reopen** with comments), and export **PDF** or **CSV** reports.
6. Run a second test on **New Test** with **UX Issue Mode OFF** (Standard mode), then open **Comparison** (`/comparison`) to compare Baseline vs. Candidate runs side-by-side.

---

## Project Structure

```
personaux-ai/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app, CORS, static screenshot serving
│   │   ├── config.py            # Settings (pydantic-settings)
│   │   ├── database.py          # SQLAlchemy SQLite setup
│   │   ├── api/routes/          # health, personas, journeys, tests, findings, reports, demo_app
│   │   ├── models/              # Persona, Journey, TestRun, PersonaRun, JourneyStep, Finding, ReviewRecord
│   │   ├── schemas/             # Pydantic request/response schemas
│   │   ├── services/            # Execution manager, finding/report/comparison/export services
│   │   ├── ai/                  # Gemini API client + rule-based analyzer
│   │   ├── browser/             # Playwright Chromium automation engine
│   │   └── accessibility/       # Bundled axe-core runner
│   ├── screenshots/             # Captured Playwright PNG evidence
│   ├── requirements.txt
│   └── run.py
├── frontend/
│   ├── src/
│   │   ├── pages/               # Dashboard, Personas, Journeys, NewTest, TestRuns, LiveExecution, Replay, Findings, Comparison, Settings
│   │   ├── components/          # Layout, Sidebar, Header, StateViews, ToastContext
│   │   ├── services/api.ts      # Typed Axios API client
│   │   └── types/index.ts       # Shared TypeScript interfaces
│   └── package.json
├── demo-app/                    # ShopEasy React/TS/Vite target app (port 3001)
│   ├── src/                     # Home, Catalog, ProductDetail, Cart, Checkout, Login, Register, Help, UXModeContext
│   └── package.json
├── start_backend.bat
├── start_frontend.bat
├── start_demo.bat
├── start_all.bat
├── .env.example
└── README.md
```

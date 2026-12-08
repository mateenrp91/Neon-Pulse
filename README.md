# Neon Pulse: Number Rush

A fast, accessible, bilingual (**English / Persian RTL**) neon reflex puzzle arcade built with **React 19 + TypeScript + Vite 8** and enhanced for **ArvanCloud Edge** deployment.

## Key Features
- **5 Distinct Game Modes** (`360` stages across `Easy`, `Medium`, `Hard` tiers):
  - **Neon Number Rush**: Sequential scanning across 12 geometric arenas with ascending/reverse sequences.
  - **Shadow Memory Grid**: Timed pattern memorization before tiles cloak.
  - **Sudden Death · Time Bomb**: Per-target bomb fuse countdown (`4.0s` Easy / `3.0s` Medium / `2.0s` Hard).
  - **Color Pulse · Even & Odd**: Dynamic polarity flipping with high-contrast color + text + icon cues.
  - **Rule Switch**: Mid-stage adaptive shape, color, parity, threshold, and range rule shifts.
- **Instant Stage Transitions & Performance**:
  - Stages launch directly after a single first-run practice walkthrough (`hasCompletedFirstRunOnboarding`), with zero repetitive pre-stage guides on subsequent stages.
  - Direct `requestAnimationFrame` DOM kinematics for drifting tiles with zero per-frame React re-renders.
- **Focus Mode & Bilingual Accessibility**:
  - Granular controls for reduced motion, high contrast, simplified HUD, audio/music mixing, and English/Persian (`fa` RTL) UI.
- **Offline-First Android & Cloud Sync**:
  - Works completely offline as a single-player Capacitor Android / web game with local Guest UUID, IndexedDB + `localStorage` persistence, and optional native/web Google Sign-In cloud sync.
  - **Weekly Rankings & Edge Leaderboard** (`GET /api/leaderboards/weekly`, `GET /api/leaderboard`, `POST /api/runs/submit`, `POST /api/leaderboard/submit`) with server/edge-side score validation and local device fallback when offline.
  - **Dynamic Daily Challenges on the Edge** (`GET /api/dynamic-content`, `POST /api/challenges/daily`): Deterministic fallback offline with optional Edge AIaaS copy generation.
- **Privacy & Monetization Policy**: Optional **rewarded ads only** (zero banner ads, zero forced interstitials, zero IAP), zero tracking of sensitive personal data, and explicit analytics opt-in consent (disabled until accepted).

---

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. Type-check
npm run lint

# 3. Run unit & Edge worker test suite
npm test

# 4. Run development server on http://localhost:3000
npm run dev

# 5. Build production static bundle into dist/
npm run build
```

When running locally without an Edge backend deployed, all Edge requests automatically fall back to local device storage and deterministic daily spotlights without errors.

---

## ArvanCloud Edge Configuration

Copy `.env.example` or configure variables in your deployment environment. **Never expose database tokens or AI API keys in frontend `VITE_*` variables.**

### Frontend Environment Variable (Public Build-Time)
| Variable | Purpose |
| :--- | :--- |
| `VITE_EDGE_API_URL` | Base URL of your deployed ArvanCloud Edge Worker (e.g. `https://api.your-game.ir`). Leave empty to use same-origin `/api/*` routing or offline local fallback. |

### ArvanCloud Edge Worker Environment Variables (`edge/worker.ts`)
Set these strictly in the **ArvanCloud Edge Function / Worker** dashboard secrets:

| Variable | Required | Purpose |
| :--- | :--- | :--- |
| `ARVAN_DB_URL` | Optional | HTTPS endpoint for your ArvanCloud Managed Database / REST gateway (`/leaderboard`). Falls back to bounded in-memory Edge state if unset. |
| `ARVAN_DB_TOKEN` | Optional | Secret Bearer token for `ARVAN_DB_URL`. |
| `EDGE_AI_ENDPOINT` | Optional | HTTPS OpenAI-compatible AIaaS endpoint for generating bilingual daily challenge spotlights & tips. Falls back deterministically if unset. |
| `EDGE_AI_API_KEY` | Optional | Secret Bearer key for `EDGE_AI_ENDPOINT`. |
| `EDGE_AI_MODEL` | Optional | Model ID passed to AIaaS (defaults to `gpt-4o-mini`). |
| `ALLOWED_ORIGIN` | Optional | Allowed CORS origin for browser requests (defaults to `*`). |

---

## Deploying to ArvanCloud

1. **Build the Frontend Static Bundle**:
   ```bash
   VITE_EDGE_API_URL="https://edge.your-domain.example" npm run build
   ```
   Upload the generated `dist/` folder to **ArvanCloud Object Storage / CDN** (Static Web Hosting with SPA fallback to `index.html`).

2. **Deploy the Edge Worker (`edge/worker.ts`)**:
   - Bundle `edge/worker.ts` (for example with `npx esbuild edge/worker.ts --bundle --format=esm --outfile=dist-edge/worker.js`) and deploy it to **ArvanCloud Edge Functions / Workers**.
   - Configure `ARVAN_DB_URL`, `ARVAN_DB_TOKEN`, and optionally `EDGE_AI_ENDPOINT` / `EDGE_AI_API_KEY` as encrypted environment variables on the worker.
   - Route `/api/*` on your ArvanCloud CDN domain (or your custom `VITE_EDGE_API_URL` subdomain) directly to the Edge Worker.

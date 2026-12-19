# Nomora — Web Deployment Guide

Nomora uses a single React 19 + TypeScript + Vite codebase (`dist/`) that runs in desktop, tablet, and mobile browsers (Chrome, Safari, Firefox, Edge) without requiring installation.

## 1. Prerequisites

- Node.js 22+
- npm

Install dependencies:

```bash
npm install --legacy-peer-deps
```

> Note: Strict `npm install` currently reports an `ERESOLVE` peer conflict because `@capacitor-firebase/authentication@8.7.0` declares `peerOptional firebase@"^12.6.0"` while this project uses `firebase@"^13.4.0"`. Upgrading `@capacitor-firebase/authentication` to `9.0.0` requires `@capacitor/core >= 9.0.0`. See `PLATFORM_VALIDATION_REPORT.md` for details.

## 2. Environment Variables

Configure environment variables via `.env` (for local builds) or your hosting provider's dashboard. See `.env.example` for the complete list.

Client-side variables (exposed in the built bundle — never put secrets here):

| Variable | Description |
| --- | --- |
| `VITE_API_BASE_URL` | Optional backend API base URL. Leave empty when served from the same origin as `server.ts`, or set to your deployed API origin (e.g., `https://api.example.com`). |
| `VITE_REWARDED_ADS_ENABLED` | Set to `false` to disable rewarded ad prompts on web builds. |
| `VITE_AD_TEST_MODE` | Development-only flag (automatically disabled in production builds). |

Server-side variables (when deploying the full-stack `server.ts` backend):

- `PORT` (default `3000`)
- `ALLOWED_ORIGINS` (comma-separated extra CORS origins)
- `SQL_HOST`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`
- `DATABASE_SSL`, `DATABASE_SSL_REJECT_UNAUTHORIZED`
- `FIREBASE_PROJECT_ID`, `ADMIN_EMAIL`, `ADMIN_EMAILS`

Without `SQL_HOST` and `SQL_DB_NAME`, `server.ts` runs in safe mock/fallback mode while single-player progress continues to persist locally in IndexedDB and `localStorage`.

## 3. Build for Production

Static Web + PWA build (outputs to `dist/`):

```bash
npm run build:web
# equivalent to: npm run build
```

Full-stack build (Web + Express API server):

```bash
npm run build
npm run build:server
npm start
```

Local preview of the static production build:

```bash
npm run preview
```

## 4. Verification Checks

```bash
npm run lint
npm test
```

## 5. Deploying the Static Build (`dist/`)

Upload `dist/` to any HTTPS static host (Cloudflare Pages, Netlify, Vercel, Firebase Hosting, Nginx, etc.).

### Important Hosting Rules

1. **HTTPS Required**: Service workers and PWA installation require HTTPS (except `localhost`).
2. **SPA Fallback**: Route non-file requests to `/index.html` while excluding `/api/*`.
3. **Cache Headers**:
   - `sw.js`, `manifest.webmanifest`, and `index.html`: `Cache-Control: no-cache` so updates propagate reliably.
   - `assets/*` and `fonts/*`: long-lived immutable caching (`Cache-Control: public, max-age=31536000, immutable`).
4. **Reverse Proxy**: If using the Express backend, proxy `/api/*` to the running Node server and never cache `/api/*` responses.

### Nginx Example Snippet

```nginx
location / {
    try_files $uri $uri/ /index.html;
}

location = /sw.js {
    add_header Cache-Control "no-cache";
}

location = /manifest.webmanifest {
    add_header Cache-Control "no-cache";
}
```

## 6. Browser Compatibility Notes

- **Mouse & Touch**: Supported across desktop, mobile, and tablet viewports.
- **Audio**: Web Audio unlocks automatically on the first pointer, touch, or keyboard interaction.
- **Persistence**: Game progress is stored locally per origin/device via IndexedDB (`neon_pulse_android_db`) and `localStorage`. Progress does not automatically sync across different browsers or devices unless cloud sync is enabled and configured.

<div align="center">

# 🏙️ CivicPulse
### Mumbai Hyperlocal Civic Intelligence Command Center

*An open-source, spatial mapping dashboard for reporting, tracking, and resolving potholes, waterlogging, streetlight outages, and drainage issues across Mumbai wards.*
App is Live:- https://civic-pulse-gamma-six.vercel.app/

[![SWoC '27](https://img.shields.io/badge/Program-SWoC_'27-06b6d4?style=for-the-badge&logo=github&logoColor=white)](https://github.com/CoderSoham345/CivicPulse)
[![License: MIT](https://img.shields.io/badge/License-MIT-10b981?style=for-the-badge)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-99.3%25-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](#tech-stack)
[![React](https://img.shields.io/badge/React-Vite-61DAFB?style=for-the-badge&logo=react&logoColor=black)](#tech-stack)
[![Leaflet](https://img.shields.io/badge/Maps-Leaflet-199900?style=for-the-badge&logo=leaflet&logoColor=white)](#architecture--features)

[![GitHub Stars](https://img.shields.io/github/stars/CoderSoham345/CivicPulse?style=flat-square&color=f59e0b)](https://github.com/CoderSoham345/CivicPulse/stargazers)
[![GitHub Issues](https://img.shields.io/github/issues/CoderSoham345/CivicPulse?style=flat-square&color=ef4444)](https://github.com/CoderSoham345/CivicPulse/issues)
[![GitHub PRs](https://img.shields.io/github/issues-pr/CoderSoham345/CivicPulse?style=flat-square&color=8b5cf6)](https://github.com/CoderSoham345/CivicPulse/pulls)

</div>

---

## ✨ Architecture & Features

| Feature | What It Does |
| :--- | :--- |
| 🗺️ **Dual-Engine Spatial Map** | Powered by Leaflet with **MapTiler dark vector tiles** (`streets-v2-dark`), **Hybrid Satellite** view, and automatic fallback to free **CARTO dark tiles** — zero setup required. |
| 📍 **Haversine Proximity Detector** | Real-time **150-meter duplicate warning** when reporting new incidents to keep the ward map clean and accurate. |
| 📊 **Executive KPI Metric Row** | Dynamically computed total reports, active critical alerts, median resolution time (`24.8 hrs`), and highest-severity ward tracker. |
| 🧭 **Full Command Center Navigation** | Switch seamlessly across *Spatial Live Map*, *Ward Analytics*, *Live Incident Feed*, *Ward Leaderboards*, *Dispatch & Resolutions*, and *Audit & PR Review*. |
| ⚡ **Interactive Inspector & Pipeline** | Live upvote severity counter with `localStorage` persistence, local discussion threads, and a 5-stage resolution pipeline: **`Reported` → `Verified` → `Dispatched` → `In Progress` → `Resolved`**. |

---

## 🛠️ Tech Stack

<div align="center">

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![Leaflet](https://img.shields.io/badge/Leaflet-199900?style=for-the-badge&logo=leaflet&logoColor=white)

</div>

---

## 🚀 Local Setup & Quickstart

No API keys or `.env` files are required to run locally — CivicPulse automatically falls back to free CARTO dark tiles out of the box.

```bash
# 1. Clone the repository
git clone [https://github.com/CoderSoham345/CivicPulse.git](https://github.com/CoderSoham345/CivicPulse.git)
cd CivicPulse

# 2. Install dependencies
npm install --legacy-peer-deps

# 3. Start the development server
npm run dev
```

 docs/50-architecture-diagram
---

## Architecture & Data Flow

```mermaid
flowchart TD
    User[User] --> TopBar[TopBar filters]
    User --> ReportModal[ReportModal]
    ReportModal --> Duplicate[Haversine duplicate detector]
    Duplicate --> Storage[(localStorage)]
    Storage --> IssueMap[IssueMap]
    TopBar --> IssueMap
    IssueMap --> DetailPanel[DetailPanel]
    IssueMap --> Tiles[MapTiler]
    Tiles -. fallback .-> Carto[CARTO]
```

Data flow:
- User filters issues in TopBar.
- User reports an issue in ReportModal.
- Duplicate detector checks nearby reports.
- Data is saved in localStorage.
- IssueMap shows issues on the map.
- DetailPanel shows one issue in detail.
- Map uses MapTiler, with CARTO as fallback.

 feat/pwa-offline-support
---

## 📱 Progressive Web App (PWA) & Offline Support

CivicPulse can be installed on desktop and mobile devices and continues to work with locally stored incident data when offline.

### Installing CivicPulse

- **Chrome / Edge (Desktop):** Open the deployed app (or production preview), click the **Install CivicPulse** icon in the address bar (or menu → *Save and share* / *Apps* → *Install this site as an app*).
- **Android (Chrome):** Open the menu (`⋮`) and tap **Install app** or **Add to Home screen**.
- **iOS (Safari):** Tap **Share** → **Add to Home Screen**.

### Offline Functionality

- All civic issue reports, upvotes, resolution statuses, and discussion comments are persisted in `localStorage` (`civicpulse_mumbai_command_center_v3`).
- After the first visit to a production build, the app shell (HTML, JavaScript, bundled Leaflet CSS, icons, and manifest) is served from the service worker cache so refreshing the page offline—including deep-linked URLs like `/?issue=issue-1`—loads without a blank screen.
- Creating new reports, upvoting, updating statuses, adding comments, filtering, and switching between views continue to work offline against local storage.
- The **TopBar** displays real-time browser connectivity status (`ONLINE • 24 WARDS` vs. `OFFLINE MODE • LOCAL DATA`).

### Service Worker & Caching Overview

- Implemented in [`public/sw.js`](public/sw.js) and registered in production builds only via [`src/utils/registerServiceWorker.ts`](src/utils/registerServiceWorker.ts).
- At build time, the `inject-sw-precache` Vite plugin in [`vite.config.ts`](vite.config.ts) injects the exact hashed `dist/` asset list and a SHA-256 cache version hash into `dist/sw.js`.
- **Navigation requests:** Network-first with cached `/index.html` fallback.
- **Same-origin static assets:** Cache-first with runtime cache fill.
- **Cross-origin requests:** Intentionally bypassed—third-party resources such as MapTiler/CARTO map tiles and Unsplash photos are not aggressively cached.

### Known Limitations

- **Live map tiles:** MapTiler and CARTO basemap tiles require an active internet connection. When offline (or if external tile providers are unreachable), the map displays a non-blocking offline notice while keeping incident pins, heatmap density, popups, tooltips, and location picking usable.
- **Remote evidence photos:** External image URLs (such as Unsplash presets) may fail to load offline; the inspector falls back cleanly to its built-in placeholder card.
- **Local-only persistence:** Offline changes are stored locally in the browser and are not automatically synchronized to a remote server.

### Testing PWA & Offline Mode

The service worker is registered **only in production builds** (`import.meta.env.PROD`), not during `npm run dev`.

```bash
# Typecheck, run tests, and build production bundle
npm run lint
npm test
npm run build

# Serve the production build locally
npm run preview
```

Open the preview URL in Chrome/Edge DevTools:
1. Check **Application → Manifest** to verify metadata and icons.
2. Check **Application → Service Workers** to confirm `/sw.js` is active and running.
3. Check **Application → Cache Storage** to inspect `civicpulse-precache-*`.
4. Switch **Network → Offline** (or check *Offline* in Service Workers), refresh the page, verify the TopBar shows `OFFLINE MODE • LOCAL DATA`, and confirm local reports remain viewable and editable.

### Optional SQLite backend

The frontend works without Python or any API key. To share incidents, status changes
and upvotes across browser sessions, start the optional API from the repository root
(Python 3.10+):

```bash
python -m venv .venv
# macOS/Linux:
source .venv/bin/activate
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
python -m pip install -r backend/requirements.txt
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Set `VITE_API_URL=http://localhost:8000` in a frontend `.env.local` file and restart
Vite. The API initializes SQLite with the same demo incidents as the frontend.
Data survives API restarts in `backend/civicpulse.sqlite3` (override with
`CIVICPULSE_DB`). To allow another frontend origin, set `CIVICPULSE_ORIGINS` to
a comma-separated list of allowed origins before launching the API.

| Endpoint | Purpose |
| --- | --- |
| GET /issues | List persisted incidents |
| POST /issues | Create incident (client supplies unique ID) |
| PATCH /issues/{id}/status | Update status |
| POST /issues/{id}/upvote | Upvote once per browser identifier |
| POST /issues/{id}/comments | Add a comment |
| PATCH /issues/{id}/evidence | Update evidence URL |

A network failure or four-second timeout switches the session to browser-only
storage, with an onscreen notice. HTTP errors are shown instead of silently
saving rejected writes. Reload to reconnect; offline edits are not automatically
uploaded or reconciled, and a timed-out write may already have reached the server.
The original local-only store remains separate from configured-backend offline
storage. Browser identifiers prevent accidental duplicate votes, not abuse:
this is an unauthenticated development/demo API, not a production civic service.

Run backend and frontend tests:

```bash
python -m pip install -r backend/requirements-dev.txt
python -m pytest backend/tests -q
npm test
npm run lint
npm run build
```
 main
 main

---

## 🤝 Good First Issues & Contributor Roadmap

New to **WOCS**, **SWoC '27**, React, TypeScript, or Leaflet? Use the table below to pick an issue tier and directory that matches your experience.

| Issue Tier | Recommended For | Key Directories | Typical Tasks |
| :--- | :--- | :--- | :--- |
| **`level 1`** | First-time contributors, docs, or HTML/CSS/basic TypeScript | `README.md`, `src/data/`, `src/components/` | Documentation updates, seed data additions (`seedIssues.ts`, `mumbaiWardsGeo.ts`), accessibility (`aria-*`) labels, empty/skeleton UI polish (`EmptyState.tsx`, `Skeleton.tsx`) |
| **`level 2`** | Comfortable with React hooks, Tailwind CSS, and TypeScript | `src/components/`, `src/utils/`, `src/utils/__tests__/` | Filtering and UI features (`TopBar.tsx`, `DetailPanel.tsx`, `ReportModal.tsx`, `AnalyticsView.tsx`), utility helpers (`wardMetrics.ts`, `export.ts`, `proximity.ts`), and Vitest unit tests |
| **`level 3`** | Experienced with Leaflet maps, state architecture, PWA, or FastAPI | `src/components/IssueMap.tsx`, `src/utils/`, `src/hooks/`, `backend/` | Spatial map layers, heatmap/routing logic (`geo.ts`, `heatmap.ts`, `mapTiles.ts`), offline/PWA caching (`registerServiceWorker.ts`), and SQLite API sync (`api.ts`, `backend/`) |

### How to Claim an Issue & Open a PR

1. **Pick an unassigned open issue** in [Issues](https://github.com/CoderSoham345/CivicPulse/issues) — check assignees, comments, and linked pull requests first so work isn't duplicated.
2. **Comment `/claim`** on the issue with a short plan and your program name (**WOCS** or **SWoC '27**), then wait for assignment or maintainer confirmation before starting.
3. **Create a focused branch** from `main`, run `npm run lint` and `npm run build` (plus `npm test` if you touched utilities or tests), and open a pull request using the repository template with `Closes #<issue-number>`.
4. **Check PR label requirements:** Every program PR requires the program label and matching difficulty label — **`wocs` + `level X`** (e.g., `wocs` + `level 1`, `level 2`, or `level 3`, along with `SWOC27` for SWoC '27). Mention your program in the PR summary so maintainers can verify and apply the labels.

For full local setup, commit prefixes, and PR checklist details, see [`CONTRIBUTING.md`](CONTRIBUTING.md).

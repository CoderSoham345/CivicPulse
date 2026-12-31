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
npm install

# 3. Start the development server
npm run dev
```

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

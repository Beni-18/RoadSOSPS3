# RoadSOS Web Portal 🌐

**React + Vite web dashboard for fleet management and incident monitoring**

Part of the [RoadSOS](../README.md) platform — an offline-first AI emergency dispatch system.

---

## What This Does

The RoadSOS Web Portal serves three audiences from a single React application:

| Audience | Routes | Features |
|---|---|---|
| **Public (Bystander)** | `/b/:code` | Scan QR → view victim blood group/allergies → trigger SOS |
| **Driver (Authenticated)** | `/dashboard`, `/profile`, `/history` | Personal incident history, medical profile, emergency contacts |
| **Fleet Manager (Authenticated)** | `/fleet/*` | Fleet dashboard, incident monitoring, driver management, analytics |

---

## Development Setup

### Prerequisites
- Node.js 20+
- Backend API running (see root `docker-compose.yml`)

### Install & Run

```bash
cd web
npm install
npm run dev
# → http://localhost:5173
```

### Available Scripts

| Script | Description |
|---|---|
| `npm run dev` | Start Vite dev server (port 5173) |
| `npm run build` | TypeScript check + Vite production build |
| `npm run preview` | Preview production build locally |
| `npm run lint` | ESLint check |
| `npm run test` | Run Vitest test suite |
| `npm run typecheck` | TypeScript type checking (no emit) |

---

## Environment Variables

Create a `.env` file in this directory (or rely on the root `.env` for Docker):

```env
# API base URL (defaults to /api for Docker reverse proxy)
VITE_API_BASE_URL=http://localhost:8000

# Enable mock data for endpoints not yet implemented in backend
VITE_USE_MOCK_DATA=true

# MapLibre tile URL (OSM default)
VITE_MAP_TILE_URL=https://tile.openstreetmap.org/{z}/{x}/{y}.png
```

---

## Production Build (Docker)

The web service is built and served via Docker. See the root `docker-compose.yml`:

```bash
# From project root
docker-compose up web
# → http://localhost:3000
```

The Dockerfile builds the Vite app and serves it via nginx on port 80 (mapped to 3000 by compose).

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | React 19 |
| Build Tool | Vite 8 |
| Language | TypeScript 6 |
| Styling | TailwindCSS 3.4 |
| Routing | react-router-dom 7 |
| State | Zustand 5 |
| Data Fetching | TanStack React Query 5 |
| Tables | TanStack React Table 8 |
| Charts | Recharts 3 |
| Maps | MapLibre GL 5 |
| Forms | React Hook Form 7 + Zod 4 |
| Icons | Lucide React |
| i18n | i18next + react-i18next |
| Toast | Sonner |
| Testing | Vitest + Testing Library |

---

## Project Structure

```
web/
├── src/
│   ├── components/     # Reusable UI components
│   ├── pages/          # Route page components
│   ├── hooks/          # Custom React hooks
│   ├── store/          # Zustand state stores
│   ├── api/            # API client + mock data
│   ├── utils/          # Helper functions
│   ├── i18n/           # Internationalization config
│   └── App.tsx         # Root component with router
├── public/             # Static assets
├── Dockerfile          # Multi-stage nginx build
├── vite.config.ts      # Vite configuration
├── tailwind.config.js  # TailwindCSS configuration
└── package.json
```

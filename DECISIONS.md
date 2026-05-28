# DECISIONS LOG
## RoadSOS | Architectural Decision Records

---

## DL-WEB-01: Replaced minimal Next.js PWA with full React dashboard
**Date:** 2026-05-28
**Status:** Implemented

### Context
The `/pwa` folder contained only a 3-screen Next.js 15 bystander portal (no auth, no driver dashboard, no fleet management). This was insufficient for the production platform.

### Decision
- Archived `/pwa` → `/pwa_archived_DO_NOT_USE` (git history preserved)
- Created `/web` as the canonical web frontend: Vite + React 18 + TypeScript + TailwindCSS
- Bystander portal logic preserved as public route `/b/:code` in the new app
- New app serves three audiences: PUBLIC (bystander), DRIVER (authenticated), FLEET_MANAGER (authenticated)

### Consequences
- Single web frontend: `/web` is the only active web app
- All CI/CD, docker-compose, and deployment references updated to `/web`
- Old Next.js PWA dependencies no longer needed

---

## DL-WEB-02: Mock data for new backend endpoints
**Date:** 2026-05-28
**Status:** Implemented

### Context
Five new endpoints required by the dashboard don't exist yet in the backend:
- `GET /analytics/personal`
- `GET/PUT /profile/settings`
- `GET /fleet/dashboard`
- `GET /fleet/incidents`
- `GET /fleet/analytics`

### Decision
Frontend uses `VITE_USE_MOCK_DATA=true` flag to serve realistic mock data for these endpoints. All mock data is clearly labeled and co-located with the API module. Backend team can implement the real endpoints without blocking frontend development.

### Consequences
- Dashboard is fully functional immediately
- Backend endpoints documented in `API_CONTRACTS.md` for implementation
- Mock flag must be set to `false` before production deployment

---

## DL-WEB-03: Fleet/RBAC model
**Date:** 2026-05-28
**Status:** Proposed (logged in OPEN_QUESTIONS.md)

### Context
The database schema and API contracts don't define a `FLEET_MANAGER` role or `fleet_id` relationship.

### Decision
Proposed model:
- JWT payload includes `role: "DRIVER" | "FLEET_MANAGER"` and optional `fleet_id: uuid`
- Fleet managers are associated with a fleet via a `fleets` table (to be added to schema)
- Fleet endpoints enforce role check + scope data to `fleet_id`
- Frontend reads `role` from JWT and applies route guards

### Consequences
- Backend must add `fleets` table and role-based auth checks
- Frontend fleet pages are built against mock data until backend implements the model

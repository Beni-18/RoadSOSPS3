import { Suspense, lazy } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { RoleGuard } from '@/components/layout/RoleGuard'
import { LoadingScreen } from '@/components/ui/LoadingScreen'
import { ErrorBoundary } from '@/components/ErrorBoundary'

// ─── Lazy-loaded pages ────────────────────────────────────
// Auth
const Login = lazy(() => import('./pages/auth/Login'))

// Driver pages
const Dashboard      = lazy(() => import('./pages/dashboard/Dashboard'))
const IncidentList   = lazy(() => import('./pages/incidents/IncidentList'))
const IncidentDetail = lazy(() => import('./pages/incidents/IncidentDetail'))
const Profile        = lazy(() => import('./pages/profile/Profile'))
const MedicalProfile = lazy(() => import('./pages/profile/MedicalProfile'))
const Contacts       = lazy(() => import('./pages/contacts/Contacts'))
const Vehicles       = lazy(() => import('./pages/vehicles/Vehicles'))
const Reports        = lazy(() => import('./pages/reports/Reports'))
const Analytics      = lazy(() => import('./pages/analytics/Analytics'))
const Settings       = lazy(() => import('./pages/settings/Settings'))

// Fleet pages
const FleetDashboard = lazy(() => import('./pages/fleet/FleetDashboard'))
const FleetIncidents = lazy(() => import('./pages/fleet/FleetIncidents'))
const FleetAnalytics = lazy(() => import('./pages/fleet/FleetAnalytics'))

// Public
const BystanderPortal = lazy(() => import('./pages/bystander/BystanderPortal'))

// Dev
const ComponentGallery = lazy(() => import('./pages/dev/ComponentGallery'))

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
      <Suspense fallback={<LoadingScreen />}>
        <Routes>
          {/* ── Public routes ───────────────────────────── */}
          <Route path="/b/:code" element={<BystanderPortal />} />
          <Route path="/login" element={<Login />} />

          {/* ── Dev routes (non-production) ─────────────── */}
          {import.meta.env.DEV && (
            <Route path="/dev/components" element={<ComponentGallery />} />
          )}

          {/* ── Protected: all roles ────────────────────── */}
          <Route element={<RoleGuard />}>
            <Route element={<AppShell />}>
              {/* Driver routes */}
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard"          element={<Dashboard />} />
              <Route path="/incidents"          element={<IncidentList />} />
              <Route path="/incidents/:id"      element={<IncidentDetail />} />
              <Route path="/profile"            element={<Profile />} />
              <Route path="/profile/medical"    element={<MedicalProfile />} />
              <Route path="/contacts"           element={<Contacts />} />
              <Route path="/vehicles"           element={<Vehicles />} />
              <Route path="/reports"            element={<Reports />} />
              <Route path="/analytics"          element={<Analytics />} />
              <Route path="/settings"           element={<Settings />} />

              {/* Fleet routes — FLEET_MANAGER only */}
              <Route element={<RoleGuard requiredRole="FLEET_MANAGER" />}>
                <Route path="/fleet/dashboard" element={<FleetDashboard />} />
                <Route path="/fleet/incidents" element={<FleetIncidents />} />
                <Route path="/fleet/analytics" element={<FleetAnalytics />} />
              </Route>
            </Route>
          </Route>

          {/* ── 404 fallback ────────────────────────────── */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Suspense>
      </BrowserRouter>
    </ErrorBoundary>
  )
}

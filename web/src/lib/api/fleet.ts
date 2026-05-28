import apiClient from './client'
import type { Incident, IncidentFilters, IncidentListResponse } from './incidents'
import type { PersonalAnalytics } from './analytics'

// ─── Fleet types ───────────────────────────────────────────
export interface RiskRankedDriver {
  user_id: string
  name: string
  incident_count: number
  safety_score: number
  last_incident_at?: string
}

export interface FleetDashboard {
  total_vehicles: number
  active_now: number
  incidents_this_month: number
  avg_response_seconds: number
  fleet_safety_score: number
  recent_incidents: Incident[]
  risk_ranked_drivers: RiskRankedDriver[]
}

export interface FleetIncidentFilters extends IncidentFilters {
  driver_id?: string
}

export interface FleetAnalytics extends PersonalAnalytics {
  incidents_per_driver: Array<{ driver: string; count: number }>
  crash_rate_by_region: Array<{ region: string; rate: number }>
}

// ─── Mock generators ────────────────────────────────────────
function mockFleetDashboard(): FleetDashboard {
  return {
    total_vehicles: 24,
    active_now: 11,
    incidents_this_month: 7,
    avg_response_seconds: 42,
    fleet_safety_score: 78,
    recent_incidents: [],
    risk_ranked_drivers: [
      { user_id: '1', name: 'Arjun Kumar',   incident_count: 4, safety_score: 62 },
      { user_id: '2', name: 'Priya Sharma',  incident_count: 3, safety_score: 71 },
      { user_id: '3', name: 'Ravi Murugan',  incident_count: 2, safety_score: 81 },
      { user_id: '4', name: 'Deepa Nair',    incident_count: 1, safety_score: 90 },
      { user_id: '5', name: 'Karthik Subramaniam', incident_count: 1, safety_score: 88 },
    ],
  }
}

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true'

export async function getFleetDashboard(): Promise<FleetDashboard> {
  if (USE_MOCK) {
    await new Promise((r) => setTimeout(r, 700))
    return mockFleetDashboard()
  }
  const res = await apiClient.get<FleetDashboard>('/fleet/dashboard')
  return res.data
}

export async function getFleetIncidents(filters: FleetIncidentFilters = {}): Promise<IncidentListResponse> {
  if (USE_MOCK) {
    await new Promise((r) => setTimeout(r, 500))
    return { incidents: [], total: 0, page: 1, per_page: 20 }
  }
  const params = Object.fromEntries(
    Object.entries(filters).filter(([, v]) => v !== undefined && v !== 'all')
  )
  const res = await apiClient.get<IncidentListResponse>('/fleet/incidents', { params })
  return res.data
}

export async function getFleetAnalytics(days?: number): Promise<FleetAnalytics> {
  if (USE_MOCK) {
    await new Promise((r) => setTimeout(r, 600))
    return {
      total_incidents: 47,
      incidents_this_month: 7,
      avg_dispatch_seconds: 42,
      safety_score: 78,
      incidents_over_time: [],
      severity_distribution: { critical: 5, high: 12, probable: 18, possible: 8, false_positive: 4 },
      dispatch_time_trend: [],
      incidents_by_hour: [],
      incidents_by_road_type: [],
      total_driving_hours: 1240,
      total_distance_km: 34500,
      false_positive_count: 4,
      incidents_per_driver: [
        { driver: 'Arjun Kumar', count: 4 },
        { driver: 'Priya Sharma', count: 3 },
        { driver: 'Ravi Murugan', count: 2 },
      ],
      crash_rate_by_region: [
        { region: 'NH544 Corridor', rate: 1.2 },
        { region: 'Chennai Metro', rate: 0.8 },
        { region: 'Coimbatore Urban', rate: 0.6 },
      ],
    }
  }
  const res = await apiClient.get<FleetAnalytics>('/fleet/analytics', {
    params: days ? { days } : undefined,
  })
  return res.data
}

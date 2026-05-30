import apiClient from './client'

export type SeverityTier = 'possible' | 'probable' | 'high' | 'critical'
export type IncidentStatus = 'active' | 'resolved' | 'false_positive'
export type TriggeredBy = 'auto_ml' | 'manual' | 'bystander'

export interface IncidentLocation {
  lat: number
  lng: number
  accuracy_m?: number
  plus_code?: string
  road_name?: string
}

export interface MapIncident {
  id: string
  lat: number
  lng: number
  severity_tier: SeverityTier
  status: IncidentStatus
  road_name?: string
}

export interface DispatchedService {
  type: 'hospital' | 'ambulance' | 'police' | 'towing'
  name: string
  phone: string
  distance_km?: number
  eta_minutes?: number
  status: 'notified' | 'dialing' | 'arrived' | 'failed'
}

export interface ContactNotified {
  name: string
  phone_masked: string
  relationship?: string
  channel: 'sms' | 'whatsapp' | 'fcm'
  delivered: boolean
}

export interface IncidentEvent {
  id: string
  event_type: string
  channel?: string
  recipient?: string
  status: 'sent' | 'delivered' | 'failed'
  metadata?: Record<string, unknown>
  created_at: string
}

export interface Incident {
  id: string
  triggered_by: TriggeredBy
  severity_score: number
  severity_tier: SeverityTier
  impact_direction?: string
  status: IncidentStatus
  location: IncidentLocation
  dispatched_to: DispatchedService[]
  contacts_notified: ContactNotified[]
  report_url?: string
  report_ready: boolean
  created_at: string
  resolved_at?: string
  events?: IncidentEvent[]
}

export interface IncidentListResponse {
  incidents: Incident[]
  total: number
  page: number
  per_page: number
}

export interface IncidentFilters {
  severity?: SeverityTier | 'all'
  status?: IncidentStatus | 'all'
  from?: string
  to?: string
  search?: string
  page?: number
  per_page?: number
}

export interface ReportResponse {
  report_url?: string
  status?: 'generating'
  eta_seconds?: number
}

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true'

const MOCK_INCIDENTS: Incident[] = [
  {
    id: 'INC-A1B2C3D4',
    triggered_by: 'auto_ml',
    severity_score: 92,
    severity_tier: 'critical',
    status: 'active',
    location: { lat: 13.0827, lng: 80.2707, road_name: 'NH45 Highway, Chennai' },
    dispatched_to: [
      { type: 'ambulance', name: 'Apollo Emergency', phone: '1066', status: 'arrived', distance_km: 2.1, eta_minutes: 0 },
      { type: 'police', name: 'Guindy Station', phone: '100', status: 'dialing' }
    ],
    contacts_notified: [
      { name: 'Priya', phone_masked: '+91***8901', channel: 'whatsapp', delivered: true, relationship: 'Spouse' }
    ],
    report_ready: false,
    created_at: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
    events: [
      { id: '1', event_type: 'CRASH_DETECTED', status: 'delivered', created_at: new Date(Date.now() - 1000 * 60 * 5).toISOString() },
      { id: '2', event_type: 'SOS_TRIGGERED', status: 'delivered', created_at: new Date(Date.now() - 1000 * 60 * 4).toISOString() },
      { id: '3', event_type: 'DISPATCH_ARRIVED', status: 'delivered', created_at: new Date(Date.now() - 1000 * 30).toISOString() }
    ]
  },
  {
    id: 'INC-X9Y8Z7W6',
    triggered_by: 'manual',
    severity_score: 45,
    severity_tier: 'possible',
    status: 'resolved',
    location: { lat: 12.9716, lng: 77.5946, road_name: 'MG Road, Bangalore' },
    dispatched_to: [],
    contacts_notified: [],
    report_url: 'https://example.com/report.pdf',
    report_ready: true,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(),
    resolved_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2 + 1000 * 60 * 30).toISOString()
  }
]

export async function getIncidents(filters: IncidentFilters = {}): Promise<IncidentListResponse> {
  if (USE_MOCK) {
    await new Promise(r => setTimeout(r, 600))
    let filtered = [...MOCK_INCIDENTS]
    if (filters.status && filters.status !== 'all') filtered = filtered.filter(i => i.status === filters.status)
    if (filters.severity && filters.severity !== 'all') filtered = filtered.filter(i => i.severity_tier === filters.severity)
    return {
      incidents: filtered,
      total: filtered.length,
      page: 1,
      per_page: 20
    }
  }
  const params = Object.fromEntries(
    Object.entries(filters).filter(([, v]) => v !== undefined && v !== 'all')
  )
  const res = await apiClient.get<IncidentListResponse>('/incidents', { params })
  return res.data
}

export async function getIncident(id: string): Promise<Incident> {
  if (USE_MOCK) {
    await new Promise(r => setTimeout(r, 400))
    const inc = MOCK_INCIDENTS.find(i => i.id === id)
    if (!inc) throw new Error('Not found')
    return inc
  }
  const res = await apiClient.get<Incident>(`/incidents/${id}`)
  return res.data
}

export async function getIncidentReport(id: string): Promise<ReportResponse> {
  if (USE_MOCK) {
    await new Promise(r => setTimeout(r, 800))
    const inc = MOCK_INCIDENTS.find(i => i.id === id)
    if (inc?.report_ready) return { report_url: inc.report_url }
    return { status: 'generating', eta_seconds: 45 }
  }
  const res = await apiClient.get<ReportResponse>(`/incidents/${id}/report`)
  return res.data
}

export async function getActiveMapIncidents(): Promise<MapIncident[]> {
  if (USE_MOCK) {
    await new Promise(r => setTimeout(r, 300))
    return MOCK_INCIDENTS.filter(i => i.status === 'active').map(i => ({
      id: i.id,
      lat: i.location.lat,
      lng: i.location.lng,
      severity_tier: i.severity_tier,
      status: i.status,
      road_name: i.location.road_name,
    }))
  }
  const res = await apiClient.get<MapIncident[]>('/incidents/active/map')
  return res.data
}

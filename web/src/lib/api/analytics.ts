import apiClient from './client'

// ─── Types ────────────────────────────────────────────────
export interface TimeDataPoint {
  date: string   // ISO date string
  count: number
}

export interface SeverityDistribution {
  critical: number
  high: number
  probable: number
  possible: number
  false_positive: number
}

export interface DispatchTimeTrend {
  date: string
  avg_seconds: number
}

export interface HourlyData {
  hour: number    // 0-23
  count: number
}

export interface RoadTypeData {
  road_type: string
  count: number
}

export interface PersonalAnalytics {
  total_incidents: number
  incidents_this_month: number
  avg_dispatch_seconds: number
  safety_score: number
  incidents_over_time: TimeDataPoint[]
  severity_distribution: SeverityDistribution
  dispatch_time_trend: DispatchTimeTrend[]
  incidents_by_hour: HourlyData[]
  incidents_by_road_type: RoadTypeData[]
  total_driving_hours: number
  total_distance_km: number
  false_positive_count: number
}

// ─── Mock data (used when VITE_USE_MOCK_DATA=true) ────────
function generateMockAnalytics(): PersonalAnalytics {
  const now = new Date()
  const incidents_over_time: TimeDataPoint[] = []
  for (let i = 89; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    incidents_over_time.push({
      date: d.toISOString().split('T')[0],
      count: Math.floor(Math.random() * 3),
    })
  }

  const dispatch_time_trend: DispatchTimeTrend[] = []
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now)
    d.setMonth(d.getMonth() - i)
    dispatch_time_trend.push({
      date: d.toISOString().split('T')[0],
      avg_seconds: 25 + Math.floor(Math.random() * 30),
    })
  }

  const incidents_by_hour: HourlyData[] = Array.from({ length: 24 }, (_, h) => ({
    hour: h,
    count: h >= 6 && h <= 22 ? Math.floor(Math.random() * 4) : Math.floor(Math.random() * 2),
  }))

  return {
    total_incidents: 12,
    incidents_this_month: 2,
    avg_dispatch_seconds: 38,
    safety_score: 87,
    incidents_over_time,
    severity_distribution: {
      critical: 2,
      high: 3,
      probable: 4,
      possible: 2,
      false_positive: 1,
    },
    dispatch_time_trend,
    incidents_by_hour,
    incidents_by_road_type: [
      { road_type: 'Highway', count: 6 },
      { road_type: 'Urban', count: 4 },
      { road_type: 'Rural', count: 2 },
    ],
    total_driving_hours: 142,
    total_distance_km: 3820,
    false_positive_count: 1,
  }
}

const USE_MOCK = import.meta.env.VITE_USE_MOCK_DATA === 'true'

export async function getPersonalAnalytics(days?: number): Promise<PersonalAnalytics> {
  if (USE_MOCK) {
    await new Promise((r) => setTimeout(r, 600)) // simulate latency
    return generateMockAnalytics()
  }
  const res = await apiClient.get<PersonalAnalytics>('/analytics/personal', {
    params: days ? { days } : undefined,
  })
  return res.data
}

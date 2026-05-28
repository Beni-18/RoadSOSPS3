import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { BarChart2 } from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell
} from 'recharts'
import { getFleetAnalytics } from '@/lib/api/fleet'
import { queryKeys } from '@/lib/queryKeys'
import { StatCard } from '@/components/ui/StatCard'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { formatDuration, formatDistance } from '@/lib/utils/format'

export default function FleetAnalytics() {
  const { t } = useTranslation()
  const { data, isLoading } = useQuery({
    queryKey: queryKeys.fleet.analytics(90),
    queryFn: () => getFleetAnalytics(90),
    staleTime: 1000 * 60 * 5,
  })

  const tooltipStyle = {
    contentStyle: {
      backgroundColor: '#1c1c1c',
      border: '1px solid #2a2a2a',
      borderRadius: '8px',
      fontSize: '12px',
    },
  }

  const regionColors = ['#dc2626', '#ea580c', '#d97706', '#65a30d', '#16a34a']

  return (
    <div className="page-container space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-surface-900 dark:text-surface-100">
            {t('fleet.analytics')}
          </h2>
          <p className="text-sm text-surface-400 mt-0.5">Fleet-wide safety analytics — last 90 days</p>
        </div>
        <span className="px-2.5 py-1 bg-severity-probable/10 text-severity-probable text-xs font-medium rounded-full border border-severity-probable/30">
          Mock Data
        </span>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Incidents" value={data?.total_incidents ?? '—'} loading={isLoading} icon={<span>🚨</span>} />
        <StatCard label="Fleet Driving Hours" value={data?.total_driving_hours ?? '—'} loading={isLoading} icon={<span>🕐</span>} subValue="hours" />
        <StatCard label="Total Distance" value={data ? formatDistance(data.total_distance_km) : '—'} loading={isLoading} icon={<span>🛣️</span>} />
        <StatCard label="Avg Dispatch" value={data ? formatDuration(data.avg_dispatch_seconds) : '—'} loading={isLoading} icon={<span>⚡</span>} />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Incidents per driver */}
        <Card padding="none">
          <div className="p-5 pb-0">
            <CardHeader><CardTitle>Incidents Per Driver</CardTitle></CardHeader>
          </div>
          <div className="h-56 px-4 pb-4">
            {(data?.incidents_per_driver?.length ?? 0) === 0 ? (
              <EmptyState icon={<BarChart2 size={24} />} title="No data" className="h-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data?.incidents_per_driver ?? []}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 80, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis type="number" tick={{ fontSize: 10, fill: '#737373' }} tickLine={false} axisLine={false} />
                  <YAxis
                    dataKey="driver"
                    type="category"
                    tick={{ fontSize: 10, fill: '#a3a3a3' }}
                    tickLine={false}
                    axisLine={false}
                    width={75}
                  />
                  <Tooltip {...tooltipStyle} />
                  <Bar dataKey="count" radius={[0, 3, 3, 0]}>
                    {(data?.incidents_per_driver ?? []).map((_, i) => (
                      <Cell key={i} fill={regionColors[i % regionColors.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        {/* Crash rate by region */}
        <Card padding="none">
          <div className="p-5 pb-0">
            <CardHeader><CardTitle>Crash Rate by Region</CardTitle></CardHeader>
          </div>
          <div className="h-56 px-4 pb-4">
            {(data?.crash_rate_by_region?.length ?? 0) === 0 ? (
              <EmptyState icon={<BarChart2 size={24} />} title="No data" className="h-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data?.crash_rate_by_region ?? []}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 100, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis type="number" tick={{ fontSize: 10, fill: '#737373' }} tickLine={false} axisLine={false} />
                  <YAxis
                    dataKey="region"
                    type="category"
                    tick={{ fontSize: 10, fill: '#a3a3a3' }}
                    tickLine={false}
                    axisLine={false}
                    width={95}
                  />
                  <Tooltip {...tooltipStyle} formatter={(v) => [`${v} crashes/100km`, 'Rate']} />
                  <Bar dataKey="rate" fill="#dc2626" radius={[0, 3, 3, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}

import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { BarChart2 } from 'lucide-react'
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts'
import { format, parseISO } from 'date-fns'
import { getPersonalAnalytics } from '@/lib/api/analytics'
import { queryKeys } from '@/lib/queryKeys'
import { StatCard } from '@/components/ui/StatCard'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { formatDistance, formatDuration } from '@/lib/utils/format'
import { SEVERITY_CONFIG } from '@/lib/utils/severity'

const CHART_COLORS = {
  critical:       SEVERITY_CONFIG.critical.hex,
  high:           SEVERITY_CONFIG.high.hex,
  probable:       SEVERITY_CONFIG.probable.hex,
  possible:       SEVERITY_CONFIG.possible.hex,
  false_positive: SEVERITY_CONFIG.false_positive.hex,
}

export default function Analytics() {
  const { t } = useTranslation()
  const { data, isLoading } = useQuery({
    queryKey: queryKeys.analytics.personal(90),
    queryFn: () => getPersonalAnalytics(90),
    staleTime: 1000 * 60 * 5,
  })

  if (isLoading) {
    return (
      <div className="page-container grid grid-cols-2 gap-4">
        {[1, 2, 3, 4, 5, 6].map((i) => <SkeletonCard key={i} />)}
      </div>
    )
  }

  const severityPieData = data
    ? [
        { name: 'Critical', value: data.severity_distribution.critical, color: CHART_COLORS.critical },
        { name: 'High',     value: data.severity_distribution.high,     color: CHART_COLORS.high },
        { name: 'Probable', value: data.severity_distribution.probable, color: CHART_COLORS.probable },
        { name: 'Possible', value: data.severity_distribution.possible, color: CHART_COLORS.possible },
        { name: 'False +',  value: data.severity_distribution.false_positive, color: CHART_COLORS.false_positive },
      ].filter((d) => d.value > 0)
    : []

  const tooltipStyle = {
    contentStyle: {
      backgroundColor: '#1c1c1c',
      border: '1px solid #2a2a2a',
      borderRadius: '8px',
      fontSize: '12px',
    },
  }

  return (
    <div className="page-container space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label={t('analytics.total_hours')}
          value={data?.total_driving_hours ?? '—'}
          icon={<span>🕐</span>}
          subValue="hours"
        />
        <StatCard
          label={t('analytics.total_distance')}
          value={data ? formatDistance(data.total_distance_km) : '—'}
          icon={<span>🛣️</span>}
        />
        <StatCard
          label="Avg Dispatch"
          value={data ? formatDuration(data.avg_dispatch_seconds) : '—'}
          icon={<span>⚡</span>}
        />
        <StatCard
          label={t('analytics.false_positives')}
          value={data?.false_positive_count ?? '—'}
          icon={<span>🔕</span>}
        />
      </div>

      {/* Incidents over time */}
      <Card padding="none">
        <div className="p-5 pb-0">
          <CardHeader>
            <CardTitle>{t('analytics.incidents_over_time')}</CardTitle>
            <span className="text-xs text-surface-400">Last 90 days</span>
          </CardHeader>
        </div>
        <div className="h-56 px-4 pb-4">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={(data?.incidents_over_time ?? []).map((d) => ({
                date: format(parseISO(d.date), 'MMM d'),
                count: d.count,
              }))}
              margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
            >
              <defs>
                <linearGradient id="aGrad90" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#dc2626" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#dc2626" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 10, fill: '#737373' }}
                tickLine={false}
                axisLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                tick={{ fontSize: 10, fill: '#737373' }}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
              />
              <Tooltip {...tooltipStyle} />
              <Area type="monotone" dataKey="count" stroke="#dc2626" strokeWidth={2} fill="url(#aGrad90)" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Severity distribution */}
        <Card padding="none">
          <div className="p-5 pb-0">
            <CardHeader><CardTitle>{t('analytics.severity_distribution')}</CardTitle></CardHeader>
          </div>
          <div className="h-56 flex items-center justify-center">
            {severityPieData.length === 0 ? (
              <EmptyState icon={<BarChart2 size={24} />} title={t('analytics.no_data')} />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={severityPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {severityPieData.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip {...tooltipStyle} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        {/* Incidents by hour */}
        <Card padding="none">
          <div className="p-5 pb-0">
            <CardHeader><CardTitle>{t('analytics.incidents_by_hour')}</CardTitle></CardHeader>
          </div>
          <div className="h-56 px-4 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data?.incidents_by_hour ?? []}
                margin={{ top: 4, right: 4, left: -20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                <XAxis
                  dataKey="hour"
                  tick={{ fontSize: 9, fill: '#737373' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(h) => `${h}h`}
                />
                <YAxis
                  tick={{ fontSize: 9, fill: '#737373' }}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                />
                <Tooltip {...tooltipStyle} />
                <Bar dataKey="count" fill="#dc2626" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Road type */}
      <Card padding="none">
        <div className="p-5 pb-0">
          <CardHeader><CardTitle>{t('analytics.incidents_by_road')}</CardTitle></CardHeader>
        </div>
        <div className="h-48 px-4 pb-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data?.incidents_by_road_type ?? []}
              layout="vertical"
              margin={{ top: 4, right: 20, left: 40, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis type="number" tick={{ fontSize: 10, fill: '#737373' }} tickLine={false} axisLine={false} />
              <YAxis
                dataKey="road_type"
                type="category"
                tick={{ fontSize: 11, fill: '#a3a3a3' }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip {...tooltipStyle} />
              <Bar dataKey="count" fill="#dc2626" radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  )
}

import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useNavigate, Link } from 'react-router-dom'
import {
  AlertTriangle, Clock, Shield, TrendingUp, ChevronRight,
  Activity, Zap, AlertCircle
} from 'lucide-react'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer
} from 'recharts'
import { format, parseISO } from 'date-fns'
import { useAuthStore } from '@/stores/authStore'
import { getPersonalAnalytics } from '@/lib/api/analytics'
import { getIncidents } from '@/lib/api/incidents'
import { queryKeys } from '@/lib/queryKeys'
import { StatCard } from '@/components/ui/StatCard'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { formatDateTime, formatDuration } from '@/lib/utils/format'
import { getSeverityConfig, getStatusConfig, safetyScoreColor } from '@/lib/utils/severity'
import type { Incident } from '@/lib/api/incidents'

export default function Dashboard() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user } = useAuthStore()

  const analyticsQ = useQuery({
    queryKey: queryKeys.analytics.personal(30),
    queryFn: () => getPersonalAnalytics(30),
    staleTime: 1000 * 60 * 5,
  })

  const incidentsQ = useQuery({
    queryKey: queryKeys.incidents.list({ per_page: 5 }),
    queryFn: () => getIncidents({ per_page: 5 }),
    staleTime: 1000 * 60 * 1,
  })

  const analytics = analyticsQ.data
  const recentIncidents = incidentsQ.data?.incidents ?? []

  const dispatchColor =
    analytics?.avg_dispatch_seconds !== undefined
      ? analytics.avg_dispatch_seconds <= 30
        ? 'text-severity-resolved'
        : analytics.avg_dispatch_seconds <= 60
        ? 'text-severity-probable'
        : 'text-severity-critical'
      : ''

  const scoreColor = safetyScoreColor(analytics?.safety_score ?? 100)

  return (
    <div className="page-container space-y-6 animate-fade-in">
      {/* Greeting */}
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-2xl font-display font-bold text-surface-900 dark:text-surface-50">
            {t('dashboard.welcome', { name: user?.name?.split(' ')[0] ?? 'Driver' })}
          </h2>
          <div className="flex items-center gap-2 mt-1">
            <span className="w-2 h-2 rounded-full bg-severity-resolved animate-pulse flex-shrink-0" />
            <p className="text-sm text-surface-400">{t('dashboard.monitoring_active')}</p>
          </div>
        </div>
        <Button
          variant="secondary"
          size="sm"
          icon={<Activity size={14} />}
          onClick={() => navigate('/analytics')}
        >
          Analytics
        </Button>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label={t('dashboard.total_incidents')}
          value={analytics?.total_incidents ?? '—'}
          icon={<AlertTriangle size={20} />}
          iconColor="text-severity-critical"
          loading={analyticsQ.isLoading}
          trend={analytics ? (analytics.incidents_this_month > 0 ? 8 : -12) : undefined}
        />
        <StatCard
          label={t('dashboard.this_month')}
          value={analytics?.incidents_this_month ?? '—'}
          icon={<AlertCircle size={20} />}
          iconColor="text-severity-high"
          loading={analyticsQ.isLoading}
        />
        <StatCard
          label={t('dashboard.avg_dispatch')}
          value={analytics ? formatDuration(analytics.avg_dispatch_seconds) : '—'}
          icon={<Clock size={20} />}
          iconColor={dispatchColor || 'text-accent-500'}
          loading={analyticsQ.isLoading}
        />
        <StatCard
          label={t('dashboard.safety_score')}
          value={analytics ? `${analytics.safety_score}` : '—'}
          subValue="out of 100"
          icon={<Shield size={20} />}
          iconColor="text-severity-resolved"
          loading={analyticsQ.isLoading}
          trend={analytics ? 4 : undefined}
        />
      </div>

      {/* Main content: chart + incidents */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Incidents chart */}
        <Card className="lg:col-span-2" padding="none">
          <div className="p-5 pb-0">
            <CardHeader className="mb-0">
              <CardTitle>{t('dashboard.incidents_over_time')}</CardTitle>
              <span className="text-xs text-surface-400">Last 30 days</span>
            </CardHeader>
          </div>

          {analyticsQ.isLoading ? (
            <div className="h-52 flex items-center justify-center">
              <div className="text-surface-500 text-sm">Loading chart...</div>
            </div>
          ) : analytics?.incidents_over_time.length === 0 ? (
            <EmptyState
              icon={<TrendingUp size={32} />}
              title="No incidents yet"
              description="Your incident chart will appear here."
              className="h-52"
            />
          ) : (
            <div className="h-52 px-2 pb-4">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={(analytics?.incidents_over_time ?? []).map((d) => ({
                    date: format(parseISO(d.date), 'MMM d'),
                    count: d.count,
                  }))}
                  margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="incidentGradient" x1="0" y1="0" x2="0" y2="1">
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
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1c1c1c',
                      border: '1px solid #2a2a2a',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#e5e5e5',
                    }}
                    cursor={{ stroke: '#dc2626', strokeWidth: 1, strokeDasharray: '4 4' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    stroke="#dc2626"
                    strokeWidth={2}
                    fill="url(#incidentGradient)"
                    dot={false}
                    activeDot={{ r: 4, fill: '#dc2626' }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        {/* Safety Score Ring */}
        <Card className="flex flex-col items-center justify-center text-center gap-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-surface-500">{t('dashboard.safety_score')}</p>
          {analyticsQ.isLoading ? (
            <div className="w-28 h-28 rounded-full bg-surface-700 animate-pulse" />
          ) : (
            <div
              className="relative w-32 h-32"
              role="meter"
              aria-valuenow={analytics?.safety_score ?? 0}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Safety score"
            >
              <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                <circle cx="60" cy="60" r="50" fill="none" stroke="#2a2a2a" strokeWidth="10" />
                <circle
                  cx="60" cy="60" r="50"
                  fill="none"
                  stroke={scoreColor}
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={`${(analytics?.safety_score ?? 0) * 3.14} 314`}
                  className="transition-all duration-1000"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-black" style={{ color: scoreColor }}>
                  {analytics?.safety_score ?? '—'}
                </span>
                <span className="text-xs text-surface-500">/ 100</span>
              </div>
            </div>
          )}
          <p className="text-xs text-surface-400">
            {analytics
              ? analytics.safety_score >= 85
                ? '✅ Excellent driver'
                : analytics.safety_score >= 70
                ? '⚡ Good, room to improve'
                : '⚠️ Needs attention'
              : ''}
          </p>
        </Card>
      </div>

      {/* Recent Incidents */}
      <Card padding="none">
        <div className="p-5">
          <CardHeader>
            <CardTitle>{t('dashboard.recent_incidents')}</CardTitle>
            <Link
              to="/incidents"
              className="text-xs text-primary-500 hover:text-primary-400 flex items-center gap-1"
            >
              {t('common.view_all')} <ChevronRight size={14} />
            </Link>
          </CardHeader>
        </div>

        {incidentsQ.isLoading ? (
          <div className="px-5 pb-5 space-y-3">
            {[1, 2, 3].map((i) => <SkeletonCard key={i} lines={2} />)}
          </div>
        ) : recentIncidents.length === 0 ? (
          <EmptyState
            icon={<AlertTriangle size={28} />}
            title={t('dashboard.no_incidents')}
            description={t('dashboard.no_incidents_desc')}
            className="pb-10"
          />
        ) : (
          <div className="divide-y divide-[var(--border-color)]">
            {recentIncidents.map((incident) => (
              <IncidentRow key={incident.id} incident={incident} />
            ))}
          </div>
        )}
      </Card>

      {/* Profile completion CTA */}
      <div className="bg-gradient-to-r from-primary-950/60 to-surface-900 border border-primary-900/50 rounded-xl p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary-600/20 flex items-center justify-center">
            <Zap size={20} className="text-primary-400" />
          </div>
          <div>
            <p className="text-sm font-semibold text-surface-100">{t('dashboard.complete_profile')}</p>
            <p className="text-xs text-surface-400">{t('dashboard.complete_profile_desc')}</p>
          </div>
        </div>
        <Link to="/profile/medical" className="text-xs text-primary-400 hover:text-primary-300 whitespace-nowrap">
          {t('dashboard.complete_now')}
        </Link>
      </div>
    </div>
  )
}

function IncidentRow({ incident }: { incident: Incident }) {
  const navigate = useNavigate()
  const cfg = getSeverityConfig(incident.severity_tier)
  const statusCfg = getStatusConfig(incident.status)

  return (
    <div
      className="flex items-center gap-3 px-5 py-3 hover:bg-surface-50 dark:hover:bg-surface-800/50 cursor-pointer transition-colors"
      onClick={() => navigate(`/incidents/${incident.id}`)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && navigate(`/incidents/${incident.id}`)}
    >
      {/* Severity dot */}
      <div
        className="w-2.5 h-2.5 rounded-full flex-shrink-0"
        style={{ backgroundColor: cfg.hex }}
      />

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className="text-sm font-medium text-surface-900 dark:text-surface-100 truncate">
            {incident.location.road_name ?? `${incident.location.lat.toFixed(3)}, ${incident.location.lng.toFixed(3)}`}
          </span>
          <Badge variant="severity" severity={incident.severity_tier} size="sm">
            {cfg.label}
          </Badge>
        </div>
        <span className="text-xs text-surface-400">{formatDateTime(incident.created_at)}</span>
      </div>

      {/* Status */}
      <span className={`text-xs font-medium ${statusCfg.textColor} flex-shrink-0`}>
        {statusCfg.label}
      </span>

      <ChevronRight size={14} className="text-surface-400 flex-shrink-0" />
    </div>
  )
}

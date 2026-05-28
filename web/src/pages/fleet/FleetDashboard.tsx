import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Truck, Activity, Users, Clock, Shield, ChevronRight, AlertTriangle } from 'lucide-react'
import { getFleetDashboard } from '@/lib/api/fleet'
import { queryKeys } from '@/lib/queryKeys'
import { StatCard } from '@/components/ui/StatCard'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { safetyScoreColor } from '@/lib/utils/severity'

export default function FleetDashboard() {
  const { t } = useTranslation()
  const { data, isLoading } = useQuery({
    queryKey: queryKeys.fleet.dashboard(),
    queryFn: getFleetDashboard,
    staleTime: 1000 * 60 * 2,
  })

  const scoreColor = safetyScoreColor(data?.fleet_safety_score ?? 100)

  return (
    <div className="page-container space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-2xl font-display font-bold text-surface-900 dark:text-surface-50">
            {t('fleet.dashboard')}
          </h2>
          <p className="text-sm text-surface-400 mt-1">Fleet-wide incident monitoring and risk analytics</p>
        </div>
        {/* Mock badge */}
        <span className="px-2.5 py-1 bg-severity-probable/10 text-severity-probable text-xs font-medium rounded-full border border-severity-probable/30">
          Mock Data
        </span>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          label={t('fleet.total_vehicles')}
          value={data?.total_vehicles ?? '—'}
          icon={<Truck size={20} />}
          iconColor="text-accent-500"
          loading={isLoading}
        />
        <StatCard
          label={t('fleet.active_now')}
          value={data?.active_now ?? '—'}
          icon={<Activity size={20} />}
          iconColor="text-severity-resolved"
          loading={isLoading}
        />
        <StatCard
          label={t('fleet.incidents_month')}
          value={data?.incidents_this_month ?? '—'}
          icon={<AlertTriangle size={20} />}
          iconColor="text-severity-critical"
          loading={isLoading}
        />
        <StatCard
          label={t('fleet.avg_response')}
          value={data ? `${data.avg_response_seconds}s` : '—'}
          icon={<Clock size={20} />}
          iconColor="text-severity-probable"
          loading={isLoading}
        />
        <StatCard
          label={t('fleet.safety_score')}
          value={data?.fleet_safety_score ?? '—'}
          subValue="out of 100"
          icon={<Shield size={20} />}
          iconColor="text-severity-resolved"
          loading={isLoading}
        />
      </div>

      {/* Main content */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Risk-ranked drivers */}
        <Card padding="none">
          <div className="p-5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users size={16} className="text-severity-high" />
                {t('fleet.risk_drivers')}
              </CardTitle>
              <Link to="/fleet/incidents" className="text-xs text-primary-500 hover:text-primary-400 flex items-center gap-1">
                View all <ChevronRight size={12} />
              </Link>
            </CardHeader>
          </div>

          {isLoading ? (
            <div className="px-5 pb-5 space-y-3">
              {[1, 2, 3].map((i) => <SkeletonCard key={i} lines={1} />)}
            </div>
          ) : (data?.risk_ranked_drivers?.length ?? 0) === 0 ? (
            <EmptyState icon={<Users size={24} />} title="No driver data" className="pb-10" />
          ) : (
            <div className="divide-y divide-[var(--border-color)]">
              {data!.risk_ranked_drivers.map((driver, i) => (
                <div key={driver.user_id} className="flex items-center gap-3 px-5 py-3.5">
                  {/* Rank */}
                  <span className="w-6 h-6 rounded-full bg-surface-100 dark:bg-surface-800 flex items-center justify-center text-xs font-bold text-surface-500 flex-shrink-0">
                    {i + 1}
                  </span>
                  {/* Avatar */}
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-accent-600 to-accent-800 flex items-center justify-center flex-shrink-0">
                    <span className="text-white text-xs font-bold">
                      {driver.name.charAt(0)}
                    </span>
                  </div>
                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-surface-900 dark:text-surface-100 truncate">
                      {driver.name}
                    </p>
                    <p className="text-xs text-surface-400">
                      {driver.incident_count} incident{driver.incident_count !== 1 ? 's' : ''}
                    </p>
                  </div>
                  {/* Score */}
                  <div className="text-right flex-shrink-0">
                    <p
                      className="text-sm font-bold tabular-nums"
                      style={{ color: safetyScoreColor(driver.safety_score) }}
                    >
                      {driver.safety_score}
                    </p>
                    <p className="text-xs text-surface-500">score</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Fleet safety ring */}
        <Card className="flex flex-col items-center justify-center text-center gap-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-surface-500">
            {t('fleet.safety_score')}
          </p>
          {isLoading ? (
            <div className="w-32 h-32 rounded-full bg-surface-700 animate-pulse" />
          ) : (
            <div
              className="relative w-36 h-36"
              role="meter"
              aria-valuenow={data?.fleet_safety_score ?? 0}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                <circle cx="60" cy="60" r="50" fill="none" stroke="#2a2a2a" strokeWidth="10" />
                <circle
                  cx="60" cy="60" r="50"
                  fill="none"
                  stroke={scoreColor}
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={`${(data?.fleet_safety_score ?? 0) * 3.14} 314`}
                  className="transition-all duration-1000"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-black" style={{ color: scoreColor }}>
                  {data?.fleet_safety_score ?? '—'}
                </span>
                <span className="text-xs text-surface-500">/ 100</span>
              </div>
            </div>
          )}
          <div className="flex gap-4 text-xs text-surface-400">
            <Link to="/fleet/incidents" className="text-primary-500 hover:text-primary-400">
              View Fleet Incidents →
            </Link>
          </div>
        </Card>
      </div>
    </div>
  )
}

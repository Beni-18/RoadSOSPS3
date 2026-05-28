import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, Search } from 'lucide-react'
import { getFleetIncidents } from '@/lib/api/fleet'
import { queryKeys } from '@/lib/queryKeys'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { SkeletonTable } from '@/components/ui/Skeleton'
import { formatDateTime, formatIncidentId } from '@/lib/utils/format'
import { getSeverityConfig } from '@/lib/utils/severity'

export default function FleetIncidents() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: queryKeys.fleet.incidents({}),
    queryFn: () => getFleetIncidents({ per_page: 20 }),
  })

  const incidents = data?.incidents ?? []

  return (
    <div className="page-container space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-surface-900 dark:text-surface-100">Fleet Incidents</h2>
          <p className="text-sm text-surface-400 mt-0.5">{data?.total ?? '...'} total across all drivers</p>
        </div>
        <span className="px-2.5 py-1 bg-severity-probable/10 text-severity-probable text-xs font-medium rounded-full border border-severity-probable/30">
          Mock Data
        </span>
      </div>

      <Input
        placeholder="Search by driver, location, ID..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        leftIcon={<Search size={16} />}
      />

      <Card padding="none">
        {isLoading ? (
          <div className="p-4"><SkeletonTable rows={8} cols={5} /></div>
        ) : incidents.length === 0 ? (
          <EmptyState
            icon={<AlertTriangle size={32} />}
            title="No fleet incidents found"
            description="Incidents from all drivers in your fleet will appear here."
            className="py-20"
          />
        ) : (
          <div className="divide-y divide-[var(--border-color)]">
            <div className="hidden sm:grid grid-cols-12 gap-2 px-5 py-3 text-xs font-semibold uppercase tracking-wider text-surface-500 border-b border-[var(--border-color)]">
              <span className="col-span-3">Incident</span>
              <span className="col-span-3">Driver</span>
              <span className="col-span-2">Date</span>
              <span className="col-span-2">Severity</span>
              <span className="col-span-2">Status</span>
            </div>
            {incidents.map((inc) => {
              const cfg = getSeverityConfig(inc.severity_tier)
              return (
                <div
                  key={inc.id}
                  className="grid sm:grid-cols-12 gap-2 items-center px-5 py-4 hover:bg-surface-50 dark:hover:bg-surface-800/50 cursor-pointer transition-colors"
                  onClick={() => navigate(`/incidents/${inc.id}`)}
                  role="button"
                  tabIndex={0}
                >
                  <div className="sm:col-span-3">
                    <p className="text-xs font-mono text-surface-400">{formatIncidentId(inc.id)}</p>
                    <p className="text-sm text-surface-900 dark:text-surface-100 truncate mt-0.5">
                      {inc.location.road_name ?? 'Unknown Location'}
                    </p>
                  </div>
                  <span className="sm:col-span-3 text-sm text-surface-500">—</span>
                  <span className="sm:col-span-2 text-sm text-surface-500">{formatDateTime(inc.created_at)}</span>
                  <span className="sm:col-span-2">
                    <Badge variant="severity" severity={inc.severity_tier}>{cfg.label}</Badge>
                  </span>
                  <span className="sm:col-span-2">
                    <Badge variant="status" status={inc.status}>
                      {inc.status}
                    </Badge>
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </Card>
    </div>
  )
}

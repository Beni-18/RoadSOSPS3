import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Search, Filter, ChevronRight, AlertTriangle, ChevronDown, Map
} from 'lucide-react'
import { getIncidents, getActiveMapIncidents, type IncidentFilters, type Incident } from '@/lib/api/incidents'
import { LiveMap } from '@/components/map'
import { queryKeys } from '@/lib/queryKeys'
import { useIncidentStream } from '@/hooks/useIncidentStream'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { SkeletonTable } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { formatDateTime, formatIncidentId } from '@/lib/utils/format'
import { getSeverityConfig } from '@/lib/utils/severity'

const PAGE_SIZE = 20

export default function IncidentList() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [filters, setFilters] = useState<IncidentFilters>({ page: 1, per_page: PAGE_SIZE })
  const [search, setSearch] = useState('')
  const [showFilters, setShowFilters] = useState(false)
  const [showMap, setShowMap] = useState(false)

  useIncidentStream()

  const { data, isLoading, isFetching } = useQuery({
    queryKey: queryKeys.incidents.list(filters as Record<string, unknown>),
    queryFn: () => getIncidents(filters),
    staleTime: 1000 * 60,
    placeholderData: (prev) => prev,
  })

  const { data: activeMapIncidents } = useQuery({
    queryKey: ['activeMapIncidents'],
    queryFn: () => getActiveMapIncidents(),
    staleTime: 1000 * 60,
  })

  const incidents = data?.incidents ?? []
  const total = data?.total ?? 0
  const totalPages = Math.ceil(total / PAGE_SIZE)
  const currentPage = filters.page ?? 1

  const setFilter = <K extends keyof IncidentFilters>(k: K, v: IncidentFilters[K]) =>
    setFilters((prev) => ({ ...prev, [k]: v, page: 1 }))

  return (
    <div className="page-container space-y-4">
      {/* Header + count */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-surface-900 dark:text-surface-100">{t('incidents.title')}</h2>
          {!isLoading && (
            <p className="text-sm text-surface-400 mt-0.5">
              {total} incident{total !== 1 ? 's' : ''} total
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={<Map size={14} />}
            onClick={() => setShowMap(!showMap)}
            aria-pressed={showMap}
            aria-label={showMap ? 'Hide map' : 'Show map'}
          >
            {showMap ? 'Hide Map' : 'Map'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon={<Filter size={14} />}
            iconRight={<ChevronDown size={14} className={showFilters ? 'rotate-180 transition-transform' : 'transition-transform'} />}
            onClick={() => setShowFilters(!showFilters)}
          >
            Filters
          </Button>
        </div>
      </div>

      {/* Search + filters */}
      <div className="space-y-3">
        <Input
          placeholder={t('common.search') + ' by location, ID...'}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setFilter('search', e.target.value || undefined)
          }}
          leftIcon={<Search size={16} />}
        />

        {showFilters && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 animate-slide-down">
            <Select
              label="Severity"
              value={filters.severity ?? 'all'}
              onChange={(e) => setFilter('severity', e.target.value as IncidentFilters['severity'])}
              options={[
                { value: 'all', label: 'All Severities' },
                { value: 'critical', label: '🔴 Critical' },
                { value: 'high', label: '🟠 High' },
                { value: 'probable', label: '🟡 Probable' },
                { value: 'possible', label: '🟢 Possible' },
              ]}
            />
            <Select
              label="Status"
              value={filters.status ?? 'all'}
              onChange={(e) => setFilter('status', e.target.value as IncidentFilters['status'])}
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'active', label: '🔴 Active' },
                { value: 'resolved', label: '✅ Resolved' },
                { value: 'false_positive', label: '⬜ False Positive' },
              ]}
            />
            <Input
              label="From"
              type="date"
              value={filters.from ?? ''}
              onChange={(e) => setFilter('from', e.target.value || undefined)}
            />
            <Input
              label="To"
              type="date"
              value={filters.to ?? ''}
              onChange={(e) => setFilter('to', e.target.value || undefined)}
            />
          </div>
        )}
      </div>

      {/* Live Map */}
      {showMap && (
        <LiveMap
          incidents={activeMapIncidents || []}
          height="360px"
          className="animate-slide-down"
          onIncidentClick={(id) => navigate(`/incidents/${id}`)}
        />
      )}

      {/* Table */}
      <Card padding="none">
        {/* Table header */}
        <div className="hidden sm:grid grid-cols-12 gap-2 px-5 py-3 text-xs font-semibold uppercase tracking-wider text-surface-500 border-b border-[var(--border-color)]">
          <span className="col-span-1" />
          <span className="col-span-3">{t('incidents.id')} / {t('incidents.location')}</span>
          <span className="col-span-2">{t('incidents.date')}</span>
          <span className="col-span-2">{t('incidents.severity')}</span>
          <span className="col-span-2">{t('incidents.status')}</span>
          <span className="col-span-2 text-right">Triggered</span>
        </div>

        {isLoading ? (
          <div className="p-4"><SkeletonTable rows={8} cols={5} /></div>
        ) : incidents.length === 0 ? (
          <EmptyState
            icon={<AlertTriangle size={32} />}
            title={filters.severity || filters.status
              ? t('incidents.no_incidents_filter')
              : t('incidents.no_incidents')}
            description={!filters.severity && !filters.status
              ? 'Your incidents will appear here after your first detected crash.'
              : 'Try adjusting your filters.'}
            action={
              (filters.severity || filters.status)
                ? { label: 'Clear filters', onClick: () => setFilters({ page: 1, per_page: PAGE_SIZE }) }
                : undefined
            }
            className="py-20"
          />
        ) : (
          <div className={`divide-y divide-[var(--border-color)] transition-opacity ${isFetching ? 'opacity-60' : 'opacity-100'}`}>
            {incidents.map((incident) => (
              <IncidentTableRow
                key={incident.id}
                incident={incident}
                onClick={() => navigate(`/incidents/${incident.id}`)}
              />
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-[var(--border-color)]">
            <span className="text-xs text-surface-400">
              {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, total)} of {total}
            </span>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={currentPage <= 1}
                onClick={() => setFilter('page', currentPage - 1)}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={currentPage >= totalPages}
                onClick={() => setFilter('page', currentPage + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}

function IncidentTableRow({ incident, onClick }: { incident: Incident; onClick: () => void }) {
  const cfg = getSeverityConfig(incident.severity_tier)
  return (
    <div
      className="grid sm:grid-cols-12 gap-2 items-center px-5 py-4 hover:bg-surface-50 dark:hover:bg-surface-800/50 cursor-pointer transition-colors"
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onClick()}
    >
      {/* Severity dot */}
      <div className="hidden sm:flex sm:col-span-1 justify-center">
        <span
          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
          style={{ backgroundColor: cfg.hex }}
        />
      </div>

      {/* ID + Location */}
      <div className="sm:col-span-3">
        <p className="text-xs font-mono text-surface-500 dark:text-surface-400">
          {formatIncidentId(incident.id)}
        </p>
        <p className="text-sm font-medium text-surface-900 dark:text-surface-100 mt-0.5 truncate">
          {incident.location.road_name ?? `${incident.location.lat.toFixed(4)}, ${incident.location.lng.toFixed(4)}`}
        </p>
      </div>

      {/* Date */}
      <div className="sm:col-span-2">
        <p className="text-sm text-surface-500 dark:text-surface-400">
          {formatDateTime(incident.created_at)}
        </p>
      </div>

      {/* Severity */}
      <div className="sm:col-span-2">
        <Badge variant="severity" severity={incident.severity_tier}>{cfg.label}</Badge>
      </div>

      {/* Status */}
      <div className="sm:col-span-2">
        <Badge variant="status" status={incident.status}>
          {incident.status === 'resolved' ? 'Resolved' : incident.status === 'false_positive' ? 'False Pos.' : 'Active'}
        </Badge>
      </div>

      {/* Triggered by */}
      <div className="sm:col-span-2 flex items-center justify-between">
        <span className="text-xs text-surface-400 capitalize">
          {incident.triggered_by.replace('_', ' ')}
        </span>
        <ChevronRight size={14} className="text-surface-400" />
      </div>
    </div>
  )
}

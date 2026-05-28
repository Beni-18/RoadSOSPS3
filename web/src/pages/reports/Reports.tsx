import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { FileText, Download, ExternalLink, Clock } from 'lucide-react'
import { getIncidents } from '@/lib/api/incidents'
import { queryKeys } from '@/lib/queryKeys'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { SkeletonTable } from '@/components/ui/Skeleton'
import { formatDate, formatIncidentId } from '@/lib/utils/format'
import { getSeverityConfig } from '@/lib/utils/severity'

export default function Reports() {
  const { t } = useTranslation()
  const { data, isLoading } = useQuery({
    queryKey: queryKeys.incidents.lists(),
    queryFn: () => getIncidents({ per_page: 50 }),
  })

  const incidents = data?.incidents ?? []

  return (
    <div className="page-container space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-surface-900 dark:text-surface-100">
            {t('nav.reports')}
          </h2>
          <p className="text-sm text-surface-400 mt-1">
            PDF incident reports for insurance and personal records
          </p>
        </div>
      </div>

      <Card padding="none">
        {isLoading ? (
          <div className="p-5"><SkeletonTable rows={5} cols={4} /></div>
        ) : incidents.length === 0 ? (
          <EmptyState
            icon={<FileText size={32} />}
            title="No Reports Yet"
            description="Reports are generated after incidents are resolved."
            className="py-20"
          />
        ) : (
          <div className="divide-y divide-[var(--border-color)]">
            {/* Table header */}
            <div className="hidden sm:grid grid-cols-12 gap-4 px-5 py-3 text-xs font-semibold uppercase tracking-wider text-surface-500">
              <span className="col-span-3">Incident</span>
              <span className="col-span-3">Date</span>
              <span className="col-span-2">Severity</span>
              <span className="col-span-4 text-right">Actions</span>
            </div>
            {incidents.map((inc) => {
              const cfg = getSeverityConfig(inc.severity_tier)
              return (
                <div
                  key={inc.id}
                  className="grid sm:grid-cols-12 gap-4 items-center px-5 py-4 hover:bg-surface-50 dark:hover:bg-surface-800/50 transition-colors"
                >
                  <div className="sm:col-span-3">
                    <p className="text-xs font-mono text-surface-500">{formatIncidentId(inc.id)}</p>
                    <p className="text-sm text-surface-700 dark:text-surface-300 mt-0.5 truncate">
                      {inc.location.road_name ?? `${inc.location.lat.toFixed(3)}, ${inc.location.lng.toFixed(3)}`}
                    </p>
                  </div>
                  <span className="sm:col-span-3 text-sm text-surface-500">{formatDate(inc.created_at)}</span>
                  <span className="sm:col-span-2">
                    <Badge variant="severity" severity={inc.severity_tier}>{cfg.label}</Badge>
                  </span>
                  <span className="sm:col-span-4 flex justify-end gap-2 flex-wrap">
                    {inc.report_ready && inc.report_url ? (
                      <>
                        <a href={inc.report_url} target="_blank" rel="noreferrer">
                          <Button size="sm" variant="secondary" icon={<Download size={12} />}>
                            PDF
                          </Button>
                        </a>
                        <a
                          href={`mailto:?subject=Incident Report ${formatIncidentId(inc.id)}&body=Report: ${inc.report_url}`}
                        >
                          <Button size="sm" variant="ghost" icon={<ExternalLink size={12} />}>
                            Email
                          </Button>
                        </a>
                      </>
                    ) : (
                      <span className="flex items-center gap-1 text-xs text-surface-400">
                        <Clock size={12} />
                        {inc.report_ready === false ? 'Generating...' : 'Not available'}
                      </span>
                    )}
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

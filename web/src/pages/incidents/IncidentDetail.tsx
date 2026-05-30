import { useQuery } from '@tanstack/react-query'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, MapPin, Clock, Zap, Phone, User, Download, ChevronRight } from 'lucide-react'
import { getIncident, getIncidentReport } from '@/lib/api/incidents'
import { LiveMap, type MapIncident } from '@/components/map'
import { queryKeys } from '@/lib/queryKeys'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { SkeletonCard } from '@/components/ui/Skeleton'
import { formatDateTime, formatIncidentId } from '@/lib/utils/format'
import { getSeverityConfig, getStatusConfig } from '@/lib/utils/severity'

export default function IncidentDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const { data: incident, isLoading } = useQuery({
    queryKey: queryKeys.incidents.detail(id!),
    queryFn: () => getIncident(id!),
    enabled: !!id,
  })

  const { refetch: fetchReport } = useQuery({
    queryKey: queryKeys.incidents.report(id!),
    queryFn: () => getIncidentReport(id!),
    enabled: false,
  })

  if (isLoading) {
    return (
      <div className="page-container space-y-4">
        <SkeletonCard lines={5} />
        <SkeletonCard lines={3} />
        <SkeletonCard lines={4} />
      </div>
    )
  }

  if (!incident) {
    return (
      <div className="page-container text-center py-20">
        <p className="text-severity-critical font-bold text-xl mb-2">Incident not found</p>
        <Link to="/incidents" className="text-primary-500 text-sm">← Back to incidents</Link>
      </div>
    )
  }

  const sevCfg = getSeverityConfig(incident.severity_tier)
  const statusCfg = getStatusConfig(incident.status)

  return (
    <div className="page-container max-w-3xl space-y-5">
      {/* Back nav */}
      <button
        onClick={() => navigate('/incidents')}
        className="flex items-center gap-2 text-sm text-surface-400 hover:text-surface-200 transition-colors"
      >
        <ArrowLeft size={16} />
        Back to incidents
      </button>

      {/* Header card */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-5">
          <div>
            <p className="text-xs font-mono text-surface-400 mb-1">{formatIncidentId(incident.id)}</p>
            <h2 className="text-xl font-semibold text-surface-900 dark:text-surface-100">
              Incident Details
            </h2>
            <p className="text-sm text-surface-400 mt-1 flex items-center gap-1.5">
              <Clock size={13} /> {formatDateTime(incident.created_at)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="severity" severity={incident.severity_tier}>{sevCfg.label}</Badge>
            <Badge variant="status" status={incident.status}>
              {statusCfg.label}
            </Badge>
          </div>
        </div>

        {/* Crash data grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            {
              label: 'Severity Score',
              value: `${(incident.severity_score * 100).toFixed(0)}%`,
              icon: <Zap size={14} className="text-severity-critical" />,
            },
            {
              label: 'Triggered By',
              value: incident.triggered_by.replace('_', ' '),
              icon: <Zap size={14} className="text-accent-500" />,
            },
            {
              label: 'Impact Direction',
              value: incident.impact_direction ?? '—',
              icon: <ArrowLeft size={14} className="text-surface-400" />,
            },
            {
              label: 'Resolved At',
              value: incident.resolved_at ? formatDateTime(incident.resolved_at) : 'Active',
              icon: <Clock size={14} className="text-surface-400" />,
            },
          ].map((item) => (
            <div key={item.label} className="bg-surface-50 dark:bg-surface-800 rounded-lg p-3">
              <p className="text-xs text-surface-400 flex items-center gap-1 mb-1">{item.icon}{item.label}</p>
              <p className="text-sm font-semibold text-surface-900 dark:text-surface-100 capitalize">{item.value}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Location */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><MapPin size={16} className="text-primary-500" /> Location</CardTitle></CardHeader>
        <div className="space-y-3">
          {incident.location.road_name && (
            <p className="text-sm font-medium text-surface-900 dark:text-surface-100">{incident.location.road_name}</p>
          )}
          <p className="text-sm text-surface-400 font-mono">
            {incident.location.lat.toFixed(6)}, {incident.location.lng.toFixed(6)}
          </p>
          {incident.location.plus_code && (
            <p className="text-xs text-surface-500">Plus Code: {incident.location.plus_code}</p>
          )}
          {/* Inline map showing exact incident location */}
          <LiveMap
            incidents={[{
              id: incident.id,
              lat: incident.location.lat,
              lng: incident.location.lng,
              severity_tier: incident.severity_tier,
              status: incident.status,
              road_name: incident.location.road_name,
            } as MapIncident]}
            center={[incident.location.lng, incident.location.lat]}
            zoom={14}
            height="240px"
            singleMarker
            className="rounded-lg overflow-hidden"
          />
          <a
            href={`https://maps.google.com/?q=${incident.location.lat},${incident.location.lng}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-primary-500 hover:text-primary-400"
          >
            Open in Google Maps <ChevronRight size={12} />
          </a>
        </div>
      </Card>

      {/* Dispatch Timeline */}
      {incident.dispatched_to.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Phone size={16} className="text-accent-500" /> Services Dispatched</CardTitle></CardHeader>
          <div className="space-y-3">
            {incident.dispatched_to.map((svc, i) => (
              <div key={i} className="flex items-center gap-3 p-3 bg-surface-50 dark:bg-surface-800 rounded-lg">
                <div className="w-8 h-8 rounded-lg bg-accent-600/20 border border-accent-600/40 flex items-center justify-center flex-shrink-0">
                  <Phone size={14} className="text-accent-400" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-surface-900 dark:text-surface-100">{svc.name}</p>
                  <p className="text-xs text-surface-400 capitalize">{svc.type} • {svc.phone}</p>
                </div>
                <div className="text-right">
                  <span className={`text-xs font-semibold capitalize ${
                    svc.status === 'arrived' ? 'text-severity-resolved' :
                    svc.status === 'failed' ? 'text-severity-critical' :
                    'text-severity-probable'
                  }`}>{svc.status}</span>
                  {svc.eta_minutes && (
                    <p className="text-xs text-surface-400">{svc.eta_minutes}m ETA</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Contacts Notified */}
      {incident.contacts_notified.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><User size={16} className="text-surface-400" /> Contacts Notified</CardTitle></CardHeader>
          <div className="space-y-2">
            {incident.contacts_notified.map((c, i) => (
              <div key={i} className="flex items-center justify-between py-2 border-b last:border-0 border-[var(--border-color)]">
                <div>
                  <p className="text-sm font-medium text-surface-900 dark:text-surface-100">{c.name}</p>
                  <p className="text-xs text-surface-400">{c.phone_masked} • {c.channel.toUpperCase()}</p>
                </div>
                <span className={`text-xs font-semibold ${c.delivered ? 'text-severity-resolved' : 'text-severity-critical'}`}>
                  {c.delivered ? '✓ Delivered' : '✗ Failed'}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Report */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Download size={16} className="text-surface-400" /> Incident Report</CardTitle></CardHeader>
        <div className="flex flex-wrap gap-3">
          {incident.report_ready && incident.report_url ? (
            <>
              <a href={incident.report_url} target="_blank" rel="noreferrer">
                <Button icon={<Download size={14} />}>Download PDF</Button>
              </a>
              <a href={`mailto:?subject=Incident Report ${formatIncidentId(incident.id)}&body=${incident.report_url}`}>
                <Button variant="secondary" icon={<Phone size={14} />}>Email to Insurance</Button>
              </a>
            </>
          ) : (
            <div className="text-sm text-surface-400">
              <p>Report is being generated. Check back shortly.</p>
              <Button variant="ghost" size="sm" className="mt-2" onClick={() => fetchReport()}>Check status</Button>
            </div>
          )}
        </div>
      </Card>
    </div>
  )
}

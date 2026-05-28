import { format, formatDistanceToNow, parseISO, isValid } from 'date-fns'

// ─── Date formatting ──────────────────────────────────────
export function formatDate(dateStr: string | undefined | null): string {
  if (!dateStr) return '—'
  const d = parseISO(dateStr)
  if (!isValid(d)) return '—'
  return format(d, 'MMM d, yyyy')
}

export function formatDateTime(dateStr: string | undefined | null): string {
  if (!dateStr) return '—'
  const d = parseISO(dateStr)
  if (!isValid(d)) return '—'
  return format(d, 'MMM d, yyyy · h:mm a')
}

export function formatTime(dateStr: string | undefined | null): string {
  if (!dateStr) return '—'
  const d = parseISO(dateStr)
  if (!isValid(d)) return '—'
  return format(d, 'h:mm:ss a')
}

export function formatRelative(dateStr: string | undefined | null): string {
  if (!dateStr) return '—'
  const d = parseISO(dateStr)
  if (!isValid(d)) return '—'
  return formatDistanceToNow(d, { addSuffix: true })
}

// ─── Number formatting ────────────────────────────────────
export function formatNumber(n: number | undefined | null): string {
  if (n === undefined || n === null) return '—'
  return n.toLocaleString('en-IN')
}

export function formatDistance(km: number | undefined | null): string {
  if (km === undefined || km === null) return '—'
  if (km < 1) return `${Math.round(km * 1000)}m`
  return `${km.toFixed(1)}km`
}

export function formatDuration(seconds: number | undefined | null): string {
  if (seconds === undefined || seconds === null) return '—'
  if (seconds < 60) return `${Math.round(seconds)}s`
  const m = Math.floor(seconds / 60)
  const s = Math.round(seconds % 60)
  return s > 0 ? `${m}m ${s}s` : `${m}m`
}

export function formatScore(score: number | undefined | null, max = 100): string {
  if (score === undefined || score === null) return '—'
  return `${Math.round(score)}/${max}`
}

// ─── Phone masking ────────────────────────────────────────
export function maskPhone(phone: string): string {
  if (!phone || phone.length < 7) return phone
  const visible = phone.slice(-4)
  const countryCode = phone.startsWith('+') ? phone.split('-')[0] : ''
  return `${countryCode}***${visible}`
}

// ─── Incident ID formatting ───────────────────────────────
export function formatIncidentId(id: string): string {
  if (id.startsWith('INC-')) return id
  return `INC-${id.slice(0, 8).toUpperCase()}`
}

// ─── Percentage ───────────────────────────────────────────
export function formatPercent(n: number): string {
  return `${Math.round(n)}%`
}

// ─── File size ────────────────────────────────────────────
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`
  return `${(bytes / 1024 / 1024).toFixed(1)}MB`
}

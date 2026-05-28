import type { SeverityTier, IncidentStatus } from '@/lib/api/incidents'

// ─── Severity → UI mapping ────────────────────────────────
export interface SeverityConfig {
  label: string
  color: string        // Tailwind bg class
  textColor: string    // Tailwind text class
  borderColor: string  // Tailwind border class
  ringColor: string    // Tailwind ring class
  hex: string          // Raw hex for charts
  dotColor: string     // CSS color for dot indicators
}

export const SEVERITY_CONFIG: Record<SeverityTier | 'resolved' | 'false_positive', SeverityConfig> = {
  critical: {
    label: 'Critical',
    color: 'bg-severity-critical',
    textColor: 'text-severity-critical',
    borderColor: 'border-severity-critical',
    ringColor: 'ring-severity-critical',
    hex: '#dc2626',
    dotColor: '#dc2626',
  },
  high: {
    label: 'High',
    color: 'bg-severity-high',
    textColor: 'text-severity-high',
    borderColor: 'border-severity-high',
    ringColor: 'ring-severity-high',
    hex: '#ea580c',
    dotColor: '#ea580c',
  },
  probable: {
    label: 'Probable',
    color: 'bg-severity-probable',
    textColor: 'text-severity-probable',
    borderColor: 'border-severity-probable',
    ringColor: 'ring-severity-probable',
    hex: '#d97706',
    dotColor: '#d97706',
  },
  possible: {
    label: 'Possible',
    color: 'bg-severity-possible',
    textColor: 'text-severity-possible',
    borderColor: 'border-severity-possible',
    ringColor: 'ring-severity-possible',
    hex: '#65a30d',
    dotColor: '#65a30d',
  },
  resolved: {
    label: 'Resolved',
    color: 'bg-severity-resolved',
    textColor: 'text-severity-resolved',
    borderColor: 'border-severity-resolved',
    ringColor: 'ring-severity-resolved',
    hex: '#16a34a',
    dotColor: '#16a34a',
  },
  false_positive: {
    label: 'False Positive',
    color: 'bg-surface-500 dark:bg-surface-600',
    textColor: 'text-surface-500 dark:text-surface-400',
    borderColor: 'border-surface-400',
    ringColor: 'ring-surface-400',
    hex: '#737373',
    dotColor: '#737373',
  },
}

export function getSeverityConfig(tier: SeverityTier | undefined): SeverityConfig {
  if (!tier) return SEVERITY_CONFIG.possible
  return SEVERITY_CONFIG[tier] ?? SEVERITY_CONFIG.possible
}

// ─── Status → UI mapping ──────────────────────────────────
export interface StatusConfig {
  label: string
  color: string
  textColor: string
  dotColor: string
}

export const STATUS_CONFIG: Record<IncidentStatus, StatusConfig> = {
  active: {
    label: 'Active',
    color: 'bg-severity-critical/10',
    textColor: 'text-severity-critical',
    dotColor: '#dc2626',
  },
  resolved: {
    label: 'Resolved',
    color: 'bg-severity-resolved/10',
    textColor: 'text-severity-resolved',
    dotColor: '#16a34a',
  },
  false_positive: {
    label: 'False Positive',
    color: 'bg-surface-100 dark:bg-surface-800',
    textColor: 'text-surface-500 dark:text-surface-400',
    dotColor: '#737373',
  },
}

export function getStatusConfig(status: IncidentStatus): StatusConfig {
  return STATUS_CONFIG[status] ?? STATUS_CONFIG.resolved
}

// ─── Safety score → color ─────────────────────────────────
export function safetyScoreColor(score: number): string {
  if (score >= 85) return '#16a34a'
  if (score >= 70) return '#d97706'
  return '#dc2626'
}

// ─── Dispatch seconds → risk ──────────────────────────────
export function dispatchRisk(seconds: number): 'good' | 'warn' | 'danger' {
  if (seconds <= 30) return 'good'
  if (seconds <= 60) return 'warn'
  return 'danger'
}

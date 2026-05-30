import React from 'react'
import { cn } from '@/lib/utils/cn'
import type { SeverityTier, IncidentStatus } from '@/lib/api/incidents'
import { getSeverityConfig, getStatusConfig } from '@/lib/utils/severity'

interface BadgeProps {
  children: React.ReactNode
  variant?: 'default' | 'severity' | 'status'
  severity?: SeverityTier
  status?: IncidentStatus
  size?: 'sm' | 'md'
  className?: string
}

export const Badge = React.memo(function Badge({ children, variant = 'default', severity, status, size = 'md', className }: BadgeProps) {
  let colorClasses = 'bg-surface-100 dark:bg-surface-800 text-surface-600 dark:text-surface-400'

  if (variant === 'severity' && severity) {
    const cfg = getSeverityConfig(severity)
    colorClasses = `${cfg.color}/10 ${cfg.textColor}`
  } else if (variant === 'status' && status) {
    const cfg = getStatusConfig(status)
    colorClasses = `${cfg.color} ${cfg.textColor}`
  }

  return (
    <span className={cn(
      'badge font-medium',
      size === 'sm' ? 'text-[10px] px-2 py-0.5' : 'text-xs px-2.5 py-0.5',
      colorClasses,
      className,
    )}>
      {variant === 'severity' && severity && (
        <span className={cn('w-1.5 h-1.5 rounded-full flex-shrink-0', getSeverityConfig(severity).color)} />
      )}
      {variant === 'status' && status && (
        <span className={cn('w-1.5 h-1.5 rounded-full flex-shrink-0 animate-pulse', getStatusConfig(status).color.includes('critical') ? 'bg-severity-critical' : status === 'resolved' ? 'bg-severity-resolved' : 'bg-surface-400')} />
      )}
      {children}
    </span>
  )
})

import React, { type ReactNode } from 'react'
import { TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import { Card } from './Card'
import { Skeleton } from './Skeleton'

interface StatCardProps {
  label: string
  value: string | number
  subValue?: string
  trend?: number       // positive = up, negative = down
  trendLabel?: string
  icon?: ReactNode
  iconColor?: string
  loading?: boolean
  className?: string
}

export const StatCard = React.memo(function StatCard({ label, value, subValue, trend, trendLabel, icon, iconColor = 'text-primary-500', loading, className }: StatCardProps) {
  if (loading) {
    return (
      <Card className={cn('animate-fade-in', className)}>
        <Skeleton height="h-3" className="w-1/2 mb-3" />
        <Skeleton height="h-8" className="w-2/3 mb-2" />
        <Skeleton height="h-3" className="w-1/3" />
      </Card>
    )
  }

  const trendPositive = trend !== undefined && trend > 0
  const trendNegative = trend !== undefined && trend < 0
  const trendNeutral = trend === 0

  return (
    <Card className={cn('animate-fade-in', className)}>
      <div className="flex items-start justify-between">
        <p className="text-xs font-semibold uppercase tracking-wider text-surface-500 dark:text-surface-400">{label}</p>
        {icon && <span className={cn('text-xl', iconColor)}>{icon}</span>}
      </div>
      <div className="mt-2">
        <p className="text-3xl font-display font-bold text-surface-900 dark:text-surface-50 tabular-nums">
          {value}
        </p>
        {subValue && <p className="text-xs text-surface-400 mt-0.5">{subValue}</p>}
      </div>
      {trend !== undefined && (
        <div className={cn(
          'mt-3 flex items-center gap-1 text-xs font-medium',
          trendPositive ? 'text-severity-resolved' : trendNegative ? 'text-severity-critical' : 'text-surface-400',
        )}>
          {trendPositive && <TrendingUp size={12} />}
          {trendNegative && <TrendingDown size={12} />}
          {trendNeutral && <Minus size={12} />}
          <span>{trendLabel ?? `${Math.abs(trend)}% vs last month`}</span>
        </div>
      )}
    </Card>
  )
})

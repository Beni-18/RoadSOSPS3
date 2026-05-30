import React from 'react'
import { cn } from '@/lib/utils/cn'

interface SkeletonProps {
  className?: string
  lines?: number
  height?: string
}

export const Skeleton = React.memo(function Skeleton({ className, height = 'h-4' }: SkeletonProps) {
  return <div className={cn('skeleton', height, className)} />
})

export const SkeletonCard = React.memo(function SkeletonCard({ lines = 3 }: { lines?: number }) {
  return (
    <div className="card p-5 space-y-3 animate-fade-in">
      <Skeleton height="h-5" className="w-1/3" />
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} height="h-4" className={i === lines - 1 ? 'w-2/3' : 'w-full'} />
      ))}
    </div>
  )
})

export const SkeletonTable = React.memo(function SkeletonTable({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="grid gap-4 px-4 py-3" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
          {Array.from({ length: cols }).map((_, c) => (
            <Skeleton key={c} height="h-4" className={c === 0 ? 'w-3/4' : 'w-full'} />
          ))}
        </div>
      ))}
    </div>
  )
})

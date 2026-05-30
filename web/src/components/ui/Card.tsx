import React, { type HTMLAttributes } from 'react'
import { cn } from '@/lib/utils/cn'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  hover?: boolean
  padding?: 'none' | 'sm' | 'md' | 'lg'
}

export const Card = React.memo(function Card({ hover, padding = 'md', className, children, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'card',
        hover && 'cursor-pointer transition-shadow hover:shadow-card-hover',
        padding === 'none' && 'p-0',
        padding === 'sm' && 'p-3',
        padding === 'md' && 'p-4 sm:p-5',
        padding === 'lg' && 'p-6 sm:p-8',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
})

export const CardHeader = React.memo(function CardHeader({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex items-center justify-between mb-4', className)} {...props}>{children}</div>
})

export const CardTitle = React.memo(function CardTitle({ className, children, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn('font-display font-semibold text-base text-surface-900 dark:text-surface-100', className)} {...props}>{children}</h3>
})

export const CardBody = React.memo(function CardBody({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn(className)} {...props}>{children}</div>
})

export const CardFooter = React.memo(function CardFooter({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('mt-4 pt-4 border-top-separator flex items-center gap-3', className)} {...props}>{children}</div>
})

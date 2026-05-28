import { type InputHTMLAttributes, forwardRef, type SelectHTMLAttributes } from 'react'
import { cn } from '@/lib/utils/cn'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  helperText?: string
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
}

export const Input = forwardRef<HTMLInputElement, InputProps>((
  { label, error, helperText, leftIcon, rightIcon, className, id, ...props },
  ref
) => {
  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-')
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1.5">
          {label}
        </label>
      )}
      <div className="relative">
        {leftIcon && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-400">{leftIcon}</span>}
        <input
          ref={ref}
          id={inputId}
          className={cn(
            'input-base',
            leftIcon && 'pl-10',
            rightIcon && 'pr-10',
            error && 'border-severity-critical ring-severity-critical/30',
            className,
          )}
          aria-invalid={!!error}
          aria-describedby={error ? `${inputId}-error` : helperText ? `${inputId}-helper` : undefined}
          {...props}
        />
        {rightIcon && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-surface-400">{rightIcon}</span>}
      </div>
      {error && <p id={`${inputId}-error`} className="mt-1.5 text-xs text-severity-critical">{error}</p>}
      {helperText && !error && <p id={`${inputId}-helper`} className="mt-1.5 text-xs text-surface-400">{helperText}</p>}
    </div>
  )
})
Input.displayName = 'Input'

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  error?: string
  helperText?: string
  options: Array<{ value: string; label: string }>
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>((
  { label, error, helperText, options, className, id, ...props },
  ref
) => {
  const selectId = id ?? label?.toLowerCase().replace(/\s+/g, '-')
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={selectId} className="block text-sm font-medium text-surface-700 dark:text-surface-300 mb-1.5">
          {label}
        </label>
      )}
      <select
        ref={ref}
        id={selectId}
        className={cn(
          'input-base appearance-none cursor-pointer',
          error && 'border-severity-critical',
          className,
        )}
        aria-invalid={!!error}
        {...props}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      {error && <p className="mt-1.5 text-xs text-severity-critical">{error}</p>}
      {helperText && !error && <p className="mt-1.5 text-xs text-surface-400">{helperText}</p>}
    </div>
  )
})
Select.displayName = 'Select'

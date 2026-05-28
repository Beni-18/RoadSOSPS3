import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import { Button } from './Button'

interface ModalProps {
  open: boolean
  onClose: () => void
  title?: string
  description?: string
  children: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
  showClose?: boolean
}

export function Modal({ open, onClose, title, description, children, size = 'md', showClose = true }: ModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null)
  const firstFocusRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    // Focus trap and ESC
    const prev = document.activeElement as HTMLElement
    firstFocusRef.current?.focus()
    document.body.style.overflow = 'hidden'
    const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('keydown', handleKey)
      document.body.style.overflow = ''
      prev?.focus()
    }
  }, [open, onClose])

  if (!open) return null

  const sizeClass = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-lg', xl: 'max-w-xl' }[size]

  return createPortal(
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal
      aria-labelledby={title ? 'modal-title' : undefined}
      aria-describedby={description ? 'modal-desc' : undefined}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in"
        onClick={onClose}
        aria-hidden
      />
      {/* Panel */}
      <div className={cn(
        'relative w-full card shadow-modal animate-slide-up z-10',
        sizeClass,
      )}>
        {/* Header */}
        {(title || showClose) && (
          <div className="flex items-start justify-between mb-4">
            <div>
              {title && <h2 id="modal-title" className="text-lg font-display font-semibold text-surface-900 dark:text-surface-100">{title}</h2>}
              {description && <p id="modal-desc" className="mt-1 text-sm text-surface-500 dark:text-surface-400">{description}</p>}
            </div>
            {showClose && (
              <Button
                ref={firstFocusRef}
                variant="ghost"
                size="sm"
                onClick={onClose}
                aria-label="Close modal"
                className="-mr-1 -mt-1 ml-4 flex-shrink-0"
                icon={<X size={16} />}
              />
            )}
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body
  )
}

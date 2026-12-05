import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react'
import { cn } from '../../lib/cn'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  hint?: string
  error?: string
  icon?: ReactNode
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, icon, className, id, ...props },
  ref,
) {
  const inputId = id ?? props.name
  return (
    <label className="flex w-full flex-col gap-1.5" htmlFor={inputId}>
      {label && <span className="text-sm font-medium text-ink-800">{label}</span>}
      <span className="relative flex items-center">
        {icon && <span className="pointer-events-none absolute left-3 text-ink-400">{icon}</span>}
        <input
          ref={ref}
          id={inputId}
          className={cn(
            'h-10 w-full rounded-xl bg-white px-3 text-sm text-ink-900 ring-1 ring-inset ring-ink-200 transition',
            'placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-brand-500',
            icon ? 'pl-10' : undefined,
            error ? 'ring-rose-500 focus:ring-rose-500' : undefined,
            className,
          )}
          aria-invalid={error ? true : undefined}
          {...props}
        />
      </span>
      {error ? (
        <span className="text-xs text-rose-700">{error}</span>
      ) : (
        hint && <span className="text-xs text-ink-500">{hint}</span>
      )}
    </label>
  )
})

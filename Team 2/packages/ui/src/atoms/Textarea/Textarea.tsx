import { forwardRef, type TextareaHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, className, id, ...props },
  ref,
) {
  const textareaId = id ?? props.name
  return (
    <label className="flex w-full flex-col gap-1.5" htmlFor={textareaId}>
      {label && <span className="text-sm font-medium text-ink-800">{label}</span>}
      <textarea
        ref={ref}
        id={textareaId}
        className={cn(
          'min-h-40 w-full resize-y rounded-xl bg-white p-3 text-sm leading-relaxed text-ink-900 ring-1 ring-inset ring-ink-200',
          'placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-brand-500',
          className,
        )}
        {...props}
      />
    </label>
  )
})

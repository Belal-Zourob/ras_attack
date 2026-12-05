import { cn } from '../../lib/cn'

const palette = ['bg-brand-500', 'bg-mint-500', 'bg-amber-500', 'bg-rose-500', 'bg-ink-700']

function initials(name: string) {
  return name
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')
}

export interface AvatarProps {
  name: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

export function Avatar({ name, size = 'md', className }: AvatarProps) {
  const hash = Array.from(name).reduce((sum, ch) => sum + ch.charCodeAt(0), 0)
  return (
    <span
      title={name}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white',
        size === 'sm' && 'size-7 text-[11px]',
        size === 'md' && 'size-9 text-xs',
        size === 'lg' && 'size-12 text-sm',
        palette[hash % palette.length],
        className,
      )}
    >
      {initials(name)}
    </span>
  )
}

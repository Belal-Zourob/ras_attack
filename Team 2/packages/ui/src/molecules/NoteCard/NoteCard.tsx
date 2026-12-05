import { Paperclip, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { Badge } from '../../atoms/Badge/Badge'
import { cn } from '../../lib/cn'
import { formatRelativeDate } from '../../lib/format'

export interface NoteCardProps {
  title: string
  excerpt: string
  updatedAt: string
  attachmentCount?: number
  sharedWithCount?: number
  owner?: string
  href?: string
  /** Render prop for framework links (e.g. next/link). Defaults to a plain anchor. */
  renderLink?: (props: { href: string; className: string; children: ReactNode }) => ReactNode
}

export function NoteCard({
  title,
  excerpt,
  updatedAt,
  attachmentCount = 0,
  sharedWithCount = 0,
  owner,
  href = '#',
  renderLink,
}: NoteCardProps) {
  const className = cn(
    'group flex h-full flex-col rounded-card bg-white p-5 shadow-card ring-1 ring-ink-100 transition',
    'hover:-translate-y-0.5 hover:ring-brand-300 focus-visible:outline-2 focus-visible:outline-brand-500',
  )
  const children = (
    <>
      <div className="flex items-start justify-between gap-3">
        <h3 className="line-clamp-1 font-display text-base font-semibold text-ink-950 group-hover:text-brand-700">
          {title || 'Untitled note'}
        </h3>
        {owner && <Badge tone="brand">from {owner}</Badge>}
      </div>
      <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-ink-500">
        {excerpt || 'No content yet.'}
      </p>
      <div className="mt-4 flex items-center gap-4 text-xs text-ink-400">
        <span>{formatRelativeDate(updatedAt)}</span>
        {attachmentCount > 0 && (
          <span className="inline-flex items-center gap-1">
            <Paperclip className="size-3.5" /> {attachmentCount}
          </span>
        )}
        {sharedWithCount > 0 && (
          <span className="inline-flex items-center gap-1">
            <Users className="size-3.5" /> {sharedWithCount}
          </span>
        )}
      </div>
    </>
  )

  return renderLink ? (
    <>{renderLink({ href, className, children })}</>
  ) : (
    <a href={href} className={className}>
      {children}
    </a>
  )
}

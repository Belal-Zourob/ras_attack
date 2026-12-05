import { LockKeyhole, LogOut } from 'lucide-react'
import type { ReactNode } from 'react'
import { Avatar } from '../../atoms/Avatar/Avatar'
import { cn } from '../../lib/cn'

export interface NavItem {
  href: string
  label: string
  icon?: ReactNode
  active?: boolean
}

type RenderLink = (props: { href: string; className: string; children: ReactNode }) => ReactNode

const defaultRenderLink: RenderLink = ({ href, className, children }) => (
  <a href={href} className={className}>
    {children}
  </a>
)

export interface AppShellProps {
  appName?: string
  /** Small label next to the logo, e.g. the environment the app runs in. */
  tag?: string
  nav: NavItem[]
  user?: { name: string; email?: string }
  onSignOut?: () => void
  renderLink?: RenderLink
  children: ReactNode
}

export function AppShell({
  appName = 'NoteVault',
  tag,
  nav,
  user,
  onSignOut,
  renderLink = defaultRenderLink,
  children,
}: AppShellProps) {
  const navLink = (item: NavItem, compact = false) => (
    <li key={item.href}>
      {renderLink({
        href: item.href,
        className: cn(
          'flex items-center gap-3 rounded-xl text-sm font-medium transition-colors',
          compact ? 'px-3 py-2' : 'px-3 py-2.5',
          item.active
            ? 'bg-white/10 text-white'
            : 'text-ink-300 hover:bg-white/5 hover:text-white',
        ),
        children: (
          <>
            {item.icon && <span className={cn('size-5', item.active ? 'text-brand-300' : '')}>{item.icon}</span>}
            {item.label}
          </>
        ),
      })}
    </li>
  )

  return (
    <div className="flex min-h-screen bg-ink-50">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-ink-950 px-4 py-6 lg:flex">
        <Brand appName={appName} tag={tag} />
        <nav className="mt-10 flex-1">
          <ul className="flex flex-col gap-1">{nav.map((item) => navLink(item))}</ul>
        </nav>
        {user && (
          <div className="flex items-center gap-3 rounded-2xl bg-white/5 p-3">
            <Avatar name={user.name} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">{user.name}</p>
              {user.email && <p className="truncate text-xs text-ink-400">{user.email}</p>}
            </div>
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Sign out"
                className="rounded-lg p-1.5 text-ink-400 hover:bg-white/10 hover:text-white"
              >
                <LogOut className="size-4" />
              </button>
            )}
          </div>
        )}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="bg-ink-950 px-4 py-3 lg:hidden">
          <Brand appName={appName} tag={tag} />
          <nav className="mt-3 overflow-x-auto">
            <ul className="flex gap-1">{nav.map((item) => navLink(item, true))}</ul>
          </nav>
        </div>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-8 lg:py-12">{children}</main>
      </div>
    </div>
  )
}

function Brand({ appName, tag }: { appName: string; tag?: string }) {
  return (
    <div className="flex items-center gap-2.5 px-2">
      <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-700 text-white shadow-pop">
        <LockKeyhole className="size-5" />
      </span>
      <span className="font-display text-lg font-semibold text-white">{appName}</span>
      {tag && (
        <span className="ml-auto rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-ink-300">
          {tag}
        </span>
      )}
    </div>
  )
}

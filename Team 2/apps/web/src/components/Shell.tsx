'use client'

import { AppShell } from '@notes/ui'
import { Archive, NotebookPen, Share2 } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { APP_NAME, APP_TAG } from '@/lib/app-config'
import { api } from '@/lib/api'
import { useUser } from './AuthProvider'

const navItems = [
  { href: '/vault', label: 'My vault', icon: <NotebookPen className="size-5" /> },
  { href: '/shared', label: 'Shared with me', icon: <Share2 className="size-5" /> },
  { href: '/backup', label: 'Backup', icon: <Archive className="size-5" /> },
]

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const user = useUser()

  async function signOut() {
    try {
      const { logoutUrl } = await api.logout()
      window.location.href = logoutUrl
    } catch {
      window.location.href = '/'
    }
  }

  return (
    <AppShell
      appName={APP_NAME}
      tag={APP_TAG}
      nav={navItems.map((item) => ({ ...item, active: pathname.startsWith(item.href) }))}
      user={{ name: user.username, email: user.email ?? undefined }}
      onSignOut={signOut}
      renderLink={({ href, className, children }) => (
        <Link href={href} className={className}>
          {children}
        </Link>
      )}
    >
      {children}
    </AppShell>
  )
}

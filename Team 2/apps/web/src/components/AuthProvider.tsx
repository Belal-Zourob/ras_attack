'use client'

import { Spinner } from '@notes/ui'
import { usePathname } from 'next/navigation'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { ApiError, api, startLogin, type CurrentUser } from '@/lib/api'

const UserContext = createContext<CurrentUser | null>(null)

export function useUser(): CurrentUser {
  const user = useContext(UserContext)
  if (!user) throw new Error('useUser must be used inside an authenticated page')
  return user
}

/**
 * Guards the authenticated area: fetches the current user and, when not logged
 * in, sends the browser to the backend to start the OAuth login.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'redirecting'>('loading')

  useEffect(() => {
    let active = true
    api
      .getCurrentUser()
      .then((me) => {
        if (!active) return
        setUser(me)
        setStatus('ready')
      })
      .catch((error) => {
        if (!active) return
        if (error instanceof ApiError && error.status === 401) {
          setStatus('redirecting')
          startLogin(pathname)
        } else {
          setStatus('ready')
        }
      })
    return () => {
      active = false
    }
    // Only run on mount; pathname is captured for the returnTo redirect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (status !== 'ready' || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink-50 text-brand-600">
        <Spinner />
      </div>
    )
  }

  return <UserContext.Provider value={user}>{children}</UserContext.Provider>
}

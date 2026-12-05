'use client'

import { Send, X } from 'lucide-react'
import { useState } from 'react'
import { Avatar } from '../../atoms/Avatar/Avatar'
import { Badge } from '../../atoms/Badge/Badge'
import { Button } from '../../atoms/Button/Button'
import { Card, CardHeader } from '../../atoms/Card/Card'
import { Input } from '../../atoms/Input/Input'

export type SharePermission = 'read' | 'write'

export interface ShareItem {
  id: string
  recipient: string
  permission: SharePermission
}

export interface SharePanelProps {
  shares: ShareItem[]
  onShare?: (recipient: string, permission: SharePermission) => void
  onRevoke?: (id: string) => void
  disabled?: boolean
  disabledReason?: string
  error?: string
}

export function SharePanel({ shares, onShare, onRevoke, disabled, disabledReason, error }: SharePanelProps) {
  const [recipient, setRecipient] = useState('')
  const [permission, setPermission] = useState<SharePermission>('read')

  return (
    <Card>
      <CardHeader
        title="Sharing"
        description="Give other users access to this note."
        action={disabled && disabledReason ? <Badge tone="warning">{disabledReason}</Badge> : undefined}
      />
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          if (!recipient.trim()) return
          onShare?.(recipient.trim(), permission)
          setRecipient('')
        }}
      >
        <Input
          name="recipient"
          placeholder="Username or e-mail"
          value={recipient}
          onChange={(event) => setRecipient(event.target.value)}
          disabled={disabled}
          error={error}
        />
        <div className="flex items-center gap-2">
          <select
            aria-label="Permission"
            value={permission}
            onChange={(event) => setPermission(event.target.value as SharePermission)}
            disabled={disabled}
            className="h-8 rounded-lg bg-white px-2 text-xs font-medium text-ink-700 ring-1 ring-inset ring-ink-200 focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:opacity-50"
          >
            <option value="read">Can view</option>
            <option value="write">Can edit</option>
          </select>
          <Button type="submit" size="sm" disabled={disabled} leadingIcon={<Send className="size-3.5" />}>
            Share
          </Button>
        </div>
      </form>

      {shares.length > 0 && (
        <ul className="mt-5 flex flex-col gap-2 border-t border-ink-100 pt-4">
          {shares.map((share) => (
            <li key={share.id} className="flex items-center gap-3">
              <Avatar name={share.recipient} size="sm" />
              <span className="min-w-0 flex-1 truncate text-sm text-ink-800">{share.recipient}</span>
              <Badge tone={share.permission === 'write' ? 'brand' : 'neutral'}>
                {share.permission === 'write' ? 'Can edit' : 'Can view'}
              </Badge>
              {onRevoke && (
                <button
                  type="button"
                  onClick={() => onRevoke(share.id)}
                  disabled={disabled}
                  aria-label={`Revoke access for ${share.recipient}`}
                  className="rounded-lg p-1 text-ink-400 hover:bg-rose-100 hover:text-rose-700 disabled:opacity-40"
                >
                  <X className="size-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

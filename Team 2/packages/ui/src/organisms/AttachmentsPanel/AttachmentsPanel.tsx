'use client'

import { FileText, Image as ImageIcon, Trash2, Upload } from 'lucide-react'
import { useRef } from 'react'
import { Badge } from '../../atoms/Badge/Badge'
import { Button } from '../../atoms/Button/Button'
import { Card, CardHeader } from '../../atoms/Card/Card'
import { formatBytes } from '../../lib/format'

export interface AttachmentItem {
  id: string
  filename: string
  size: number
  mimeType: string
  href?: string
}

export interface AttachmentsPanelProps {
  attachments: AttachmentItem[]
  onUpload?: (files: FileList) => void
  onRemove?: (id: string) => void
  disabled?: boolean
  disabledReason?: string
}

export function AttachmentsPanel({ attachments, onUpload, onRemove, disabled, disabledReason }: AttachmentsPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <Card>
      <CardHeader
        title="Attachments"
        description="Images and files linked to this note."
        action={disabled && disabledReason ? <Badge tone="warning">{disabledReason}</Badge> : undefined}
      />
      {attachments.length > 0 ? (
        <ul className="mb-4 divide-y divide-ink-100">
          {attachments.map((file) => (
            <li key={file.id} className="flex items-center gap-3 py-2.5">
              <span className="flex size-9 items-center justify-center rounded-lg bg-ink-50 text-ink-500">
                {file.mimeType.startsWith('image/') ? <ImageIcon className="size-4" /> : <FileText className="size-4" />}
              </span>
              <div className="min-w-0 flex-1">
                {file.href ? (
                  <a href={file.href} className="block truncate text-sm font-medium text-ink-900 hover:text-brand-700">
                    {file.filename}
                  </a>
                ) : (
                  <p className="truncate text-sm font-medium text-ink-900">{file.filename}</p>
                )}
                <p className="text-xs text-ink-400">{formatBytes(file.size)}</p>
              </div>
              {onRemove && (
                <button
                  type="button"
                  onClick={() => onRemove(file.id)}
                  disabled={disabled}
                  aria-label={`Remove ${file.filename}`}
                  className="rounded-lg p-1.5 text-ink-400 hover:bg-rose-100 hover:text-rose-700 disabled:opacity-40"
                >
                  <Trash2 className="size-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-4 text-sm text-ink-400">No attachments yet.</p>
      )}
      <input
        ref={inputRef}
        type="file"
        multiple
        hidden
        onChange={(event) => {
          if (event.target.files?.length) onUpload?.(event.target.files)
          event.target.value = ''
        }}
      />
      <Button
        variant="secondary"
        size="sm"
        disabled={disabled}
        leadingIcon={<Upload className="size-4" />}
        onClick={() => inputRef.current?.click()}
      >
        Upload file
      </Button>
    </Card>
  )
}

'use client'

import { Badge, Button, Card, CardHeader, Input, PageHeader } from '@notes/ui'
import { Download, KeyRound, Upload } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'

type Notice = { tone: 'success' | 'danger'; text: string } | null

const MIN_PASSPHRASE = 12

/** Reads the file through FileReader so a large backup never has to be stringified by hand. */
function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? '').split(',')[1] ?? '')
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the file'))
    reader.readAsDataURL(file)
  })
}

export default function BackupPage() {
  const [exportPassphrase, setExportPassphrase] = useState('')
  const [importPassphrase, setImportPassphrase] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState<'export' | 'import' | null>(null)
  const [exportNotice, setExportNotice] = useState<Notice>(null)
  const [importNotice, setImportNotice] = useState<Notice>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  async function handleExport(event: FormEvent) {
    event.preventDefault()
    setBusy('export')
    setExportNotice(null)
    try {
      const response = await fetch('/api/backup/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passphrase: exportPassphrase }),
      })
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string }
        throw new Error(body.error ?? 'Export failed')
      }

      const url = URL.createObjectURL(await response.blob())
      const link = document.createElement('a')
      link.href = url
      link.download = `notevault-${new Date().toISOString().slice(0, 10)}.nvb`
      link.click()
      URL.revokeObjectURL(url)

      setExportPassphrase('')
      setExportNotice({
        tone: 'success',
        text: 'Backup downloaded. Keep the passphrase somewhere safe: without it this file cannot be restored.',
      })
    } catch (error) {
      setExportNotice({ tone: 'danger', text: (error as Error).message })
    } finally {
      setBusy(null)
    }
  }

  async function handleImport(event: FormEvent) {
    event.preventDefault()
    if (!file) return
    setBusy('import')
    setImportNotice(null)
    try {
      const response = await fetch('/api/backup/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passphrase: importPassphrase, file: await readAsBase64(file) }),
      })
      const body = (await response.json().catch(() => ({}))) as {
        error?: string
        notes?: number
        attachments?: number
      }
      if (!response.ok) throw new Error(body.error ?? 'Import failed')

      setImportPassphrase('')
      setFile(null)
      if (fileInput.current) fileInput.current.value = ''
      setImportNotice({
        tone: 'success',
        text: `Restored ${body.notes ?? 0} notes and ${body.attachments ?? 0} attachments.`,
      })
    } catch (error) {
      setImportNotice({ tone: 'danger', text: (error as Error).message })
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Backup"
        title="Backup & restore"
        description="Export all notes into a protected backup file and import it again later."
      />
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader
            title="Export vault"
            description="Download every note and attachment as a single protected file."
            action={<Badge tone="success">Encrypted</Badge>}
          />
          <form className="flex flex-col gap-4" onSubmit={handleExport}>
            <Input
              name="export-passphrase"
              type="password"
              autoComplete="new-password"
              label="Backup passphrase"
              hint={`At least ${MIN_PASSPHRASE} characters. You need this passphrase to restore the backup.`}
              icon={<KeyRound className="size-4" />}
              value={exportPassphrase}
              onChange={(event) => setExportPassphrase(event.target.value)}
            />
            <Button
              type="submit"
              className="self-start"
              leadingIcon={<Download className="size-4" />}
              loading={busy === 'export'}
              disabled={busy !== null || exportPassphrase.length < MIN_PASSPHRASE}
            >
              Export backup
            </Button>
            {exportNotice && <NoticeLine notice={exportNotice} />}
          </form>
        </Card>

        <Card>
          <CardHeader
            title="Restore vault"
            description="Import a backup file created with the export above. Existing notes are kept."
            action={<Badge tone="neutral">Additive</Badge>}
          />
          <form className="flex flex-col gap-4" onSubmit={handleImport}>
            <label className="flex h-24 cursor-pointer items-center justify-center rounded-xl border-2 border-dashed border-ink-200 px-4 text-center text-sm text-ink-400 hover:border-brand-300">
              <input
                ref={fileInput}
                type="file"
                name="backup-file"
                accept=".nvb,application/octet-stream"
                className="sr-only"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
              {file ? file.name : 'Choose a backup file (.nvb)'}
            </label>
            <Input
              name="import-passphrase"
              type="password"
              autoComplete="new-password"
              label="Backup passphrase"
              icon={<KeyRound className="size-4" />}
              value={importPassphrase}
              onChange={(event) => setImportPassphrase(event.target.value)}
            />
            <Button
              type="submit"
              variant="secondary"
              className="self-start"
              leadingIcon={<Upload className="size-4" />}
              loading={busy === 'import'}
              disabled={busy !== null || !file || importPassphrase.length < MIN_PASSPHRASE}
            >
              Import backup
            </Button>
            {importNotice && <NoticeLine notice={importNotice} />}
          </form>
        </Card>
      </div>
    </>
  )
}

function NoticeLine({ notice }: { notice: NonNullable<Notice> }) {
  return (
    <p
      role="status"
      className={notice.tone === 'success' ? 'text-sm text-mint-700' : 'text-sm text-rose-700'}
    >
      {notice.text}
    </p>
  )
}

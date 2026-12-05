import { buttonClasses } from '@notes/ui'
import { Archive, ArrowRight, LockKeyhole, NotebookPen, Paperclip, Share2 } from 'lucide-react'
import { APP_NAME, APP_TAG } from '@/lib/app-config'

const LOGIN_URL = '/api/auth/login?returnTo=%2Fvault'

const features = [
  { icon: NotebookPen, title: 'Personal vault', text: 'Create, edit and organise notes in a vault that belongs to you.' },
  { icon: Paperclip, title: 'Attachments', text: 'Keep images and documents right next to the notes they belong to.' },
  { icon: Share2, title: 'Sharing', text: 'Share a single note with another user, read-only or editable.' },
  { icon: Archive, title: 'Backups', text: 'Export your whole vault into a protected backup and restore it later.' },
]

export default async function LandingPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams
  return (
    <div className="relative min-h-screen overflow-hidden bg-ink-950 text-white">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[36rem] bg-[radial-gradient(60rem_30rem_at_20%_-10%,rgb(109_82_251/0.45),transparent),radial-gradient(40rem_24rem_at_90%_0%,rgb(31_191_143/0.18),transparent)]" />

      <header className="relative mx-auto flex max-w-6xl items-center gap-3 px-6 py-6">
        <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-700 shadow-pop">
          <LockKeyhole className="size-5" />
        </span>
        <span className="font-display text-lg font-semibold">{APP_NAME}</span>
        <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-ink-300">
          {APP_TAG}
        </span>
        <a href={LOGIN_URL} className="ml-auto text-sm font-medium text-ink-300 hover:text-white">
          Open vault
        </a>
      </header>

      <main className="relative mx-auto max-w-6xl px-6 pb-24 pt-16 lg:pt-28">
        <div className="max-w-3xl">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-white/5 px-3 py-1 text-xs font-medium text-ink-300 ring-1 ring-white/10">
            <span className="size-1.5 rounded-full bg-mint-500" /> Resilience &amp; Security by Design
          </p>
          <h1 className="font-display text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
            Your notes, locked in <span className="bg-gradient-to-r from-brand-300 to-mint-500 bg-clip-text text-transparent">your vault</span>.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-ink-300">
            Write notes, attach files and share exactly what you want with exactly who you want.
          </p>
          {error === 'login_failed' && (
            <p className="mt-6 inline-block rounded-xl bg-rose-500/15 px-4 py-2 text-sm text-rose-200 ring-1 ring-rose-500/30">
              Login failed or was cancelled. Please try again.
            </p>
          )}
          <div className="mt-10 flex flex-wrap gap-3">
            <a href={LOGIN_URL} className={buttonClasses({ size: 'lg' })}>
              Sign in with Keycloak <ArrowRight className="size-4" />
            </a>
          </div>
        </div>

        <section className="mt-24 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-card bg-white/[0.04] p-6 ring-1 ring-white/10">
              <span className="flex size-10 items-center justify-center rounded-xl bg-brand-500/15 text-brand-300">
                <Icon className="size-5" />
              </span>
              <h2 className="mt-4 font-display text-base font-semibold">{title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-400">{text}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  )
}

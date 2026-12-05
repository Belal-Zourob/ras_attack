'use client'

import { cn } from '@notes/ui'
import { useEditorState, type Editor } from '@tiptap/react'
import { Check, Search } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { api, type HelpArticle } from '@/lib/api'
import { editorCommands, formatShortcut, searchCommands, styleCommands, type EditorCommand } from './commands'

type Tab = 'home' | 'help'
type CommandState = Record<string, { active: boolean; enabled: boolean }>

const toolbarGroups = [
  ['undo', 'redo'],
  ['bold', 'italic', 'underline', 'strike', 'code'],
  ['bulletList', 'orderedList'],
  ['alignLeft', 'alignCenter', 'alignRight', 'alignJustify'],
  ['horizontalRule', 'clearFormatting'],
].map((ids) => ids.map((id) => editorCommands.find((command) => command.id === id)!))

/** Most specific style first: a paragraph inside a quote should show as "Quote". */
const styleOrder = ['heading1', 'heading2', 'heading3', 'codeBlock', 'blockquote']

export function EditorRibbon({ editor, isMac }: { editor: Editor | null; isMac: boolean }) {
  const [tab, setTab] = useState<Tab>('home')
  const searchRef = useRef<HTMLInputElement>(null)

  const state = useEditorState({
    editor,
    selector: ({ editor }): CommandState =>
      Object.fromEntries(
        editorCommands.map((command) => [
          command.id,
          {
            active: editor ? (command.isActive?.(editor) ?? false) : false,
            enabled: editor ? (command.isEnabled?.(editor) ?? true) : false,
          },
        ]),
      ),
  })

  // Alt+Q opens the Help tab, like "Tell me what you want to do" in Word.
  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.altKey && !event.ctrlKey && !event.metaKey && event.code === 'KeyQ') {
        event.preventDefault()
        setTab('help')
        requestAnimationFrame(() => searchRef.current?.focus())
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  function run(command: EditorCommand) {
    if (!editor || !state?.[command.id]?.enabled) return false
    command.run(editor)
    return true
  }

  const currentStyle = styleOrder.find((id) => state?.[id]?.active) ?? 'paragraph'
  const shortcut = (command: EditorCommand) =>
    command.shortcut ? ` (${formatShortcut(command.shortcut, isMac)})` : ''

  return (
    <div className="sticky top-0 z-10 rounded-t-card border-b border-ink-100 bg-white/95 backdrop-blur">
      <div role="tablist" aria-label="Editor ribbon" className="flex items-center gap-1 px-4 pt-2">
        <RibbonTab selected={tab === 'home'} onSelect={() => setTab('home')}>
          Home
        </RibbonTab>
        <RibbonTab
          selected={tab === 'help'}
          onSelect={() => {
            setTab('help')
            requestAnimationFrame(() => searchRef.current?.focus())
          }}
        >
          Help
        </RibbonTab>
        <span className="ml-auto hidden text-xs text-ink-400 sm:inline">
          Tip: press {isMac ? '⌥Q' : 'Alt+Q'} to search for a command
        </span>
      </div>

      {tab === 'home' ? (
        <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-1 px-3 py-2">
          <ToolbarGroup>
            {toolbarGroups[0].map((command) => (
              <ToolbarButton key={command.id} command={command} state={state} title={command.label + shortcut(command)} onRun={run} />
            ))}
          </ToolbarGroup>
          <ToolbarGroup>
            <select
              aria-label="Text style"
              value={currentStyle}
              disabled={!editor}
              onChange={(event) => run(styleCommands.find((command) => command.id === event.target.value)!)}
              className="h-8 rounded-lg bg-ink-50 px-2 text-sm font-medium text-ink-800 ring-1 ring-inset ring-ink-200 hover:bg-ink-100 focus-visible:outline-2 focus-visible:outline-brand-500 disabled:opacity-50"
            >
              {styleCommands.map((command) => (
                <option key={command.id} value={command.id}>
                  {command.label}
                </option>
              ))}
            </select>
          </ToolbarGroup>
          {toolbarGroups.slice(1).map((group, index) => (
            <ToolbarGroup key={index}>
              {group.map((command) => (
                <ToolbarButton key={command.id} command={command} state={state} title={command.label + shortcut(command)} onRun={run} />
              ))}
            </ToolbarGroup>
          ))}
        </div>
      ) : (
        <CommandSearch
          inputRef={searchRef}
          state={state}
          isMac={isMac}
          onRun={(command) => {
            if (run(command)) setTab('home')
          }}
          onClose={() => {
            setTab('home')
            editor?.commands.focus()
          }}
        />
      )}
    </div>
  )
}

function RibbonTab({ selected, onSelect, children }: { selected: boolean; onSelect: () => void; children: string }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onSelect}
      className={cn(
        'rounded-t-lg border-b-2 px-3 py-1.5 text-sm font-semibold transition-colors',
        selected ? 'border-brand-600 text-brand-700' : 'border-transparent text-ink-500 hover:text-ink-900',
      )}
    >
      {children}
    </button>
  )
}

function ToolbarGroup({ children }: { children: ReactNode }) {
  return <div className="flex items-center gap-0.5 border-r border-ink-100 pr-1.5 last:border-r-0">{children}</div>
}

function ToolbarButton({
  command,
  state,
  title,
  onRun,
}: {
  command: EditorCommand
  state: CommandState | null
  title: string
  onRun: (command: EditorCommand) => void
}) {
  const Icon = command.icon
  const { active = false, enabled = false } = state?.[command.id] ?? {}
  return (
    <button
      type="button"
      title={title}
      aria-label={command.label}
      aria-pressed={command.isActive ? active : undefined}
      disabled={!enabled}
      // Keep the editor's selection: don't move focus to the button.
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => onRun(command)}
      className={cn(
        'inline-flex size-8 items-center justify-center rounded-lg text-ink-700 transition-colors',
        'hover:bg-ink-100 focus-visible:outline-2 focus-visible:outline-brand-500 disabled:pointer-events-none disabled:opacity-40',
        active && 'bg-brand-100 text-brand-700 hover:bg-brand-100',
      )}
    >
      <Icon className="size-4" />
    </button>
  )
}

function CommandSearch({
  inputRef,
  state,
  isMac,
  onRun,
  onClose,
}: {
  inputRef: RefObject<HTMLInputElement | null>
  state: CommandState | null
  isMac: boolean
  onRun: (command: EditorCommand) => void
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const [highlighted, setHighlighted] = useState(0)
  const [help, setHelp] = useState<HelpArticle[]>([])
  const listId = useId()
  const results = searchCommands(query)

  useEffect(() => setHighlighted(0), [query])

  useEffect(() => {
    const term = query.trim()
    if (!term) {
      setHelp([])
      return
    }
    let cancelled = false
    const timer = setTimeout(() => {
      api
        .searchHelp(term)
        .then((articles) => {
          if (!cancelled) setHelp(articles)
        })
        .catch(() => {
          if (!cancelled) setHelp([])
        })
    }, 200)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query])

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setHighlighted((index) => Math.min(index + 1, results.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setHighlighted((index) => Math.max(index - 1, 0))
    } else if (event.key === 'Enter' && results[highlighted]) {
      event.preventDefault()
      onRun(results[highlighted])
    } else if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
    }
  }

  return (
    <div className="px-4 py-3">
      <label className="flex items-center gap-2 rounded-xl bg-ink-50 px-3 ring-1 ring-inset ring-ink-200 focus-within:ring-2 focus-within:ring-brand-500">
        <Search className="size-4 shrink-0 text-ink-400" />
        <input
          ref={inputRef}
          role="combobox"
          aria-label="Search commands"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={results[highlighted] ? `${listId}-${results[highlighted].id}` : undefined}
          placeholder='Tell me what you want to do, e.g. "bold" or "vet"'
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onKeyDown}
          className="h-10 w-full bg-transparent text-sm text-ink-900 placeholder:text-ink-400 focus:outline-none"
        />
      </label>

      {results.length === 0 ? (
        <p className="px-1 pt-3 text-sm text-ink-500">No commands match &ldquo;{query}&rdquo;.</p>
      ) : (
        <ul id={listId} role="listbox" aria-label="Commands" className="mt-2 max-h-72 overflow-y-auto">
          {results.map((command, index) => {
            const Icon = command.icon
            const { active = false, enabled = false } = state?.[command.id] ?? {}
            return (
              <li
                key={command.id}
                id={`${listId}-${command.id}`}
                role="option"
                aria-selected={index === highlighted}
                aria-disabled={!enabled}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setHighlighted(index)}
                onClick={() => onRun(command)}
                className={cn(
                  'flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2',
                  index === highlighted && 'bg-brand-50',
                  !enabled && 'cursor-not-allowed opacity-40',
                )}
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white text-ink-700 ring-1 ring-ink-100">
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-ink-900">{command.label}</span>
                  <span className="block truncate text-xs text-ink-500">{command.description}</span>
                </span>
                {active && <Check aria-label="On" className="size-4 shrink-0 text-brand-600" />}
                {command.shortcut && (
                  <kbd className="shrink-0 rounded-md bg-ink-100 px-1.5 py-0.5 font-sans text-xs text-ink-500">
                    {formatShortcut(command.shortcut, isMac)}
                  </kbd>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {help.length > 0 && (
        <div className="mt-3 border-t border-ink-100 pt-3">
          <p className="px-1 pb-2 text-xs font-semibold uppercase tracking-wide text-ink-400">Help</p>
          <ul className="space-y-1">
            {help.map((article) => (
              <li key={article.id} className="rounded-lg px-2 py-1.5">
                <span className="block text-sm font-medium text-ink-900">{article.title}</span>
                <span className="mt-0.5 block text-sm text-ink-500">{article.body}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

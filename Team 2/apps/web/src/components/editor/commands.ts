import type { Editor } from '@tiptap/react'
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  type LucideIcon,
  Minus,
  Pilcrow,
  Quote,
  Redo2,
  RemoveFormatting,
  SquareCode,
  Strikethrough,
  Underline,
  Undo2,
} from 'lucide-react'

export type CommandGroup = 'history' | 'style' | 'format' | 'list' | 'align' | 'insert'

export interface EditorCommand {
  id: string
  label: string
  description: string
  group: CommandGroup
  icon: LucideIcon
  /** Extra search terms (Dutch and English) for the Help tab. */
  keywords: string[]
  /** Shortcut in TipTap notation, e.g. `Mod-b`. */
  shortcut?: string
  run: (editor: Editor) => void
  isActive?: (editor: Editor) => boolean
  isEnabled?: (editor: Editor) => boolean
}

const focus = (editor: Editor) => editor.chain().focus()

// Styles replace the current block style (like Word's style gallery) instead of toggling it.

export const editorCommands: EditorCommand[] = [
  {
    id: 'undo',
    label: 'Undo',
    description: 'Undo the last change',
    group: 'history',
    icon: Undo2,
    keywords: ['ongedaan maken', 'terug', 'herstel'],
    shortcut: 'Mod-z',
    run: (editor) => focus(editor).undo().run(),
    isEnabled: (editor) => editor.can().undo(),
  },
  {
    id: 'redo',
    label: 'Redo',
    description: 'Redo the last undone change',
    group: 'history',
    icon: Redo2,
    keywords: ['opnieuw', 'herhalen', 'opnieuw uitvoeren'],
    shortcut: 'Mod-Shift-z',
    run: (editor) => focus(editor).redo().run(),
    isEnabled: (editor) => editor.can().redo(),
  },
  {
    id: 'paragraph',
    label: 'Normal text',
    description: 'Use the default body text style',
    group: 'style',
    icon: Pilcrow,
    keywords: ['normaal', 'standaard', 'gewone tekst', 'alinea', 'paragraaf', 'body', 'stijl'],
    shortcut: 'Mod-Alt-0',
    run: (editor) => focus(editor).clearNodes().run(),
    isActive: (editor) => editor.isActive('paragraph'),
  },
  {
    id: 'heading1',
    label: 'Heading 1',
    description: 'Large section title',
    group: 'style',
    icon: Heading1,
    keywords: ['kop 1', 'titel', 'hoofding', 'kopje', 'header', 'stijl'],
    shortcut: 'Mod-Alt-1',
    run: (editor) => focus(editor).clearNodes().setHeading({ level: 1 }).run(),
    isActive: (editor) => editor.isActive('heading', { level: 1 }),
  },
  {
    id: 'heading2',
    label: 'Heading 2',
    description: 'Medium section title',
    group: 'style',
    icon: Heading2,
    keywords: ['kop 2', 'ondertitel', 'hoofding', 'kopje', 'header', 'stijl'],
    shortcut: 'Mod-Alt-2',
    run: (editor) => focus(editor).clearNodes().setHeading({ level: 2 }).run(),
    isActive: (editor) => editor.isActive('heading', { level: 2 }),
  },
  {
    id: 'heading3',
    label: 'Heading 3',
    description: 'Small section title',
    group: 'style',
    icon: Heading3,
    keywords: ['kop 3', 'tussentitel', 'hoofding', 'kopje', 'header', 'stijl'],
    shortcut: 'Mod-Alt-3',
    run: (editor) => focus(editor).clearNodes().setHeading({ level: 3 }).run(),
    isActive: (editor) => editor.isActive('heading', { level: 3 }),
  },
  {
    id: 'blockquote',
    label: 'Quote',
    description: 'Format the paragraph as a quotation',
    group: 'style',
    icon: Quote,
    keywords: ['citaat', 'aanhaling', 'quote', 'blockquote', 'stijl'],
    shortcut: 'Mod-Shift-b',
    run: (editor) => focus(editor).clearNodes().setBlockquote().run(),
    isActive: (editor) => editor.isActive('blockquote'),
  },
  {
    id: 'codeBlock',
    label: 'Code block',
    description: 'Monospaced block for code snippets',
    group: 'style',
    icon: SquareCode,
    keywords: ['codeblok', 'broncode', 'programmeren', 'monospace', 'stijl'],
    shortcut: 'Mod-Alt-c',
    run: (editor) => focus(editor).clearNodes().setCodeBlock().run(),
    isActive: (editor) => editor.isActive('codeBlock'),
  },
  {
    id: 'bold',
    label: 'Bold',
    description: 'Make the selected text bold',
    group: 'format',
    icon: Bold,
    keywords: ['vet', 'dik', 'vetgedrukt', 'zwaar', 'strong'],
    shortcut: 'Mod-b',
    run: (editor) => focus(editor).toggleBold().run(),
    isActive: (editor) => editor.isActive('bold'),
  },
  {
    id: 'italic',
    label: 'Italic',
    description: 'Make the selected text italic',
    group: 'format',
    icon: Italic,
    keywords: ['cursief', 'schuin', 'schuingedrukt', 'emphasis'],
    shortcut: 'Mod-i',
    run: (editor) => focus(editor).toggleItalic().run(),
    isActive: (editor) => editor.isActive('italic'),
  },
  {
    id: 'underline',
    label: 'Underline',
    description: 'Underline the selected text',
    group: 'format',
    icon: Underline,
    keywords: ['onderstrepen', 'onderlijnen', 'onderstreept', 'onderlijnd'],
    shortcut: 'Mod-u',
    run: (editor) => focus(editor).toggleUnderline().run(),
    isActive: (editor) => editor.isActive('underline'),
  },
  {
    id: 'strike',
    label: 'Strikethrough',
    description: 'Draw a line through the selected text',
    group: 'format',
    icon: Strikethrough,
    keywords: ['doorhalen', 'doorstrepen', 'doorgehaald', 'schrappen', 'strike'],
    shortcut: 'Mod-Shift-s',
    run: (editor) => focus(editor).toggleStrike().run(),
    isActive: (editor) => editor.isActive('strike'),
  },
  {
    id: 'code',
    label: 'Inline code',
    description: 'Show the selected text in a monospaced font',
    group: 'format',
    icon: Code,
    keywords: ['code', 'monospace', 'vaste breedte'],
    shortcut: 'Mod-e',
    run: (editor) => focus(editor).toggleCode().run(),
    isActive: (editor) => editor.isActive('code'),
  },
  {
    id: 'bulletList',
    label: 'Bulleted list',
    description: 'Start a list with bullets',
    group: 'list',
    icon: List,
    keywords: ['opsomming', 'opsommingstekens', 'lijst', 'bolletjes', 'bullets'],
    shortcut: 'Mod-Shift-8',
    run: (editor) => focus(editor).toggleBulletList().run(),
    isActive: (editor) => editor.isActive('bulletList'),
  },
  {
    id: 'orderedList',
    label: 'Numbered list',
    description: 'Start a numbered list',
    group: 'list',
    icon: ListOrdered,
    keywords: ['nummering', 'genummerde lijst', 'lijst', 'nummers', 'ordered'],
    shortcut: 'Mod-Shift-7',
    run: (editor) => focus(editor).toggleOrderedList().run(),
    isActive: (editor) => editor.isActive('orderedList'),
  },
  {
    id: 'alignLeft',
    label: 'Align left',
    description: 'Align the paragraph to the left margin',
    group: 'align',
    icon: AlignLeft,
    keywords: ['links uitlijnen', 'uitlijning', 'links'],
    shortcut: 'Mod-Shift-l',
    run: (editor) => focus(editor).setTextAlign('left').run(),
    isActive: (editor) => editor.isActive({ textAlign: 'left' }),
  },
  {
    id: 'alignCenter',
    label: 'Center',
    description: 'Center the paragraph',
    group: 'align',
    icon: AlignCenter,
    keywords: ['centreren', 'midden', 'gecentreerd', 'uitlijning', 'center'],
    shortcut: 'Mod-Shift-e',
    run: (editor) => focus(editor).setTextAlign('center').run(),
    isActive: (editor) => editor.isActive({ textAlign: 'center' }),
  },
  {
    id: 'alignRight',
    label: 'Align right',
    description: 'Align the paragraph to the right margin',
    group: 'align',
    icon: AlignRight,
    keywords: ['rechts uitlijnen', 'uitlijning', 'rechts'],
    shortcut: 'Mod-Shift-r',
    run: (editor) => focus(editor).setTextAlign('right').run(),
    isActive: (editor) => editor.isActive({ textAlign: 'right' }),
  },
  {
    id: 'alignJustify',
    label: 'Justify',
    description: 'Spread the text evenly between both margins',
    group: 'align',
    icon: AlignJustify,
    keywords: ['uitvullen', 'uitgevuld', 'uitlijning', 'justify'],
    shortcut: 'Mod-Shift-j',
    run: (editor) => focus(editor).setTextAlign('justify').run(),
    isActive: (editor) => editor.isActive({ textAlign: 'justify' }),
  },
  {
    id: 'horizontalRule',
    label: 'Horizontal line',
    description: 'Insert a dividing line',
    group: 'insert',
    icon: Minus,
    keywords: ['horizontale lijn', 'scheidingslijn', 'streep', 'divider', 'invoegen'],
    run: (editor) => focus(editor).setHorizontalRule().run(),
  },
  {
    id: 'clearFormatting',
    label: 'Clear formatting',
    description: 'Remove all styling from the selection',
    group: 'insert',
    icon: RemoveFormatting,
    keywords: ['opmaak wissen', 'opmaak verwijderen', 'reset', 'stijl wissen', 'clear'],
    run: (editor) => focus(editor).unsetAllMarks().clearNodes().unsetTextAlign().run(),
  },
]

export const styleCommands = editorCommands.filter((command) => command.group === 'style')

const normalise = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()

/** Commands matching a free-text query, best matches first. Every word of the query must match. */
export function searchCommands(query: string) {
  const words = normalise(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return editorCommands

  const scored = editorCommands.flatMap((command, index) => {
    const label = normalise(command.label)
    const terms = [label, ...command.keywords.map(normalise), normalise(command.description)]
    if (!words.every((word) => terms.some((term) => term.includes(word)))) return []

    const phrase = words.join(' ')
    const score = label.startsWith(phrase)
      ? 0
      : command.keywords.some((keyword) => normalise(keyword).startsWith(phrase))
        ? 1
        : 2
    return [{ command, score, index }]
  })

  return scored.sort((a, b) => a.score - b.score || a.index - b.index).map(({ command }) => command)
}

/** Human-readable shortcut, e.g. `Mod-Shift-z` becomes `⌘⇧Z` on macOS and `Ctrl+Shift+Z` elsewhere. */
export function formatShortcut(shortcut: string, isMac: boolean) {
  const parts = shortcut.split('-').map((part) => {
    if (part === 'Mod') return isMac ? '⌘' : 'Ctrl'
    if (part === 'Shift') return isMac ? '⇧' : 'Shift'
    if (part === 'Alt') return isMac ? '⌥' : 'Alt'
    return part.toUpperCase()
  })
  return parts.join(isMac ? '' : '+')
}

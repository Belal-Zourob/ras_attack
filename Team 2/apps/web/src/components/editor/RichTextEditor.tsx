'use client'

import { cn } from '@notes/ui'
import TextAlign from '@tiptap/extension-text-align'
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { toEditorHtml } from '@/lib/note-content'
import { EditorRibbon } from './EditorRibbon'

const serialise = (editor: Editor) => (editor.isEmpty ? '' : editor.getHTML())

export interface RichTextEditorProps {
  initialContent: string
  placeholder?: string
  onChange: (html: string) => void
  /** Called once with the content as the editor normalised it, so callers can use it as a clean baseline. */
  onReady?: (html: string) => void
  /** Rendered between the ribbon and the content, e.g. the title field. */
  header?: ReactNode
  className?: string
  /** When false the content is read-only and the ribbon is hidden. */
  editable?: boolean
}

export function RichTextEditor({
  initialContent,
  placeholder,
  onChange,
  onReady,
  header,
  className,
  editable = true,
}: RichTextEditorProps) {
  const callbacks = useRef({ onChange, onReady })
  callbacks.current = { onChange, onReady }

  const editor = useEditor({
    immediatelyRender: false,
    editable,
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: false }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
    ],
    content: toEditorHtml(initialContent),
    editorProps: {
      attributes: {
        'aria-label': 'Content',
        'aria-multiline': 'true',
        role: 'textbox',
        class: 'note-content min-h-[18rem] focus:outline-none',
      },
    },
    onCreate: ({ editor }) => callbacks.current.onReady?.(serialise(editor)),
    onUpdate: ({ editor }) => callbacks.current.onChange(serialise(editor)),
  })

  const isEmpty = useEditorState({ editor, selector: ({ editor }) => editor?.isEmpty ?? true })

  const [isMac, setIsMac] = useState(false)
  useEffect(() => setIsMac(/Mac|iPhone|iPad/.test(navigator.platform)), [])

  return (
    <div className={cn('flex flex-col', className)}>
      {editable && <EditorRibbon editor={editor} isMac={isMac} />}
      <div className="flex flex-1 flex-col gap-4 px-8 pb-8 pt-6">
        {header}
        <div className="relative flex-1">
          {isEmpty && placeholder && (
            <p aria-hidden className="pointer-events-none absolute inset-x-0 top-0 text-[15px] leading-7 text-ink-300">
              {placeholder}
            </p>
          )}
          <EditorContent editor={editor} />
        </div>
      </div>
    </div>
  )
}

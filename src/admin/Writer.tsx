import { Editor, EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Markdown } from '@tiptap/markdown'
import { Bold, Italic, Heading2, List, Quote, Undo2, Redo2 } from 'lucide-react'
import { useEffect } from 'react'
import type { Story, Tree } from '../model'
import { writerText as text } from '../locales/nl/admin'
import { Field } from './fields'
import { Placements } from './Placements'
import { Article } from '../Article'
import * as t from '../locales/index.ts'

const extensions = () => [
  StarterKit.configure({ link: false, heading: { levels: [2] }, underline: false }),
  Markdown,
]

export function sanitizeMarkdown(markdown: string) {
  const editor = new Editor({ extensions: extensions(), content: markdown, contentType: 'markdown' })
  try {
    return editor.getMarkdown()
  } finally {
    editor.destroy()
  }
}

function plainDocument(contents: string) {
  return {
    type: 'doc',
    content: contents
      .replace(/\r\n?/g, '\n')
      .split(/\n(?:[ \t]*\n)+/)
      .map((part) => {
        const lines = part
          .split('\n')
          .flatMap((line, index) => [
            ...(index ? [{ type: 'hardBreak' }] : []),
            ...(line ? [{ type: 'text', text: line }] : []),
          ])
        return { type: 'paragraph', content: lines }
      }),
  }
}

export default function Writer({
  story,
  tree,
  change,
  disabled,
}: {
  story: Story
  tree: Tree
  change: (patch: Partial<Story>) => void
  disabled: boolean
}) {
  const editor = useEditor({
    extensions: extensions(),
    content: story.format === 'markdown' ? story.text : plainDocument(story.text),
    contentType: story.format === 'markdown' ? 'markdown' : 'json',
    editable: !disabled,
    editorProps: {
      attributes: { 'aria-label': t.admin.writer.textLabel, role: 'textbox', 'aria-multiline': 'true' },
    },
    onUpdate: ({ editor }) => change({ text: editor.getMarkdown(), format: 'markdown' }),
    shouldRerenderOnTransaction: true,
  })
  useEffect(() => {
    editor?.setEditable(!disabled, false)
  }, [editor, disabled])
  if (!editor) return null
  const tools = [
    [text.bold, Bold, 'bold', () => editor.chain().focus().toggleBold().run(), true],
    [text.italic, Italic, 'italic', () => editor.chain().focus().toggleItalic().run(), true],
    [text.heading, Heading2, 'heading', () => editor.chain().focus().toggleHeading({ level: 2 }).run(), true],
    [text.list, List, 'bulletList', () => editor.chain().focus().toggleBulletList().run(), true],
    [text.quote, Quote, 'blockquote', () => editor.chain().focus().toggleBlockquote().run(), true],
    [text.undo, Undo2, '', () => editor.chain().focus().undo().run(), editor.can().undo()],
    [text.redo, Redo2, '', () => editor.chain().focus().redo().run(), editor.can().redo()],
  ] as const
  return (
    <>
      <div className="ad-grid">
        <Field
          label={t.admin.writer.category}
          placeholder={t.admin.writer.categoryPlaceholder}
          value={story.category}
          maxLength={120}
          onChange={(category) => change({ category })}
        />
        <label className="ad-field">
          {t.admin.writer.date}
          <input type="date" value={story.date ?? ''} onChange={(e) => change({ date: e.target.value })} />
        </label>
      </div>
      <div className="writer">
        <div
          className="ad-tools"
          role="toolbar"
          aria-label={text.toolbar}
          onKeyDown={(event) => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
            const buttons = [
              ...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'),
            ]
            const current = buttons.findIndex((button) => button === event.target)
            if (current < 0) return
            event.preventDefault()
            const target =
              event.key === 'Home'
                ? 0
                : event.key === 'End'
                  ? buttons.length - 1
                  : (current + (event.key === 'ArrowLeft' ? -1 : 1) + buttons.length) % buttons.length
            buttons[target].focus()
          }}
        >
          {tools.map(([title, Icon, key, run, enabled]) => (
            <button
              type="button"
              className="btn"
              aria-pressed={key ? editor.isActive(key) : undefined}
              key={title}
              title={title}
              onClick={run}
              disabled={disabled || !enabled}
            >
              <Icon size={17} />
              {title}
            </button>
          ))}
        </div>
        <EditorContent editor={editor} />
      </div>
      <Placements story={story} tree={tree} disabled={disabled} change={change} />
      <details>
        <summary>{t.admin.writer.preview}</summary>
        <Article story={story} tree={tree} />
      </details>
    </>
  )
}

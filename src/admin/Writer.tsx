import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Markdown } from '@tiptap/markdown'
import { Bold, Italic, Heading2, List, Quote, Undo2, Redo2 } from 'lucide-react'
import type { Story } from '../model'
import { Field } from './fields'
import { Article } from '../Article'
import { t } from '../locale/index.ts'

export default function Writer({ story, change }: { story: Story; change: (patch: Partial<Story>) => void }) {
  const editor = useEditor({
    extensions: [StarterKit.configure({ link: false, heading: { levels: [2] }, underline: false }), Markdown],
    content: story.text,
    contentType: 'markdown',
    editorProps: {
      attributes: { 'aria-label': t.admin.writer.textLabel, role: 'textbox', 'aria-multiline': 'true' },
    },
    onUpdate: ({ editor }) => change({ text: editor.getMarkdown(), format: 'markdown' }),
    shouldRerenderOnTransaction: true,
  })
  if (!editor) return null
  const tools = [
    [t.admin.writer.bold, Bold, 'bold', () => editor.chain().focus().toggleBold().run()],
    [t.admin.writer.italic, Italic, 'italic', () => editor.chain().focus().toggleItalic().run()],
    [
      t.admin.writer.heading,
      Heading2,
      'heading',
      () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    ],
    [t.admin.writer.list, List, 'bulletList', () => editor.chain().focus().toggleBulletList().run()],
    [t.admin.writer.quote, Quote, 'blockquote', () => editor.chain().focus().toggleBlockquote().run()],
    [t.admin.writer.undo, Undo2, '', () => editor.chain().focus().undo().run()],
    [t.admin.writer.redo, Redo2, '', () => editor.chain().focus().redo().run()],
  ] as const
  return (
    <>
      <div className="ad-grid">
        <Field
          label={t.admin.writer.category}
          placeholder={t.admin.writer.categoryPlaceholder}
          value={story.category}
          onChange={(category) => change({ category })}
        />
        <label className="ad-field">
          {t.admin.writer.date}
          <input type="date" value={story.date ?? ''} onChange={(e) => change({ date: e.target.value })} />
        </label>
      </div>
      <div className="writer">
        <div className="ad-tools" role="group" aria-label={t.admin.writer.toolbar}>
          {tools.map(([title, Icon, key, run]) => (
            <button
              type="button"
              className="btn"
              aria-pressed={key ? editor.isActive(key) : undefined}
              key={title}
              title={title}
              onClick={run}
            >
              <Icon size={17} />
              {title}
            </button>
          ))}
        </div>
        <EditorContent editor={editor} />
      </div>
      <details>
        <summary>{t.admin.writer.preview}</summary>
        <Article story={story} />
      </details>
    </>
  )
}

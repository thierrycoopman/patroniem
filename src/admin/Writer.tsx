import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Markdown } from '@tiptap/markdown'
import { Bold, Italic, Heading2, List, Quote, Undo2, Redo2 } from 'lucide-react'
import type { Story } from '../model'
import { Field } from './fields'
import { Article } from '../Article'

export default function Writer({ story, change }: { story: Story; change: (patch: Partial<Story>) => void }) {
  const editor = useEditor({
    extensions: [StarterKit.configure({ link: false, heading: { levels: [2] }, underline: false }), Markdown],
    content: story.text,
    contentType: 'markdown',
    editorProps: {
      attributes: { 'aria-label': 'Tekst van het verhaal', role: 'textbox', 'aria-multiline': 'true' },
    },
    onUpdate: ({ editor }) => change({ text: editor.getMarkdown(), format: 'markdown' }),
    shouldRerenderOnTransaction: true,
  })
  if (!editor) return null
  const tools = [
    ['Vet', Bold, 'bold', () => editor.chain().focus().toggleBold().run()],
    ['Cursief', Italic, 'italic', () => editor.chain().focus().toggleItalic().run()],
    ['Tussenkop', Heading2, 'heading', () => editor.chain().focus().toggleHeading({ level: 2 }).run()],
    ['Lijst', List, 'bulletList', () => editor.chain().focus().toggleBulletList().run()],
    ['Citaat', Quote, 'blockquote', () => editor.chain().focus().toggleBlockquote().run()],
    ['Ongedaan maken', Undo2, '', () => editor.chain().focus().undo().run()],
    ['Opnieuw', Redo2, '', () => editor.chain().focus().redo().run()],
  ] as const
  return (
    <>
      <div className="ad-grid">
        <Field
          label="Rubriek (mag leeg blijven)"
          placeholder="Bijvoorbeeld Nieuws of Reünies"
          value={story.category}
          onChange={(category) => change({ category })}
        />
        <label className="ad-field">
          Datum van het verhaal
          <input type="date" value={story.date ?? ''} onChange={(e) => change({ date: e.target.value })} />
        </label>
      </div>
      <div className="writer">
        <div className="ad-tools" role="group" aria-label="Tekst opmaken">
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
        <summary>Voorbeeld: zo lezen bezoekers het verhaal</summary>
        <Article story={story} />
      </details>
    </>
  )
}

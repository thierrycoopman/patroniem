import { lazy, Suspense } from 'react'
import { adminCopy as copy, adminText, editorText as text } from '../locales/nl/admin'
import type { Story, Tree } from '../model'
import { ErrorBoundary } from '../ui/ErrorBoundary'
import { articleFile } from './articleFile'
import { downloadText } from './download'
import { Related } from './Related'

const Writer = lazy(() => import('./Writer'))

export function StoryFields({
  record,
  tree,
  resetKey,
  disabled,
  patch,
  onImportFile,
}: {
  record: Story
  tree: Tree
  resetKey: string
  disabled: boolean
  patch: (change: Partial<Story>) => void
  onImportFile: (file: File) => void
}) {
  return (
    <>
      <ErrorBoundary resetKey={resetKey} fallback={<p role="alert">{text.editorUnavailable}</p>}>
        <Suspense fallback={<p role="status">{adminText.busy}</p>}>
          <Writer tree={tree} key={resetKey} story={record} change={patch} disabled={disabled} />
        </Suspense>
      </ErrorBoundary>
      <details>
        <summary>{copy.articleFile}</summary>
        <p>{copy.articleFileScope}</p>
        <button type="button" className="btn" onClick={() => downloadText('artikel.md', articleFile(record))}>
          {copy.downloadArticle}
        </button>
        <label className="ad-field">
          {copy.importArticle}
          <input
            type="file"
            accept=".md"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) onImportFile(file)
            }}
          />
        </label>
      </details>
      <Related tree={tree} story={record} change={patch} />
    </>
  )
}

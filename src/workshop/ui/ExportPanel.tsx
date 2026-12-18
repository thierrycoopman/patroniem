import { useState } from 'react'
import { Download } from 'lucide-react'
import { formatWorkshopError, workshop } from '../../locales/nl/workshop.ts'
import { formatNumber } from '../../shared/format.ts'
import { isVersion7, type Dataset } from '../codec.ts'
import { convert } from '../export.ts'
import { DiagnosticList } from './DiagnosticList.tsx'
import { download, downloadName } from './download.ts'
import { PrivateCopy } from './PrivateCopy.tsx'

const copy = workshop.export
const targets = ['7.0', '5.5.1'] as const
type Target = (typeof targets)[number]

export function ExportPanel({ tree, filename }: { tree: Dataset; filename: string }) {
  const defaultTarget: Target = isVersion7(tree.version) ? '7.0' : '5.5.1'
  const [choice, setChoice] = useState<{ version: string; target: Target }>()
  const target = choice?.version === tree.version ? choice.target : defaultTarget
  const [prepared, setPrepared] = useState<{ source: Dataset; output: ReturnType<typeof convert> }>()
  const [error, setError] = useState('')
  const result = prepared?.source === tree ? prepared.output : undefined
  function prepare() {
    setError('')
    try {
      setPrepared({ source: tree, output: convert(tree, target) })
    } catch (reason) {
      setPrepared(undefined)
      setError(formatWorkshopError(reason))
    }
  }

  return (
    <>
      <h2>{copy.title}</h2>
      <label>
        {copy.fileVersion}
        <select
          value={target}
          onChange={(event) => {
            setChoice({ version: tree.version, target: event.currentTarget.value as Target })
            setPrepared(undefined)
            setError('')
          }}
        >
          {targets.map((version) => (
            <option value={version} key={version}>
              GEDCOM {version} · UTF-8
            </option>
          ))}
        </select>
      </label>
      <p>{copy.explanation}</p>
      <button type="button" className="btn" onClick={prepare}>
        {copy.prepare}
      </button>
      {error && <p role="alert">{error}</p>}
      {result && (
        <>
          <h3>{workshop.fileSummary(target, tree.people.length)}</h3>
          {result.warnings.size > 0 && (
            <div className="wk-note">
              <p>
                {copy.compatibility} ·{' '}
                {Array.from(result.warnings, ([tag, count]) => tag + ' (' + formatNumber(count) + ')').join(
                  ', ',
                )}
              </p>
              <DiagnosticList entries={result.diagnostics} />
            </div>
          )}
          <PrivateCopy scope={result}>
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                setError('')
                try {
                  download(result.text, downloadName(filename, target))
                } catch (reason) {
                  setError(formatWorkshopError(reason))
                }
              }}
            >
              <Download size={18} />
              {copy.download}
            </button>
          </PrivateCopy>
        </>
      )}
    </>
  )
}

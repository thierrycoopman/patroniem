import { useEffect, useRef, useState } from 'react'
import { FileUp } from 'lucide-react'
import { formatWorkshopError, workshop } from '../../locales/nl/workshop.ts'
import { readFile } from '../browser.ts'
import { parse, type Dataset } from '../codec.ts'

const accept = '.ged,.gedcom,.gdz,.zip'

export function ChooseFile({
  onLoad,
  title,
}: {
  onLoad: (tree: Dataset, name: string) => void
  title: string
}) {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const inFlight = useRef<symbol | undefined>(undefined)
  useEffect(
    () => () => {
      inFlight.current = undefined
    },
    [],
  )

  async function load(file?: File) {
    if (!file || inFlight.current) return
    const request = Symbol()
    inFlight.current = request
    setMessage('')
    setBusy(true)
    try {
      const text = await readFile(file)
      if (inFlight.current === request) onLoad(parse(text), file.name)
    } catch (error) {
      if (inFlight.current === request) setMessage(formatWorkshopError(error))
    } finally {
      if (inFlight.current === request) {
        inFlight.current = undefined
        setBusy(false)
      }
    }
  }

  return (
    <div
      className={'wk-upload' + (dragging ? ' over' : '')}
      onDragOver={(event) => {
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={({ currentTarget, relatedTarget }) => {
        if (!(relatedTarget instanceof Node) || !currentTarget.contains(relatedTarget)) setDragging(false)
      }}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        void load(event.dataTransfer.files[0])
      }}
    >
      <FileUp size={36} strokeWidth={1.5} />
      <h2>{title}</h2>
      <p>{workshop.file.hint}</p>
      <input
        ref={input}
        type="file"
        accept={accept}
        hidden
        aria-label={title}
        onChange={(event) => {
          void load(event.currentTarget.files?.[0])
          event.currentTarget.value = ''
        }}
      />
      <button type="button" className="btn primary" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? workshop.file.reading : workshop.file.choose}
      </button>
      {message && <p role="alert">{message}</p>}
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import * as t from '../locales/index.ts'
import { mediaText as text } from '../locales/nl/admin'
import type { MediaFile } from '../model'
import { isValidMediaKey } from '../shared/urls'
import { updateAt } from './editModel'
import { Field } from './fields'
import { uploadResizedImage } from './imageUpload'
import { imageTypes, mediaLimit, upload } from './media'

async function prepare(file: File): Promise<MediaFile> {
  if (file.size > mediaLimit || ![...imageTypes, 'application/pdf'].includes(file.type))
    throw Error(text.fileLimit)
  if (file.type === 'application/pdf') return { view: await upload(file), caption: '' }
  const view = await uploadResizedImage(file, 1550)
  const original = await upload(file)
  return { original, view, caption: '' }
}

export function Files({
  files = [],
  change,
  loading,
  setLoading,
}: {
  files?: MediaFile[]
  change: (files: MediaFile[]) => void
  loading: boolean
  setLoading: (active: boolean) => void
}) {
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const latestFiles = useRef(files)
  useEffect(() => {
    latestFiles.current = files
  }, [files])
  const running = useRef(false)
  async function select(selected: File[]) {
    if (!selected.length || loading || running.current) return
    running.current = true
    setLoading(true)
    setError('')
    const completed: MediaFile[] = []
    try {
      for (const file of selected) {
        setMessage(text.uploadProgress(file.name))
        completed.push(await prepare(file))
      }
      setMessage(text.filesReady)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : text.decodeFailed)
      setMessage(completed.length ? text.partial : '')
    } finally {
      if (completed.length) change([...latestFiles.current, ...completed])
      running.current = false
      setLoading(false)
    }
  }
  return (
    <fieldset>
      <legend>{t.adminSite.media.filesLegend}</legend>
      <p>{t.adminSite.media.filesIntro}</p>
      {files.map((f, i) => (
        <div className="ad-paired" key={f.view + '-' + (f.original ?? '') + '-' + i}>
          {isValidMediaKey(f.view) && !f.view.endsWith('.pdf') && (
            <img loading="lazy" width="125" src={'/api/media/' + f.view} alt={f.caption} />
          )}
          <Field
            label={t.adminSite.media.caption(i + 1)}
            placeholder={t.adminSite.media.captionPlaceholder}
            value={f.caption}
            onChange={(caption) => change(updateAt(files, i, { caption }))}
          />
          <a href={'/api/media/' + (f.original ?? f.view)} download>
            {f.original ? text.original : text.download}
          </a>
          <button type="button" className="btn" onClick={() => change(files.filter((_, n) => n !== i))}>
            {t.adminSite.media.remove}
          </button>
        </div>
      ))}
      <label className="ad-field">
        {t.adminSite.media.chooseFiles}
        <input
          type="file"
          multiple
          disabled={loading}
          accept="image/png,image/webp,image/jpeg,application/pdf"
          onChange={(e) => {
            void select(Array.from(e.target.files ?? []))
            e.target.value = ''
          }}
        />
      </label>
      <p role="status">{message}</p>
      {error && <p role="alert">{error}</p>}
    </fieldset>
  )
}

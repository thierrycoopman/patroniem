import { useRef, useState } from 'react'
import { mediaText as text } from '../locales/nl/admin'
import { safeImageUrl } from '../shared/urls'
import { imageTypes, resizedImage, upload } from './media'

export function Picture({
  value,
  change,
  loading,
  setLoading,
}: {
  value?: string
  change: (image?: string) => void
  loading: boolean
  setLoading: (active: boolean) => void
}) {
  const [message, setMessage] = useState('')
  const running = useRef(false)
  const image = safeImageUrl(value)
  async function select(file: File) {
    if (running.current || loading) return
    if (file.size > 12 * 1024 * 1024 || !imageTypes.includes(file.type)) {
      setMessage(text.imageLimit)
      return
    }
    running.current = true
    setLoading(true)
    setMessage('')
    try {
      let view: Blob
      try {
        view = await resizedImage(file, 1400)
      } catch {
        throw Error(text.decodeFailed)
      }
      change('/api/media/' + (await upload(view)))
    } catch (error) {
      setMessage(error instanceof Error ? error.message : text.uploadFailed)
    } finally {
      running.current = false
      setLoading(false)
    }
  }
  return (
    <div className="ad-field">
      <label>
        {text.image}
        <input
          type="file"
          accept={imageTypes.join(',')}
          disabled={loading}
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) void select(file)
            event.target.value = ''
          }}
        />
      </label>
      {message && <p role="alert">{message}</p>}
      {image && (
        <>
          <img src={image} alt={text.selectedImage} className="ad-picture" />
          <button type="button" className="ad-link" disabled={loading} onClick={() => change()}>
            {text.clearImage}
          </button>
        </>
      )}
    </div>
  )
}

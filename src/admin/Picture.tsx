import { useState } from 'react'

export function Picture({ value, change }: { value?: string; change: (image?: string) => void }) {
  const [message, setMessage] = useState('')
  async function select(file: File) {
    if (file.size > 12 * 1024 * 1024 || !['image/png', 'image/webp', 'image/jpeg'].includes(file.type)) {
      setMessage('Kies een JPG-, PNG- of WebP-bestand tot 12 MB.')
      return
    }
    try {
      const bitmap = await createImageBitmap(file)
      const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      bitmap.close()
      change(canvas.toDataURL('image/webp', 0.84))
      setMessage('')
    } catch {
      setMessage('De afbeelding kan niet worden geopend.')
    }
  }
  return (
    <div className="ad-field">
      <label>
        Afbeelding
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) void select(file)
            event.target.value = ''
          }}
        />
      </label>
      {message && <p role="alert">{message}</p>}
      {value && (
        <>
          <img src={value} alt="Gekozen afbeelding" style={{ maxHeight: 180 }} />
          <button type="button" className="ad-link" onClick={() => change()}>
            Afbeelding weghalen
          </button>
        </>
      )}
    </div>
  )
}

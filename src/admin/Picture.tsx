import { useState } from 'react'

export function Picture({
  value,
  change,
  label = 'Afbeelding',
  hint,
}: {
  value?: string
  change: (image?: string) => void
  label?: string
  hint?: string
}) {
  const [message, setMessage] = useState('')
  async function select(file: File) {
    if (file.size > 12 * 1024 * 1024 || !['image/png', 'image/webp', 'image/jpeg'].includes(file.type)) {
      setMessage('Dit bestand kan niet worden gebruikt. Kies een foto (JPG, PNG of WebP) tot 12 MB.')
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
      setMessage('Deze foto kan niet worden geopend. Probeer een ander bestand.')
    }
  }
  return (
    <div className="ad-field">
      <label>
        {value ? label + ' vervangen' : label}
        {hint && <small>{hint}</small>}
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
          <img src={value} alt={'Gekozen: ' + label.toLowerCase()} style={{ maxHeight: 180 }} />
          <button type="button" className="ad-link" onClick={() => change()}>
            Foto weghalen
          </button>
        </>
      )}
    </div>
  )
}

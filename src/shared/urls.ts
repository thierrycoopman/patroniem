const mediaPrefix = '/api/media/'
const mediaKey = /^[a-f0-9]{64}\.(?:jpg|png|webp|pdf)$/
const localRaster = /^\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(?:jpe?g|png|webp)$/i
const inlineRaster = /^data:image\/(?:webp|png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/

export function isValidMediaKey(key: unknown): key is string {
  return typeof key === 'string' && key.length <= 69 && mediaKey.test(key) && key.trim() === key
}

/** Extract a storage key from a same-origin media URL. */
export function safeMediaKey(url: unknown): string | undefined {
  if (typeof url !== 'string' || !url.startsWith(mediaPrefix)) return
  const key = url.slice(mediaPrefix.length)
  if (isValidMediaKey(key)) return key
}

/** Return a URL suitable for an image element, or undefined. */
export function safeImageUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value || value.trim() !== value) return
  const key = safeMediaKey(value)
  if (key && !key.endsWith('.pdf')) return value
  if (localRaster.test(value)) return value
  const payload = inlineRaster.exec(value)?.[1]
  if (payload && payload.length % 4 === 0) return value
}

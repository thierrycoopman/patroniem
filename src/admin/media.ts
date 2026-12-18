import { ApiError, apiResponse } from '../adminApi.ts'
import { mediaText } from '../locales/nl/admin.ts'
import { isValidMediaKey } from '../shared/urls.ts'

export { maxMediaBytes as mediaLimit } from '../shared/media.ts'
export const imageTypes = ['image/jpeg', 'image/png', 'image/webp']

export async function upload(file: Blob, signal?: AbortSignal) {
  try {
    const response = await fetch('/api/media/', { method: 'POST', body: file, redirect: 'manual', signal })
    const { id } = await apiResponse<{ id: unknown }>(response)
    if (isValidMediaKey(id)) return id
  } catch (error) {
    if (error instanceof ApiError || (error instanceof DOMException && error.name === 'AbortError'))
      throw error
  }
  throw Error(mediaText.uploadFailed)
}

export async function resizedImage(file: Blob, maxSide: number) {
  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw Error(mediaText.decodeFailed)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const encode = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.84))
    const webp = await encode('image/webp')
    if (webp?.type === 'image/webp') return webp
    const jpeg = await encode('image/jpeg')
    if (jpeg?.type === 'image/jpeg') return jpeg
    throw Error(mediaText.decodeFailed)
  } finally {
    bitmap.close()
  }
}

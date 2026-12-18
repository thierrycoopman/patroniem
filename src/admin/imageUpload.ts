import { mediaText as text } from '../locales/nl/admin'
import { imageTypes, mediaLimit, resizedImage, upload } from './media'

export const singleImageLimit = 12 * 1024 * 1024

export async function uploadResizedImage(
  file: File,
  maxEdge: number,
  options: { maxBytes?: number; signal?: AbortSignal } = {},
) {
  const maxBytes = options.maxBytes ?? mediaLimit
  if (file.size > maxBytes || !imageTypes.includes(file.type)) {
    throw Error(maxBytes === singleImageLimit ? text.imageLimit : text.fileLimit)
  }
  let view: Blob
  try {
    view = await resizedImage(file, maxEdge)
  } catch {
    throw Error(text.decodeFailed)
  }
  return upload(view, options.signal)
}

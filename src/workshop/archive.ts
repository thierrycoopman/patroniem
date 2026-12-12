import { gunzipSync } from 'fflate'
import { decodeFile, parse } from './codec.ts'

export async function loadArchive(element: HTMLElement) {
  const chunks = element.textContent
    .split('.')
    .map((chunk) => Uint8Array.from(atob(chunk), (char) => char.charCodeAt(0)))
  element.remove()
  const compressed = new Uint8Array(chunks.reduce((sum, c) => sum + c.length, 0))
  let offset = 0
  for (const chunk of chunks) {
    compressed.set(chunk, offset)
    offset += chunk.length
  }
  const bytes = gunzipSync(compressed)
  const hash = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes))
  const digest = Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join('')
  if (digest !== element.dataset.digest) throw Error('Het privéarchief is beschadigd.')
  return parse(decodeFile(bytes))
}

import type { Store } from './api.ts'
import { project } from './publication.ts'

export interface MediaStore {
  get(key: string): Promise<Uint8Array | ReadableStream | null>
  put(key: string, bytes: Uint8Array): Promise<void>
}
const formats = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
}
export function extension(bytes: Uint8Array) {
  const head = String.fromCharCode(...bytes.slice(0, 12))
  if (head.startsWith('%PDF-')) return 'pdf'
  if (head.startsWith('\xff\xd8\xff')) return 'jpg'
  if (head.startsWith('\x89PNG\r\n\x1a\n')) return 'png'
  if (head.startsWith('RIFF') && head.slice(8) === 'WEBP') return 'webp'
}
export async function media(request: Request, store: Store, admin: boolean, storage?: MediaStore) {
  const headers = new Headers({
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'Cross-Origin-Resource-Policy': 'same-origin',
  })
  const fail = (status = 404, message = 'Bestand niet beschikbaar.') =>
    new Response(message, { status, headers })
  const key = new URL(request.url).pathname.slice('/api/media/'.length)
  if (!storage) return fail(503, 'De mediabibliotheek is nog niet aangesloten.')
  if (request.method === 'POST' && !key) {
    if (!admin) return fail(401)
    const limit = 25 * 1024 * 1024
    if (!request.body || Number(request.headers.get('content-length')) > limit)
      return fail(413, 'Kies een bestand tot 25 MB.')
    const reader = request.body.getReader()
    const chunks: Uint8Array[] = []
    let size = 0
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      size += value.length
      if (size > limit) {
        await reader.cancel()
        return fail(413, 'Kies een bestand tot 25 MB.')
      }
      chunks.push(value)
    }
    const bytes = new Uint8Array(size)
    let offset = 0
    for (const chunk of chunks) {
      bytes.set(chunk, offset)
      offset += chunk.length
    }
    const ext = extension(bytes)
    if (!ext) return fail(415, 'Kies een JPG-, PNG-, WebP- of PDF-bestand.')
    const digest = await crypto.subtle.digest('SHA-256', bytes)
    const id = Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join('') + '.' + ext
    await storage.put(id, bytes)
    return Response.json({ id }, { headers })
  }
  if (request.method !== 'GET' || !/^[a-f0-9]{64}\.(jpg|webp|png|pdf)$/.test(key)) return fail()
  if (!admin) {
    const last = await store.read()
    if (!last) return fail()
    const live = last.live === last.id ? last : await store.read(last.live)
    if (!live || !project(live.data, last.data).sources.some((s) => s.files?.some((f) => f.view === key)))
      return fail()
  }
  const bytes = await storage.get(key)
  if (!bytes) return fail()
  const ext = key.split('.')[1] as keyof typeof formats
  headers.set('Content-Type', formats[ext])
  if (ext === 'pdf') headers.set('Content-Disposition', 'attachment; filename="document.pdf"')
  return new Response(bytes as BodyInit, { headers })
}

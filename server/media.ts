import { serverText } from './nl.ts'
import { sha256Hex } from '../src/shared/hash.ts'
import { safeMediaKey } from '../src/shared/urls.ts'
import { errorResponse, methodNotAllowed, privateHeaders, readBody, reply } from './http.ts'

export interface MediaStore {
  get(key: string): Promise<Uint8Array | ReadableStream | null>
  put(key: string, bytes: Uint8Array<ArrayBuffer>): Promise<void>
}
interface PublicMedia {
  isPublicMedia(key: string): Promise<boolean>
}
const formats = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
}

export function extension(bytes: Uint8Array) {
  const head = String.fromCharCode(...bytes.subarray(0, 16))
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (bytes.length >= 16 && /^%PDF-(?:1\.[0-7]|2\.0)[\r\n]/.test(head)) {
    const tail = String.fromCharCode(...bytes.subarray(-1024))
    if (/%%EOF[\t\n\f\r ]*$/.test(tail)) return 'pdf'
  }
  if (
    bytes.length >= 12 &&
    head.startsWith('\xff\xd8\xff') &&
    bytes[3] >= 0xc0 &&
    bytes[3] <= 0xfe &&
    data.getUint16(4) >= 2 &&
    data.getUint16(4) + 6 <= bytes.length &&
    data.getUint16(bytes.length - 2) === 0xffd9
  )
    return 'jpg'
  if (
    bytes.length >= 45 &&
    head.startsWith('\x89PNG\r\n\x1a\n\0\0\0\rIHDR') &&
    data.getUint32(16) > 0 &&
    data.getUint32(20) > 0 &&
    data.getUint32(bytes.length - 12) === 0 &&
    data.getUint32(bytes.length - 8) === 0x49454e44
  )
    return 'png'
  if (bytes.length >= 22 && head.startsWith('RIFF') && /^WEBPVP8[ LX]/.test(head.slice(8))) {
    const chunk = data.getUint32(16, true)
    const minChunk = head[15] === 'L' ? 5 : 10
    if (
      data.getUint32(4, true) === bytes.length - 8 &&
      chunk >= minChunk &&
      20 + chunk + (chunk % 2) <= bytes.length
    )
      return 'webp'
  }
}

export async function media(
  request: Request,
  store: PublicMedia,
  authenticated: boolean,
  storage?: MediaStore,
) {
  const path = new URL(request.url).pathname
  const upload = path === '/api/media/' || path === '/api/media'
  const headers = {
    ...privateHeaders,
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; sandbox",
  }
  const fail = (status = 404, message = serverText.unavailableMedia) => reply(status, message, headers)
  if (upload ? request.method !== 'POST' : request.method !== 'GET' && request.method !== 'HEAD')
    return methodNotAllowed(upload ? ['POST'] : ['GET', 'HEAD'])
  if (upload && !authenticated) return fail(401)
  const key = upload ? undefined : safeMediaKey(path)
  if (!upload && !key) return fail()
  if (!storage) return fail(503, serverText.noMediaBinding)
  if (!key) {
    let bytes: Uint8Array<ArrayBuffer>
    try {
      bytes = await readBody(request, 25 * 1024 * 1024)
    } catch (error) {
      return errorResponse(error)
    }
    const ext = extension(bytes)
    if (!ext) return fail(415, serverText.mediaFormat)
    const id = (await sha256Hex(bytes)) + '.' + ext
    await storage.put(id, bytes)
    return Response.json({ id }, { headers })
  }
  if (!authenticated && !(await store.isPublicMedia(key))) return fail()
  const bytes = await storage.get(key)
  if (!bytes) return fail()
  const ext = key.slice(key.lastIndexOf('.') + 1) as keyof typeof formats
  const responseHeaders = new Headers(headers)
  responseHeaders.set('Content-Type', formats[ext])
  if (ext === 'pdf') responseHeaders.set('Content-Disposition', 'attachment; filename="document.pdf"')
  if (request.method === 'HEAD') {
    if (bytes instanceof ReadableStream) await bytes.cancel()
    return new Response(null, { headers: responseHeaders })
  }
  return new Response(bytes as BodyInit, { headers: responseHeaders })
}

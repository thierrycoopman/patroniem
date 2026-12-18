import { server as serverText } from '../src/locales/nl/server.ts'
import type { Actor } from './api.ts'
import { sha256Hex } from '../src/shared/hash.ts'
import { maxMediaBytes, mediaExtension, mediaTypes } from '../src/shared/media.ts'
import { safeMediaKey } from '../src/shared/urls.ts'
import { errorResponse, methodNotAllowed, privateHeaders, readBody, reply } from './http.ts'

export interface MediaStore {
  get(key: string): Promise<Uint8Array | ReadableStream | null>
  put(key: string, bytes: Uint8Array<ArrayBuffer>): Promise<void>
}
export interface PublicMedia {
  isPublicMedia(key: string): Promise<boolean>
}
export { mediaExtension as extension } from '../src/shared/media.ts'

export async function media(
  request: Request,
  store: PublicMedia,
  actor: Actor | undefined,
  storage?: MediaStore,
) {
  const path = new URL(request.url).pathname
  const upload = path === '/api/media/' || path === '/api/media'
  const staff = actor?.role === 'admin' || actor?.role === 'editor'
  const headers = {
    ...privateHeaders,
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; sandbox",
  }
  const fail = (status = 404, message = serverText.unavailableMedia) => reply(status, message, headers)
  if (upload ? request.method !== 'POST' : request.method !== 'GET' && request.method !== 'HEAD')
    return methodNotAllowed(upload ? ['POST'] : ['GET', 'HEAD'])
  if (upload && !actor) return fail(401)
  if (upload && !staff) return fail(403)
  const key = upload ? undefined : safeMediaKey(path)
  if (!upload && !key) return fail()
  if (!storage) return fail(503, serverText.noMediaBinding)
  if (!key) {
    let bytes: Uint8Array<ArrayBuffer>
    try {
      bytes = await readBody(request, maxMediaBytes)
    } catch (error) {
      return errorResponse(error, headers)
    }
    const ext = mediaExtension(bytes)
    if (!ext) return fail(415, serverText.mediaFormat)
    const id = (await sha256Hex(bytes)) + '.' + ext
    await storage.put(id, bytes)
    return Response.json({ id }, { headers })
  }
  if (!staff && !(await store.isPublicMedia(key))) return fail()
  const bytes = await storage.get(key)
  if (!bytes) return fail()
  const ext = key.slice(key.lastIndexOf('.') + 1) as keyof typeof mediaTypes
  const responseHeaders = new Headers(headers)
  responseHeaders.set('Content-Type', mediaTypes[ext])
  if (ext === 'pdf') responseHeaders.set('Content-Disposition', 'attachment; filename="document.pdf"')
  if (request.method === 'HEAD') {
    if (bytes instanceof ReadableStream) await bytes.cancel()
    return new Response(null, { headers: responseHeaders })
  }
  return new Response(bytes as BodyInit, { headers: responseHeaders })
}

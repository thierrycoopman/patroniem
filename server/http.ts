import { server as serverText } from '../src/locales/nl/server.ts'
import { CapacityError, collect } from './streams.ts'

export const privateHeaders = {
  'X-Robots-Tag': 'noindex',
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "frame-ancestors 'none'",
  Vary: 'Cookie, Cf-Access-Jwt-Assertion',
}

export class RequestError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export function reply(status: number, message: string | null, headers: HeadersInit = privateHeaders) {
  return new Response(message, { status, headers })
}

export function methodNotAllowed(allow: readonly string[]) {
  return reply(405, serverText.notAllowed, { ...privateHeaders, Allow: allow.join(', ') })
}

export function errorResponse(error: unknown, headers: HeadersInit = privateHeaders) {
  if (error instanceof RequestError) return reply(error.status, error.message, headers)
  if (error instanceof CapacityError) return reply(413, serverText.sizeExceeded, headers)
  return reply(500, serverText.unavailableData, headers)
}

export async function readBody(request: Request, limit: number) {
  const length = request.headers.get('Content-Length')
  if (length !== null) {
    if (!/^\d+$/.test(length)) throw new RequestError(400, serverText.invalidSize)
    if (Number(length) > limit) throw new CapacityError()
  }
  if (!request.body) return new Uint8Array()
  try {
    return await collect(request.body, limit)
  } catch (error) {
    if (error instanceof CapacityError) throw error
    throw new RequestError(400, serverText.unreadableRequest)
  }
}

export async function readObject(request: Request, limit: number): Promise<Record<string, unknown>> {
  if (request.headers.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json')
    throw new RequestError(415, serverText.expectedJson)
  const bytes = await readBody(request, limit)
  let value: unknown
  try {
    value = JSON.parse(new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(bytes))
  } catch {
    throw new RequestError(400, serverText.invalidData)
  }
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new RequestError(400, serverText.invalidData)
  return value as Record<string, unknown>
}

export function checkOrigin(request: Request, expectedOrigin: string) {
  return (
    request.method === 'GET' ||
    request.method === 'HEAD' ||
    request.headers.get('Origin') === expectedOrigin
  )
}

export async function stripHeadBody(
  request: Request,
  response: Response,
  headers: HeadersInit = response.headers,
) {
  if (request.method !== 'HEAD' || !response.body) return response
  await response.body.cancel()
  return new Response(null, { status: response.status, headers })
}

export function sessionPayload(
  actor: { role: string } | undefined,
  options: { local: boolean; archive?: boolean; magic?: boolean; inviteOnly?: boolean },
) {
  return {
    authenticated: !!actor,
    local: options.local,
    archive: actor?.role === 'admin' && !!options.archive,
    role: actor?.role,
    ...(options.magic !== undefined ? { magic: options.magic } : {}),
    ...(options.inviteOnly !== undefined ? { inviteOnly: options.inviteOnly } : {}),
  }
}

export function audit(event: 'archive-export-start' | 'archive-export-complete' | 'correction-delete') {
  console.info(JSON.stringify({ event }))
}

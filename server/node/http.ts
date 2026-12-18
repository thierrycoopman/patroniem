import type { IncomingMessage, ServerResponse } from 'node:http'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { ReadableStream as NodeReadableStream } from 'node:stream/web'
import { streamFrom } from '../streams.ts'

const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

export function webRequest(req: IncomingMessage, hostedUrl?: URL) {
  const host = req.headers.host ?? ''
  const target = req.url ?? ''
  if (
    (hostedUrl ? host !== hostedUrl.host : !/^(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(host)) ||
    !loopback.has(req.socket.remoteAddress ?? '') ||
    (!hostedUrl && req.headers['x-forwarded-for'] !== undefined) ||
    !target.startsWith('/') ||
    target.startsWith('//') ||
    target.includes('\\')
  )
    return
  const headers = new Headers()
  for (const [name, value] of Object.entries(req.headers)) {
    if (typeof value === 'string') headers.set(name, value)
    else for (const part of value ?? []) headers.append(name, part)
  }
  const method = req.method ?? 'GET'
  const origin = hostedUrl?.origin ?? 'http://' + host
  const url = new URL(target, origin)
  if (url.origin !== origin) return
  const hasBody =
    method !== 'GET' &&
    method !== 'HEAD' &&
    ((headers.has('Content-Length') && headers.get('Content-Length') !== '0') ||
      headers.has('Transfer-Encoding'))
  // Preserve the request socket long enough to return the bounded reader's error.
  const iterator = hasBody ? req.iterator({ destroyOnReturn: false }) : undefined
  const body = iterator && streamFrom(iterator, { highWaterMark: 0 })
  return new Request(url, { method, headers, body, duplex: 'half' } as RequestInit)
}

export async function writeResponse(response: Response, req: IncomingMessage, res: ServerResponse) {
  res.statusCode = response.status
  response.headers.forEach((value, name) => {
    if (name.toLowerCase() !== 'set-cookie') res.setHeader(name, value)
  })
  const cookies = response.headers.getSetCookie()
  if (cookies.length) res.setHeader('Set-Cookie', cookies)
  if (response.status >= 400 && !req.complete) res.setHeader('Connection', 'close')
  if (req.method === 'HEAD' || !response.body) {
    res.end()
    return
  }
  await pipeline(Readable.fromWeb(response.body as NodeReadableStream<Uint8Array>), res)
}

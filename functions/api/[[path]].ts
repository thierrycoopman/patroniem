import { media } from '../../server/media'
import type { R2Bucket, SendEmail } from '@cloudflare/workers-types'
import { encodeSnapshot, decodeSnapshot } from '../../server/snapshot'
import { archivePage, archiveChunks } from '../../server/archive'
import workshop from '../../build/workshop.generated.js'
import { corrections } from '../../server/corrections'
import type { Correction } from '../../src/model'
import type { D1Database } from '@cloudflare/workers-types'
import { createRemoteJWKSet, jwtVerify } from 'jose'
import { api, type Revision, type Store } from '../../server/api'
import { demo } from '../../server/demo'

import { membership } from '../../server/membership'
import { cloudflareMailer, emailMessage } from '../../server/mail'
export interface Environment {
  AUTH_MODE?: string
  SITE_URL?: string
  SITE_ACCESS?: string
  EMAIL_FROM?: string
  EMAIL_API_TOKEN?: string
  CLOUDFLARE_ACCOUNT_ID?: string
  EMAIL?: SendEmail
  MEDIA?: R2Bucket
  PRIVATE_ARCHIVE?: string
  DB?: D1Database
  DEMO?: string
  ACCESS_ISSUER?: string
  ACCESS_AUD?: string
  ADMIN_EMAILS?: string
}

function database(db: D1Database): Store {
  return {
    async read(id) {
      const row = await (
        id === undefined
          ? db.prepare('SELECT * FROM versions ORDER BY id DESC LIMIT 1')
          : db.prepare('SELECT * FROM versions WHERE id=?').bind(id)
      ).first<Omit<Revision, 'data'> & { data: string }>()
      return row ? { ...row, data: await decodeSnapshot(row.data) } : undefined
    },
    async history() {
      const result = await db
        .prepare('SELECT id,label,date FROM versions ORDER BY id DESC LIMIT 100')
        .all<{ id: number; label: string; date: string }>()
      return result.results
    },
    async insert(row) {
      const data = await encodeSnapshot(row.data)
      const result = await db
        .prepare('INSERT OR IGNORE INTO versions (id,label,date,live,data) VALUES(?,?,?,?,?)')
        .bind(row.id, row.label, row.date, row.live, data)
        .run()
      return result.meta.changes === 1
    },
  }
}

async function authorised(req: Request, env: Environment) {
  const token = req.headers.get('Cf-Access-Jwt-Assertion')
  const issuer = env.ACCESS_ISSUER
  if (!issuer || !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) || !env.ACCESS_AUD || !token)
    return false
  try {
    const keys = createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer))
    const { payload } = await jwtVerify(token, keys, {
      issuer,
      audience: env.ACCESS_AUD,
      algorithms: ['RS256'],
    })
    return (
      typeof payload.email === 'string' &&
      !!env.ADMIN_EMAILS?.split(',').some(
        (email) => email.trim().toLowerCase() === String(payload.email).toLowerCase(),
      )
    )
  } catch {
    return false
  }
}

export async function onRequest({
  request,
  env,
  waitUntil,
}: {
  request: Request
  env: Environment
  waitUntil: (p: Promise<void>) => void
}) {
  const url = new URL(request.url)
  const headers = { 'Cache-Control': 'private, no-store' }
  if (request.method !== 'GET' && request.headers.get('Origin') !== url.origin)
    return new Response('Geen toegang.', { status: 403, headers })
  let authenticated = false
  if (env.AUTH_MODE === 'magic-link') {
    const db = env.DB
    if (
      !db ||
      !env.SITE_URL ||
      !env.SITE_ACCESS ||
      !env.EMAIL_FROM ||
      (!env.EMAIL && (!env.EMAIL_API_TOKEN || !env.CLOUDFLARE_ACCOUNT_ID))
    )
      return new Response(null, { status: 503, headers })
    const binding = env.EMAIL
    try {
      const result = await membership(
        request,
        {
          async all<T>(sql: string, ...args: (string | number)[]) {
            return (
              await db
                .prepare(sql)
                .bind(...args)
                .all<T>()
            ).results
          },
          first: (sql, ...args) =>
            db
              .prepare(sql)
              .bind(...args)
              .first(),
          run: async (sql, ...args) =>
            (
              await db
                .prepare(sql)
                .bind(...args)
                .run()
            ).meta.changes,
        },
        {
          origin: env.SITE_URL,
          access: env.SITE_ACCESS,
          archive: env.PRIVATE_ARCHIVE === '1',
          ip: request.headers.get('CF-Connecting-IP') || 'unknown',
          waitUntil,
          send: binding
            ? async (email, link) => {
                const delivery = await binding.send(emailMessage(email, link, env.EMAIL_FROM!))
                if (!delivery.messageId) throw Error('Delivery failed')
              }
            : cloudflareMailer(env),
        },
      )
      if (result instanceof Response) return result
      authenticated = result
    } catch {
      return new Response(null, { status: 503, headers })
    }
  } else {
    if ((env.AUTH_MODE && env.AUTH_MODE !== 'cloudflare-access') || env.SITE_ACCESS === 'invite-only')
      return new Response(null, { status: 503, headers })
    authenticated = url.pathname !== '/api/tree' && (await authorised(request, env))
  }
  if (url.pathname === '/api/session') {
    return Response.json(
      { authenticated, local: false, archive: authenticated && env.PRIVATE_ARCHIVE === '1' },
      { headers },
    )
  }
  if (url.pathname === '/api/archief') {
    if (!authenticated || !env.DB || env.PRIVATE_ARCHIVE !== '1' || request.method !== 'GET')
      return new Response('Geen toegang.', { status: 403, headers })
    const { manifest, results } = await archiveChunks(env.DB)
    const stream = new Blob(results.map((r) => Uint8Array.from(atob(r.payload), (c) => c.charCodeAt(0))))
      .stream()
      .pipeThrough(new DecompressionStream('gzip'))
    return new Response(stream, {
      headers: {
        ...headers,
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': 'attachment; filename="origineel.ged"',
        'X-Archive-Digest': manifest.digest,
      },
    })
  }
  if (url.pathname === '/api/werkplaats') {
    if (!authenticated) return new Response('Aanmelden vereist.', { status: 401, headers })
    const responseHeaders = new Headers(headers)
    responseHeaders.set('Content-Type', 'text/html; charset=utf-8')
    if (url.searchParams.has('download'))
      responseHeaders.set('Content-Disposition', 'attachment; filename="Patroniem-werkplaats.html"')
    if (url.searchParams.has('archief')) {
      if (!env.DB || env.PRIVATE_ARCHIVE !== '1' || url.searchParams.has('download'))
        return new Response('Niet beschikbaar.', { status: 404, headers })
      try {
        responseHeaders.set('Referrer-Policy', 'no-referrer')
        responseHeaders.set('X-Frame-Options', 'DENY')
        return new Response(await archivePage(env.DB, workshop), { headers: responseHeaders })
      } catch {
        return new Response('Het privéarchief is niet beschikbaar.', { status: 503, headers })
      }
    }
    return new Response(workshop, { headers: responseHeaders })
  }
  if (!env.DB) return new Response('Deze installatie heeft nog geen databank.', { status: 503, headers })
  const store = database(env.DB)
  try {
    const db = env.DB
    const bucket = env.MEDIA
    if (url.pathname.startsWith('/api/media/'))
      return await media(
        request,
        store,
        authenticated,
        bucket
          ? {
              async get(key) {
                return ((await bucket.get(key))?.body as ReadableStream | undefined) ?? null
              },
              async put(key, bytes) {
                await bucket.put(key, bytes)
              },
            }
          : undefined,
      )
    if (url.pathname === '/api/corrections')
      return await corrections(request, authenticated, {
        async add(item) {
          await db
            .prepare('INSERT INTO inbox VALUES (?,?,?,?,?)')
            .bind(item.id, item.date, item.personId, item.kind, item.text)
            .run()
        },
        async remove(id) {
          await db.prepare('DELETE FROM inbox WHERE id=?').bind(id).run()
        },
        async list() {
          return (await db.prepare('SELECT * FROM inbox ORDER BY date DESC').all<Correction>()).results
        },
      })
    if (env.DEMO === '1' && !(await store.read())) {
      await store.insert({
        id: 1,
        label: 'Voorbeeldfamilie',
        live: 1,
        date: new Date().toISOString(),
        data: demo(),
      })
    }
    return await api(request, store, authenticated)
  } catch (error) {
    if (error instanceof Error && error.message === 'capacity')
      return new Response('Het concept is te groot voor de proefomgeving.', { status: 413, headers })
    return new Response('Controleer de databank en de ingevoerde gegevens.', { status: 400, headers })
  }
}

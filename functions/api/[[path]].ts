import { encodeSnapshot, decodeSnapshot } from '../../server/snapshot'
import { archivePage } from '../../server/archive'
import workshop from '../../build/workshop.generated.js'
import { corrections } from '../../server/corrections'
import type { Correction } from '../../src/model'
import type { D1Database } from '@cloudflare/workers-types'
import { createRemoteJWKSet, jwtVerify } from 'jose'
import { api, type Revision, type Store } from '../../server/api'
import { demo } from '../../server/demo'

interface Environment {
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

export async function onRequest({ request, env }: { request: Request; env: Environment }) {
  const url = new URL(request.url)
  const headers = { 'Cache-Control': 'private, no-store' }
  if (request.method !== 'GET' && request.headers.get('Origin') !== url.origin)
    return new Response('Geen toegang.', { status: 403, headers })
  const authenticated = url.pathname === '/api/tree' ? false : await authorised(request, env)
  if (url.pathname === '/api/session') {
    return Response.json(
      { authenticated, local: false, archive: authenticated && env.PRIVATE_ARCHIVE === '1' },
      { headers },
    )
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

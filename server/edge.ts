import { serverText } from './nl.ts'
import type { D1Database, R2Bucket } from '@cloudflare/workers-types'
import { createRemoteJWKSet, jwtVerify } from 'jose'
import type { Actor, Store } from './api.ts'
import { demo } from './demo.ts'
import { sqlStore, type Sql, type Statement } from './sql.ts'

export interface EdgeEnvironment {
  MEDIA?: R2Bucket
  PRIVATE_ARCHIVE?: string
  DB?: D1Database
  DEMO?: string
  ACCESS_ISSUER?: string
  ACCESS_AUD?: string
  ADMIN_EMAILS?: string
  EDITOR_EMAILS?: string
  ASSETS?: { fetch(request: Request): Promise<Response> }
}

const jwks = new Map<string, ReturnType<typeof createRemoteJWKSet>>()

function accessKeys(issuer: string) {
  const previous = jwks.get(issuer)
  if (previous) return previous
  const keys = createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer), {
    cooldownDuration: 30_000,
    cacheMaxAge: 600_000,
  })
  jwks.set(issuer, keys)
  return keys
}

const permitted = (list: string | undefined, email: string) =>
  list
    ?.split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean)
    .includes(email)

export async function authorise(request: Request, env: EdgeEnvironment): Promise<Actor | undefined> {
  const assertion = request.headers.get('Cf-Access-Jwt-Assertion')
  const issuer = env.ACCESS_ISSUER
  if (
    !issuer ||
    !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) ||
    !env.ACCESS_AUD ||
    !assertion
  )
    return
  try {
    const { payload } = await jwtVerify(assertion, accessKeys(issuer), {
      issuer,
      audience: env.ACCESS_AUD,
      algorithms: ['RS256'],
      requiredClaims: ['exp', 'sub'],
    })
    if (typeof payload.sub !== 'string' || !payload.sub.trim() || typeof payload.email !== 'string') return
    const email = payload.email.trim().toLowerCase()
    if (email.length > 254 || !/^[^@\s]+@[^@\s]+$/.test(email)) return
    if (permitted(env.ADMIN_EMAILS, email)) return { email, role: 'admin' }
    if (permitted(env.EDITOR_EMAILS, email)) return { email, role: 'editor' }
  } catch {
    return
  }
}

export function d1Sql(db: D1Database): Sql {
  const prepare = ({ text, parameters }: Statement) => db.prepare(text).bind(...parameters)
  return {
    async first<T>(statement: Statement) {
      return (await prepare(statement).first<T>()) ?? undefined
    },
    async all<T>(statement: Statement) {
      return (await prepare(statement).all<T>()).results
    },
    async run(statement) {
      return (await prepare(statement).run()).meta.changes
    },
    async batch(statements) {
      return (await db.batch(statements.map(prepare))).map(({ meta }) => meta.changes)
    },
  }
}

const stores = new WeakMap<D1Database, Store>()
export function edgeStore(db: D1Database, sql: Sql, fictional: boolean) {
  let store = stores.get(db)
  if (!store) {
    store = sqlStore(sql)
    stores.set(db, store)
  }
  if (!fictional) return store

  // Seed the empty demo through the same revision and media transaction as normal writes.
  const real = store
  return {
    ...real,
    async read(id?: number) {
      const row = await real.read(id)
      if (row || id !== undefined) return row
      await real.insert({
        id: 1,
        live: 1,
        date: new Date().toISOString(),
        actor: 'system',
        label: serverText.demoLabel,
        data: demo(),
      })
      return real.read()
    },
  }
}

import type { Actor } from './api.ts'
import { errorResponse, privateHeaders, readObject } from './http.ts'
import type { Sql } from './sql.ts'
import { auth, normalizeEmail, type AuthDB } from './auth.ts'

export async function membership(
  request: Request,
  db: AuthDB & { all<T>(sql: string, ...args: (string | number)[]): Promise<T[]> },
  options: Parameters<typeof auth>[2] & { access: string; archive?: boolean },
) {
  const url = new URL(request.url)
  const headers = privateHeaders
  const fail = (status: number) => new Response(null, { status, headers })
  const json = (data: unknown) => Response.json(data, { headers })
  if (
    url.origin !== options.origin ||
    !['public', 'invite-only'].includes(options.access) ||
    (request.method !== 'GET' &&
      request.method !== 'HEAD' &&
      request.headers.get('Origin') !== options.origin)
  )
    return fail(403)
  const result = await auth(request, db, options)
  const path = url.pathname
  if (result instanceof Response) {
    if (path === '/api/session' && ['GET', 'HEAD'].includes(request.method) && result.ok) {
      const session = (await result.json()) as { role: string }
      return json({
        ...session,
        inviteOnly: options.access === 'invite-only',
        archive: session.role === 'admin' && !!options.archive,
      })
    }
    return result
  }
  if (!result && options.access === 'invite-only') return fail(401)
  const actor: Actor | undefined = result ? { email: result.email, role: result.role } : undefined
  if (path !== '/api/users' && !path.startsWith('/api/users/')) return { actor }
  if (actor?.role !== 'admin') return fail(403)
  if (path === '/api/users') {
    if (request.method !== 'GET' && request.method !== 'HEAD') return fail(405)
    return json({ users: await db.all('SELECT email,role,status FROM users ORDER BY email') })
  }
  if (path !== '/api/users/disable' && path !== '/api/users/bulk') return fail(404)
  if (request.method !== 'POST') return fail(405)
  const body = await readObject(request, 70000)
  if (path === '/api/users/disable') {
    const email = typeof body.email === 'string' ? normalizeEmail(body.email) : ''
    if (!email) return fail(400)
    const changed = await db.run(
      "UPDATE users SET status='disabled' WHERE email=? AND role='reader'",
      email,
    )
    return changed ? json({ ok: true }) : fail(404)
  }
  if (typeof body.text !== 'string' || (body.mode !== 'preview' && body.mode !== 'commit')) return fail(400)
  if (new TextEncoder().encode(body.text).length > 32768) return fail(413)
  const rows = body.text
    .split(/\r\n?|\n/)
    .map((value, index) => ({ line: index + 1, email: value.trim(), status: 'invalid' }))
    .filter((row) => row.email)
  if (!rows.length || rows.length > 100) return fail(400)
  const seen = new Set<string>()
  for (const row of rows) {
    const email = normalizeEmail(row.email)
    if (!email) continue
    row.email = email
    if (seen.has(email)) {
      row.status = 'duplicate'
      continue
    }
    seen.add(email)
    row.status = 'new'
  }
  if (seen.size === 0) return json({ rows })
  const addresses = JSON.stringify([...seen])
  const added =
    body.mode === 'commit'
      ? await db.all<{ email: string }>(
          `INSERT INTO users(email,role,status,created)
     SELECT value,'reader','invited',? FROM json_each(?) WHERE true
     ON CONFLICT(email) DO NOTHING RETURNING email`,
          Date.now(),
          addresses,
        )
      : []
  const inserted = new Set(added.map((row) => row.email))
  const existing = await db.all<{ email: string; status: string }>(
    'SELECT email,status FROM users WHERE email IN (SELECT value FROM json_each(?))',
    addresses,
  )
  const statuses = new Map(existing.map((user) => [user.email, user.status]))
  for (const row of rows) {
    if (row.status === 'new')
      row.status = inserted.has(row.email) ? 'added' : (statuses.get(row.email) ?? 'new')
  }
  return json({ rows })
}

export async function membershipRoute(request: Request, sql: Sql, options: Parameters<typeof membership>[2]) {
  try {
    const result = await membership(
      request,
      {
        all: (text, ...parameters) => sql.all({ text, parameters }),
        first: async <T>(text: string, ...parameters: (string | number)[]) =>
          (await sql.first<T>({ text, parameters })) ?? null,
        run: (text, ...parameters) => sql.run({ text, parameters }),
      },
      options,
    )
    if (!(result instanceof Response)) return result
    const headers = new Headers(privateHeaders)
    const seen = new Set<string>()
    result.headers.forEach((value, name) => {
      if (name.toLowerCase() === 'set-cookie') return
      if (!seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase())
        headers.set(name, value)
      } else {
        headers.append(name, value)
      }
    })
    for (const cookie of result.headers.getSetCookie()) headers.append('Set-Cookie', cookie)
    if (request.method === 'HEAD') {
      await result.body?.cancel()
      return new Response(null, { status: result.status, headers })
    }
    return new Response(result.body, { status: result.status, headers })
  } catch (error) {
    return errorResponse(error)
  }
}

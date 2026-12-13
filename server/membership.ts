import { auth, normalizeEmail, type AuthDB } from './auth.ts'

export async function membership(
  request: Request,
  db: AuthDB & { all<T>(sql: string, ...args: (string | number)[]): Promise<T[]> },
  options: Parameters<typeof auth>[2] & { access: string; archive?: boolean },
) {
  const url = new URL(request.url)
  const headers = { 'Cache-Control': 'private, no-store' }
  const fail = (status: number) => new Response(null, { status, headers })
  const json = (data: unknown) => Response.json(data, { headers })
  if (
    url.origin !== options.origin ||
    !['public', 'invite-only'].includes(options.access) ||
    (request.method !== 'GET' && request.headers.get('Origin') !== options.origin)
  )
    return fail(403)
  const result = await auth(request, db, options)
  const path = url.pathname
  if (result instanceof Response) {
    if (path === '/api/session' && request.method === 'GET' && result.ok) {
      const session = (await result.json()) as { role: string }
      return json({
        ...session,
        inviteOnly: options.access === 'invite-only',
        archive: session.role === 'admin' && !!options.archive,
      })
    }
    return result
  }
  if (result === 'guest' && options.access === 'invite-only') return fail(401)
  if (!path.startsWith('/api/users')) return result === 'admin'
  if (result !== 'admin') return fail(403)
  if (path === '/api/users' && request.method === 'GET') {
    return json({ users: await db.all('SELECT email,role,status FROM users ORDER BY email') })
  }
  if (request.method !== 'POST' || !request.headers.get('Content-Type')?.startsWith('application/json'))
    return fail(400)
  const raw = await request.text()
  if (raw.length > 70000) return fail(413)
  const body = JSON.parse(raw) as { email?: string; text?: string; mode?: string }
  if (path === '/api/users/disable' && typeof body.email === 'string') {
    const changed = await db.run(
      "UPDATE users SET status='disabled' WHERE email=? AND role='reader'",
      normalizeEmail(body.email),
    )
    return changed ? json({ ok: true }) : fail(404)
  }
  if (
    path !== '/api/users/bulk' ||
    typeof body.text !== 'string' ||
    !['preview', 'commit'].includes(body.mode ?? '')
  )
    return fail(400)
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

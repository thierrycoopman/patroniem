import { DatabaseSync } from 'node:sqlite'
import { normalizeEmail } from '../server/auth.ts'
import { authSchema } from '../server/auth-schema.ts'

const [mode, target, apply] = process.argv.slice(2)
if (mode === 'schema') {
  process.stdout.write(authSchema)
  process.exit(0)
}
if (!['d1', 'sqlite'].includes(mode) || !target || (apply && apply !== '--apply'))
  throw Error('Use bootstrap.ts schema or bootstrap.ts d1|sqlite <database-id-or-path> [--apply]')
// Accept exactly one address. Reject oversized input before contacting the database.
let input = ''
for await (const chunk of process.stdin.setEncoding('utf8')) {
  if (input.length + chunk.length > 512) throw Error('Expected one administrator address')
  input += chunk
}
const email = normalizeEmail(input)
if (!email) throw Error('Provide one valid administrator address on standard input')
const sql =
  "INSERT INTO users(email,role,status,created) SELECT ?,'admin','invited',? WHERE NOT EXISTS (SELECT 1 FROM users WHERE role='admin') ON CONFLICT(email) DO NOTHING"
if (!apply) {
  console.log(
    'Dry run. Will add an invited administrator only if no administrator exists. Target',
    mode,
    target,
  )
  process.exit(0)
}
let changes: number
if (mode === 'sqlite') {
  const db = new DatabaseSync(target)
  try {
    db.exec(authSchema)
    changes = Number(db.prepare(sql).run(email, Date.now()).changes)
  } finally {
    db.close()
  }
} else {
  const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } = process.env
  if (!account || !token || !/^[-a-f0-9]{36}$/.test(target))
    throw Error('Missing D1 credentials or invalid database ID')
  const response = await fetch(
    'https://api.cloudflare.com/client/v4/accounts/' +
      encodeURIComponent(account) +
      '/d1/database/' +
      target +
      '/query',
    {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ sql, params: [email, Date.now()] }),
    },
  )
  if (!response.ok) throw Error(`D1 bootstrap failed (${response.status})`)
  const data = (await response.json()) as { success: boolean; result?: { meta?: { changes?: number } }[] }
  const count = data.result?.[0]?.meta?.changes
  if (!data.success || typeof count !== 'number') throw Error('D1 bootstrap failed')
  changes = count
}
console.log(changes ? 'Administrator invited. No email sent.' : 'No changes. Check existing membership.')

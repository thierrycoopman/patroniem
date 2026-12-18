import { mkdirSync, readFileSync } from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { server as serverText } from '../src/locales/nl/server.ts'
import type { Actor } from './api.ts'
import { validateOrigin, validateSiteAccess } from './auth-config.ts'
import { authSchema } from './auth-schema.ts'
import { seedDemo } from './demo.ts'
import { errorResponse, reply } from './http.ts'
import { membershipRoute } from './membership.ts'
import { webRequest, writeResponse } from './node/http.ts'
import { localMedia, localSessions, migrate, sqlite } from './node/sqlite.ts'
import { staticFile } from './node/static.ts'
import { createRateLimiter } from './rate-limit.ts'
import { route } from './router.ts'
import { smtpMailer } from './smtp.ts'
import { sqlInbox, sqlStore, type Sql } from './sql.ts'

function hostedConfiguration() {
  const { SITE_URL: origin, SITE_ACCESS: access, SMTP_URL: smtp, EMAIL_FROM: sender } = process.env
  if (!validateOrigin(origin) || !validateSiteAccess(access) || !smtp || !sender) {
    throw new Error('Hosted mode requires SITE_URL (HTTPS origin), SITE_ACCESS, SMTP_URL and EMAIL_FROM')
  }
  return { origin, url: new URL(origin), access, send: smtpMailer(smtp, sender) }
}

export async function createLocalHandler(
  fixtures: { archive?: Pick<Sql, 'first' | 'all'> } = {},
  hosted?: ReturnType<typeof hostedConfiguration>,
) {
  const test = !hosted && process.env.PATRONIEM_TEST === '1'
  const directory = hosted ? '.local/hosted' : '.local'
  if (!test) mkdirSync(directory, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(test ? ':memory:' : directory + (hosted ? '/site.sqlite' : '/preview.sqlite'))
  try {
    migrate(db)
    if (hosted) db.exec(authSchema)
    const sql = sqlite(db)
    const storage = localMedia(resolve(directory, 'media'), test)
    const store = sqlStore(sql)
    const inbox = sqlInbox(sql)
    const allowCorrection = createRateLimiter()
    const sessions = localSessions()
    const root = resolve('dist')
    if (!hosted && !(await store.read())) await seedDemo(store, serverText.demoLabel)

    return Object.assign(
      async (req: IncomingMessage, res: ServerResponse) => {
        try {
          const request = webRequest(req, hosted?.url)
          if (!request) {
            await writeResponse(reply(403, serverText.noAccess), req, res)
            return
          }
          const path = new URL(request.url).pathname
          const api = path.startsWith('/api/') || path === '/api'
          const clientIp =
            request.headers.get('x-real-ip')?.trim() || req.socket.remoteAddress || 'unknown'
          let actor: Actor | undefined
          if (api && hosted) {
            const result = await membershipRoute(request, sql, {
              ...hosted,
              ip: clientIp,
              waitUntil: (work) => void work.catch(() => console.error('Authentication task failed')),
            })
            if (result instanceof Response) {
              await writeResponse(result, req, res)
              return
            }
            actor = result.actor
          }
          const response = api
            ? await route(request, {
                authenticate: (value) => (hosted ? actor : sessions.authenticate(value)),
                session: {
                  local: !hosted,
                  ...(hosted ? {} : { change: (action) => sessions.change(request, action) }),
                },
                store,
                inbox,
                allowCorrection: () => allowCorrection(clientIp),
                storage,
                archive: fixtures.archive,
                workshop: async () => readFileSync('build/werkplaats.html', 'utf8'),
              })
            : staticFile(request, root)
          await writeResponse(response, req, res)
        } catch (error) {
          if (!res.headersSent && !res.destroyed) await writeResponse(errorResponse(error), req, res)
          else if (!res.destroyed) res.destroy()
        }
      },
      { close: () => db.close() },
    )
  } catch (error) {
    db.close()
    throw error
  }
}

// Vite imports the middleware without opening the database at build time.
let preview: ReturnType<typeof createLocalHandler> | undefined
export async function handle(req: IncomingMessage, res: ServerResponse) {
  let handler: Awaited<ReturnType<typeof createLocalHandler>> | undefined
  try {
    handler = await (preview ??= createLocalHandler())
    await handler(req, res)
  } catch (error) {
    if (!handler) preview = undefined
    await writeResponse(errorResponse(error), req, res)
  }
}

async function main() {
  const hosted = process.argv.includes('--hosted') ? hostedConfiguration() : undefined
  const local = await createLocalHandler({}, hosted)
  const port = Number(process.env.PORT ?? 4173)
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    local.close()
    throw new Error('PORT must be an integer between 0 and 65535')
  }
  const server = createServer(local)
  const stop = () => {
    process.off('SIGINT', stop)
    process.off('SIGTERM', stop)
    server.close(() => local.close())
    server.closeIdleConnections()
  }
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
  server.listen(port, '127.0.0.1', () => console.log('Patroniem · http://127.0.0.1:' + port))
}

if (import.meta.main) {
  try {
    await main()
  } catch {
    console.error(serverText.localUnavailable)
    process.exitCode = 1
  }
}

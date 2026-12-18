import type { SendEmail } from '@cloudflare/workers-types'
import { authorise, d1Sql, edgeStore, type EdgeEnvironment } from '../../server/edge.ts'
import { cloudflareMailer, emailMessage } from '../../server/mail.ts'
import { membershipRoute } from '../../server/membership.ts'
import { reply } from '../../server/http.ts'
import { validateOrigin, validateSiteAccess } from '../../server/auth-config.ts'
import { createRateLimiter } from '../../server/rate-limit.ts'
import { route } from '../../server/router.ts'

const allowCorrection = createRateLimiter()
import { sqlInbox } from '../../server/sql.ts'
import type { Actor } from '../../server/api.ts'

export interface Environment extends EdgeEnvironment {
  AUTH_MODE?: string
  SITE_URL?: string
  SITE_ACCESS?: string
  EMAIL_FROM?: string
  EMAIL_API_TOKEN?: string
  CLOUDFLARE_ACCOUNT_ID?: string
  EMAIL?: SendEmail
}

export async function onRequest({
  request,
  env,
  waitUntil,
}: {
  request: Request
  env: Environment
  waitUntil?: (promise: Promise<void>) => void
}) {
  const db = env.DB
  const sql = db && d1Sql(db)
  const bucket = env.MEDIA
  let actor: Actor | undefined
  if (env.AUTH_MODE === 'magic-link') {
    const { SITE_URL: origin, SITE_ACCESS: access, EMAIL_FROM: sender, EMAIL: binding } = env
    if (
      !sql ||
      !validateOrigin(origin) ||
      !validateSiteAccess(access) ||
      !sender ||
      !waitUntil ||
      (!binding && (!env.EMAIL_API_TOKEN || !env.CLOUDFLARE_ACCOUNT_ID))
    )
      return reply(503, null)
    const result = await membershipRoute(request, sql, {
      origin,
      access,
      archive: env.PRIVATE_ARCHIVE === '1',
      ip: request.headers.get('CF-Connecting-IP')?.trim() || '',
      waitUntil,
      send: binding
        ? async (email, link) => {
            try {
              const delivery = await binding.send(emailMessage(email, link, sender))
              if (delivery.messageId) return
            } catch {
              // Keep provider errors and credentials private.
            }
            throw Error('Delivery failed')
          }
        : cloudflareMailer(env),
    })
    if (result instanceof Response) return result
    actor = result.actor
  } else if (
    (env.AUTH_MODE && env.AUTH_MODE !== 'cloudflare-access') ||
    (env.SITE_ACCESS && env.SITE_ACCESS !== 'public')
  ) {
    return reply(503, null)
  }

  return route(request, {
    authenticate: (value) => (env.AUTH_MODE === 'magic-link' ? actor : authorise(value, env)),
    session: { local: false },
    store: db && sql ? edgeStore(db, sql, env.DEMO === '1') : undefined,
    inbox: sql && sqlInbox(sql),
    allowCorrection: (req) => {
      const ip = req.headers.get('CF-Connecting-IP')?.trim()
      return ip ? allowCorrection(ip) : true
    },
    archive: env.PRIVATE_ARCHIVE === '1' ? sql : undefined,
    async workshop() {
      const asset = new Request(new URL('/api/_workshop.txt', request.url), { redirect: 'error' })
      const response = await env.ASSETS?.fetch(asset)
      if (!response?.ok) throw new Error('Missing workshop asset')
      return response.text()
    },
    storage: bucket
      ? {
          async get(key) {
            return ((await bucket.get(key))?.body as ReadableStream | undefined) ?? null
          },
          async put(key, bytes) {
            await bucket.put(key, bytes)
          },
        }
      : undefined,
  })
}

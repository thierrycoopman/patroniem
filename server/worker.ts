import { reply } from './http.ts'
import { onRequest, type Environment } from '../functions/api/[[path]].ts'
import type { ExecutionContext } from '@cloudflare/workers-types'

// Workers with static assets can use the same request adapter as Pages Functions.
export default {
  async fetch(request: Request, env: Environment, ctx: ExecutionContext) {
    if (new URL(request.url).pathname === '/sitemap.xml') return reply(404, null)
    if (env.AUTH_MODE !== 'magic-link') return reply(503, null)
    return onRequest({ request, env, waitUntil: (p) => ctx.waitUntil(p) })
  },
}

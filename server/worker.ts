import type { ExecutionContext } from '@cloudflare/workers-types'
import { handleCloudflareRequest, type Environment } from './cloudflare.ts'
import { reply } from './http.ts'

// Workers with static assets share the same request adapter as Pages Functions.
export default {
  async fetch(request: Request, env: Environment, ctx: ExecutionContext) {
    if (new URL(request.url).pathname === '/sitemap.xml') return reply(404, null)
    if (env.AUTH_MODE !== 'magic-link') return reply(503, null)
    return handleCloudflareRequest({ request, env, waitUntil: (p) => ctx.waitUntil(p) })
  },
}

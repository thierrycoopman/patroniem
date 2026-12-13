import { onRequest, type Environment } from '../functions/api/[[path]].ts'
import type { ExecutionContext } from '@cloudflare/workers-types'

// Workers with static assets can use the same request adapter as Pages Functions.
export default {
  async fetch(request: Request, env: Environment, ctx: ExecutionContext) {
    if (env.AUTH_MODE !== 'magic-link') return new Response(null, { status: 503 })
    return onRequest({ request, env, waitUntil: (p) => ctx.waitUntil(p) })
  },
}

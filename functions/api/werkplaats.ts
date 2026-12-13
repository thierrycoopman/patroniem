import { authorise, d1Sql, type EdgeEnvironment } from '../../server/edge.ts'
import { route } from '../../server/router.ts'

export async function onRequest({ request, env }: { request: Request; env: EdgeEnvironment }) {
  return route(request, {
    authenticate: (value) => authorise(value, env),
    session: { local: false },
    archive: env.PRIVATE_ARCHIVE === '1' && env.DB ? d1Sql(env.DB) : undefined,
    async workshop() {
      const asset = new Request(new URL('/api/_workshop.txt', request.url), { redirect: 'error' })
      const response = await env.ASSETS?.fetch(asset)
      if (!response?.ok) throw new Error('Missing workshop asset')
      return response.text()
    },
  })
}

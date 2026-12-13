import { authorise, d1Sql, edgeStore, type EdgeEnvironment } from '../../server/edge.ts'
import { route } from '../../server/router.ts'
import { sqlInbox } from '../../server/sql.ts'

export async function onRequest({ request, env }: { request: Request; env: EdgeEnvironment }) {
  const db = env.DB
  const sql = db && d1Sql(db)
  const bucket = env.MEDIA
  return route(request, {
    authenticate: (value) => authorise(value, env),
    session: { local: false },
    store: db && sql ? edgeStore(db, sql, env.DEMO === '1') : undefined,
    inbox: sql && sqlInbox(sql),
    archive: env.PRIVATE_ARCHIVE === '1' ? sql : undefined,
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

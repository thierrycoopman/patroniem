import { serverText } from './nl.ts'
import { api, type Actor, type Store } from './api.ts'
import { downloadArchive, workshop } from './archive.ts'
import { corrections, type InboxStore } from './corrections.ts'
import { errorResponse, methodNotAllowed, privateHeaders, reply } from './http.ts'
import { media, type MediaStore } from './media.ts'
import type { Sql } from './sql.ts'

type Session = {
  local: boolean
  change?: (action: 'POST' | 'DELETE') => { actor?: Actor; cookie: string }
}

type Routes = {
  authenticate: (request: Request) => Actor | undefined | Promise<Actor | undefined>
  session: Session
  store?: Store
  inbox?: InboxStore
  allowCorrection?: (request: Request) => boolean | Promise<boolean>
  storage?: MediaStore
  archive?: Pick<Sql, 'first' | 'all'>
  workshop?: () => Promise<string>
}

const methods = new Map([
  ['/api/tree', ['GET', 'HEAD']],
  ['/api/preview', ['GET', 'HEAD']],
  ['/api/admin', ['GET', 'HEAD']],
  ['/api/save', ['POST']],
  ['/api/publish', ['POST']],
  ['/api/restore', ['POST']],
  ['/api/import-backup', ['POST']],
  ['/api/corrections', ['GET', 'HEAD', 'POST', 'DELETE']],
  ['/api/archief', ['GET', 'HEAD']],
  ['/api/werkplaats', ['GET', 'HEAD']],
  ['/api/media', ['POST']],
  ['/api/media/', ['POST']],
])

export async function route(request: Request, routes: Routes): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname
  const { method } = request
  const safe = method === 'GET' || method === 'HEAD'
  const allowed =
    path === '/api/session'
      ? routes.session.change
        ? ['GET', 'HEAD', 'POST', 'DELETE']
        : ['GET', 'HEAD']
      : (methods.get(path) ?? (path.startsWith('/api/media/') ? ['GET', 'HEAD'] : undefined))

  let response: Response
  try {
    if (!allowed) response = reply(404, serverText.unavailable)
    else if (!allowed.includes(method)) response = methodNotAllowed(allowed)
    else if (!safe && request.headers.get('Origin') !== url.origin) response = reply(403, serverText.noAccess)
    else {
      const publicRoute = path === '/api/tree' || (path === '/api/corrections' && method === 'POST')
      let actor = publicRoute ? undefined : await routes.authenticate(request)
      if (path === '/api/session') {
        const headers = new Headers(privateHeaders)
        if ((method === 'POST' || method === 'DELETE') && routes.session.change) {
          const change = routes.session.change(method)
          actor = change.actor
          headers.set('Set-Cookie', change.cookie)
        }
        response = Response.json(
          {
            authenticated: !!actor,
            local: routes.session.local,
            archive: actor?.role === 'admin' && !!routes.archive,
            role: actor?.role,
          },
          { headers },
        )
      } else if (path === '/api/werkplaats') {
        response = routes.workshop
          ? await workshop(request, actor, routes.workshop, routes.archive)
          : reply(404, serverText.unavailableWorkshop)
      } else if (path === '/api/archief') response = await downloadArchive(request, actor, routes.archive)
      else if (path === '/api/corrections')
        response = routes.inbox
          ? await corrections(request, actor, routes.inbox, routes.allowCorrection)
          : reply(503, serverText.noDatabase)
      else if (routes.store)
        response =
          path === '/api/media' || path.startsWith('/api/media/')
            ? await media(request, routes.store, actor, routes.storage)
            : await api(request, routes.store, actor)
      else response = reply(503, serverText.noDatabase)
    }
  } catch (error) {
    response = errorResponse(error)
  }
  if (method !== 'HEAD' || !response.body) return response
  await response.body.cancel()
  return new Response(null, { status: response.status, headers: response.headers })
}

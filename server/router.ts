import { server as serverText } from '../src/locales/nl/server.ts'
import { api, type Actor, type Store } from './api.ts'
import { downloadArchive, workshop } from './archive.ts'
import { corrections, type InboxStore } from './corrections.ts'
import {
  checkOrigin,
  errorResponse,
  methodNotAllowed,
  privateHeaders,
  reply,
  sessionPayload,
  stripHeadBody,
} from './http.ts'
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

interface RouteEntry {
  match: (path: string) => boolean
  methods: (routes: Routes) => readonly string[]
  isPublic?: (method: string) => boolean
  handle: (request: Request, actor: Actor | undefined, routes: Routes) => Promise<Response> | Response
}

const exact = (path: string) => (candidate: string) => candidate === path
const requireStore = (routes: Routes, handler: (store: Store) => Promise<Response>) =>
  routes.store ? handler(routes.store) : reply(503, serverText.noDatabase)

const apiHandler: RouteEntry['handle'] = (request, actor, routes) =>
  requireStore(routes, (store) => api(request, store, actor))

const mediaHandler: RouteEntry['handle'] = (request, actor, routes) =>
  requireStore(routes, (store) => media(request, store, actor, routes.storage))

const routeTable: readonly RouteEntry[] = [
  {
    match: exact('/api/session'),
    methods: (routes) => (routes.session.change ? ['GET', 'HEAD', 'POST', 'DELETE'] : ['GET', 'HEAD']),
    handle(request, actor, routes) {
      const headers = new Headers(privateHeaders)
      let current = actor
      if ((request.method === 'POST' || request.method === 'DELETE') && routes.session.change) {
        const change = routes.session.change(request.method)
        current = change.actor
        headers.set('Set-Cookie', change.cookie)
      }
      return Response.json(
        sessionPayload(current, { local: routes.session.local, archive: !!routes.archive }),
        { headers },
      )
    },
  },
  {
    match: exact('/api/werkplaats'),
    methods: () => ['GET', 'HEAD'],
    handle: (request, actor, routes) =>
      routes.workshop
        ? workshop(request, actor, routes.workshop, routes.archive)
        : reply(404, serverText.unavailableWorkshop),
  },
  {
    match: exact('/api/archief'),
    methods: () => ['GET', 'HEAD'],
    handle: (request, actor, routes) => downloadArchive(request, actor, routes.archive),
  },
  {
    match: exact('/api/corrections'),
    methods: () => ['GET', 'HEAD', 'POST', 'DELETE'],
    isPublic: (method) => method === 'POST',
    handle: (request, actor, routes) =>
      routes.inbox
        ? corrections(request, actor, routes.inbox, routes.allowCorrection)
        : reply(503, serverText.noDatabase),
  },
  { match: exact('/api/tree'), methods: () => ['GET', 'HEAD'], isPublic: () => true, handle: apiHandler },
  { match: exact('/api/preview'), methods: () => ['GET', 'HEAD'], handle: apiHandler },
  { match: exact('/api/admin'), methods: () => ['GET', 'HEAD'], handle: apiHandler },
  { match: exact('/api/save'), methods: () => ['POST'], handle: apiHandler },
  { match: exact('/api/publish'), methods: () => ['POST'], handle: apiHandler },
  { match: exact('/api/restore'), methods: () => ['POST'], handle: apiHandler },
  { match: exact('/api/import-backup'), methods: () => ['POST'], handle: apiHandler },
  {
    match: (path) => path === '/api/media' || path === '/api/media/',
    methods: () => ['POST'],
    handle: mediaHandler,
  },
  { match: (path) => path.startsWith('/api/media/'), methods: () => ['GET', 'HEAD'], handle: mediaHandler },
]

export async function route(request: Request, routes: Routes): Promise<Response> {
  const url = new URL(request.url)
  const { method } = request
  const entry = routeTable.find((candidate) => candidate.match(url.pathname))
  const allowed = entry?.methods(routes)

  let response: Response
  try {
    if (!entry || !allowed) response = reply(404, serverText.unavailable)
    else if (!allowed.includes(method)) response = methodNotAllowed(allowed)
    else if (!checkOrigin(request, url.origin)) response = reply(403, serverText.noAccess)
    else {
      const actor = entry.isPublic?.(method) ? undefined : await routes.authenticate(request)
      response = await entry.handle(request, actor, routes)
    }
  } catch (error) {
    response = errorResponse(error)
  }
  return stripHeadBody(request, response)
}

import type { Tree } from '../src/model.ts'
import { project } from './publication.ts'
export interface Revision {
  id: number
  date: string
  label: string
  data: Tree
  live: number
}
export interface Store {
  read(id?: number): Promise<Revision | undefined>
  history(): Promise<{ id: number; label: string; date: string }[]>
  insert(row: Revision): Promise<boolean>
}
const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }
const json = (value: unknown) => Response.json(value, { headers })
const fail = (text: string, status = 400) => new Response(text, { headers, status })
export async function api(request: Request, store: Store, authenticated: boolean) {
  const action = new URL(request.url).pathname.slice(5)
  const isPost = request.method === 'POST'
  if (action !== 'tree' && !authenticated) return fail('Meld u aan om de website te beheren.', 401)
  const last = await store.read()
  if (!last) return fail('De website is nog niet ingericht.', 503)
  if (action === 'tree') {
    const live = last.live === last.id ? last : await store.read(last.live)
    if (!live) return fail('Geen gepubliceerde versie gevonden.', 503)
    return json(project(live.data, last.data))
  }
  if (action === 'preview') return json(project(last.data))
  async function state(row: Revision) {
    return json({
      draft: row.data,
      revision: row.id,
      publishedRevision: row.live,
      history: await store.history(),
    })
  }
  if (action === 'admin') return state(last)
  if (!isPost || !request.headers.get('content-type')?.startsWith('application/json'))
    return fail('Ongeldige aanvraag.')
  const body = (await request.json()) as { tree?: Tree; id: number; label: string; revision: number }
  const conflict = () =>
    fail(
      'Iemand anders heeft intussen iets opgeslagen, of u werkt in twee tabbladen. Vernieuw de pagina en voer uw wijziging opnieuw in.',
      409,
    )
  if (last.id !== body.revision) return conflict()
  const next = { ...last, id: last.id + 1, date: new Date().toISOString() }
  if (action === 'publish') {
    next.live = next.id
    next.label = 'Gepubliceerd'
  } else if (action === 'restore') {
    const old = await store.read(body.id)
    if (!old) return fail('Deze versie bestaat niet meer.')
    next.data = structuredClone(old.data)
    const restricted = new Set(
      last.data.people.filter((p) => p.private || p.status !== 'deceased').map((p) => p.id),
    )
    const currentIds = new Set(last.data.people.map((p) => p.id))
    for (const person of next.data.people) {
      if (restricted.has(person.id) || !currentIds.has(person.id)) person.private = true
    }
    for (const item of [...next.data.sources, ...next.data.stories]) item.approved = false
    next.label = 'Versie ' + old.id + ' teruggezet'
  } else if (action === 'save' && body.tree) {
    next.data = body.tree
    next.label = body.label
  } else return fail('Onbekende actie.', 404)
  const ids = new Set(next.data.people.map((p) => p.id))
  if (ids.size !== next.data.people.length)
    return fail(
      'Twee personen hebben hetzelfde interne nummer. Er is niets opgeslagen. Vraag hulp aan de technische beheerder.',
    )
  project(next.data)
  if (!(await store.insert(next))) return conflict()
  return state(next)
}

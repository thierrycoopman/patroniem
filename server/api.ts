import { server as serverText } from '../src/locales/nl/server.ts'
import type { Revision, Tree } from '../src/model.ts'
import { readConfiguration, ValidationError, validateTree } from '../src/shared/validate.ts'
import { safeMediaKey } from '../src/shared/urls.ts'
import { errorResponse, methodNotAllowed, privateHeaders, readObject, reply } from './http.ts'
import type { PublicMedia } from './media.ts'
import { project } from './publication.ts'
import { snapshotLimit } from './snapshot.ts'
export type { Revision } from '../src/model.ts'

export interface Actor {
  email: string
  role: 'admin' | 'editor' | 'reader'
}

export type History = { id: number; label: string; date: string; actor?: string }[]
export interface RevisionStore {
  read(id?: number): Promise<Revision | undefined>
  history(): Promise<History>
  insert(row: Revision): Promise<boolean>
}
export interface Store extends RevisionStore, PublicMedia {}

const reads = new Set(['admin', 'preview', 'tree'])
const writes = new Set(['save', 'restore', 'publish', 'import-backup'])
const json = (value: unknown) => Response.json(value, { headers: privateHeaders })
const jsonHead = () => reply(200, null, { ...privateHeaders, 'Content-Type': 'application/json' })
const conflict = () => reply(409, serverText.conflict)
const positive = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0

function retainProjectionRestrictions(tree: Tree, current: Tree, live: Tree) {
  const before = project(live, current)
  const after = project(live, tree)
  const beforePeople = new Map(before.people.map((entry) => [entry.id, entry]))
  const afterPeople = new Map(after.people.map((entry) => [entry.id, entry]))
  const beforeSources = new Map(before.sources.map((entry) => [entry.id, entry]))
  const afterSources = new Map(after.sources.map((entry) => [entry.id, entry]))
  const beforeStories = new Map(before.stories.map((entry) => [entry.id, entry]))
  const afterStories = new Map(after.stories.map((entry) => [entry.id, entry]))

  for (const person of tree.people) {
    const restored = afterPeople.get(person.id)?.photo
    if (restored && restored !== beforePeople.get(person.id)?.photo) delete person.photo
  }
  const currentSources = new Map(current.sources.map((entry) => [entry.id, entry]))
  for (const source of tree.sources) {
    const restored = afterSources.get(source.id)
    const previous = beforeSources.get(source.id)
    const previousViews = new Set(previous?.files?.map(({ view }) => view))
    const revived = new Set(
      restored?.files?.filter(({ view }) => !previousViews.has(view)).map(({ view }) => view),
    )
    if (revived.size) source.files = source.files?.filter(({ view }) => !revived.has(view))
    if (source.image) {
      const currentImage = currentSources.get(source.id)?.image
      const imageKey = safeMediaKey(source.image)
      const wasExposed =
        previous?.image === source.image || (imageKey !== undefined && previousViews.has(imageKey))
      const revivedImage = imageKey !== undefined && revived.has(imageKey)
      if (
        revivedImage ||
        (!wasExposed && currentImage !== source.image) ||
        (restored && source.image === restored.image && restored.image !== previous?.image)
      ) {
        delete source.image
      }
    }
  }
  for (const story of tree.stories) {
    const restored = afterStories.get(story.id)?.image
    if (restored && restored !== beforeStories.get(story.id)?.image) delete story.image
  }
}

function introducesVisibility(previous: Tree, next: Tree) {
  const people = new Map(previous.people.map(({ id, photo }) => [id, photo]))
  const sources = new Map(
    previous.sources.map(({ id, image, files }) => [
      id,
      { image, views: new Set(files?.map(({ view }) => view)) },
    ]),
  )
  const stories = new Map(previous.stories.map(({ id, image }) => [id, image]))
  return (
    next.people.some(({ id, photo }) => !people.has(id) || (!!photo && people.get(id) !== photo)) ||
    next.stories.some(({ id, image }) => !stories.has(id) || (!!image && stories.get(id) !== image)) ||
    next.sources.some(({ id, image, files }) => {
      const previous = sources.get(id)
      return (
        !previous ||
        (!!image && previous.image !== image) ||
        !!files?.some(({ view }) => !previous.views.has(view))
      )
    })
  )
}

function preserveLegacySaveRestrictions(tree: Tree, current: Revision) {
  if (current.actor !== undefined || current.live === current.id) return
  // A pre-upgrade client might save the last draft without sending any withdrawal flags.
  for (const [draft, previous] of [
    [tree.sources, current.data.sources],
    [tree.stories, current.data.stories],
  ] as const) {
    const withdrawn = new Set(previous.filter((entry) => entry.withdrawn).map(({ id }) => id))
    for (const entry of draft)
      if (entry.withdrawn === undefined && withdrawn.has(entry.id)) entry.withdrawn = true
  }
}

function resetPrivacy(tree: Tree, current: Tree, live: Tree) {
  // A restore retains a deliberate portrait restriction on the current draft.
  if (!current.site.charts.showPortraits && tree.site.charts.showPortraits) {
    tree.site.charts.showPortraits = false
    if (tree.siteYaml !== undefined) {
      const yaml = readConfiguration(tree.siteYaml, 'site')
      yaml.setIn(['charts', 'showPortraits'], false)
      tree.siteYaml = yaml.toString()
    }
  }
  const people = new Map(current.people.map((entry) => [entry.id, entry]))
  for (const person of tree.people) {
    const before = people.get(person.id)
    if (!before) {
      person.private = true
      person.status = 'unknown'
      continue
    }
    if (before.withdrawn) person.withdrawn = true
    if (before.private || before.status !== 'deceased') person.private = true
    if (before.status !== 'deceased') person.status = before.status
  }

  // Restoring an old draft must not reverse a takedown of already published material.
  const projected = project(live, current)
  const hiddenSources = new Set(live.sources.filter((source) => source.approved).map(({ id }) => id))
  const hiddenStories = new Set(live.stories.filter((story) => story.approved).map(({ id }) => id))
  for (const source of projected.sources) hiddenSources.delete(source.id)
  for (const story of projected.stories) hiddenStories.delete(story.id)

  const currentSources = new Map(current.sources.map((entry) => [entry.id, entry]))
  const currentStories = new Map(current.stories.map((entry) => [entry.id, entry]))
  for (const source of tree.sources) {
    if (currentSources.get(source.id)?.withdrawn || hiddenSources.has(source.id)) source.withdrawn = true
    source.approved = false
  }
  for (const story of tree.stories) {
    if (currentStories.get(story.id)?.withdrawn || hiddenStories.has(story.id)) story.withdrawn = true
    story.approved = false
  }
  retainProjectionRestrictions(tree, current, live)
}

export async function api(request: Request, store: Store, actor?: Actor) {
  const action = new URL(request.url).pathname.slice(5)
  const reading = reads.has(action)
  if (!reading && !writes.has(action)) return reply(404, serverText.unavailableAction)
  if (reading ? request.method !== 'GET' && request.method !== 'HEAD' : request.method !== 'POST')
    return methodNotAllowed(reading ? ['GET', 'HEAD'] : ['POST'])
  if (action !== 'tree' && !actor) return reply(401, serverText.adminSignIn)
  if (action !== 'tree' && actor?.role === 'reader') return reply(403, serverText.adminAction)
  if (!reading && action !== 'save' && actor?.role !== 'admin') return reply(403, serverText.adminAction)

  try {
    const body = reading ? undefined : await readObject(request, snapshotLimit)
    if (body && !positive(body.revision)) return reply(400, serverText.invalidRevision)
    if (action === 'restore' && !positive(body?.id)) return reply(400, serverText.pickRevision)
    const last = await store.read()
    if (!last) return reply(503, serverText.noDraft)
    const liveVersion = () => (last.live === last.id ? Promise.resolve(last) : store.read(last.live))
    if (action === 'tree') {
      const live = await liveVersion()
      if (!live) return reply(503, serverText.noPublishedRevision)
      return request.method === 'HEAD' ? jsonHead() : json(project(live.data, last.data))
    }
    if (action === 'preview') return request.method === 'HEAD' ? jsonHead() : json(project(last.data))
    async function state(row: Revision) {
      return json({
        draft: row.data,
        revision: row.id,
        publishedRevision: row.live,
        history: await store.history(),
        role: actor?.role,
      })
    }
    if (!body) return request.method === 'HEAD' ? jsonHead() : state(last)
    if (last.id !== body.revision) return conflict()
    if (!positive(last.id + 1)) return reply(503, serverText.trappedRevision)

    const next: Revision = { ...last, id: last.id + 1, date: new Date().toISOString(), actor: actor!.email }
    if (action === 'publish') {
      next.live = next.id
      next.label = serverText.published
    } else if (action === 'restore') {
      const old = await store.read(body.id as number)
      if (!old) return reply(404, serverText.missingRevision)
      validateTree(old.data)
      next.data = structuredClone(old.data)
      next.label = serverText.restored(old.id)
    } else {
      const label = typeof body.label === 'string' ? body.label.trim() : ''
      if (!label || label.length > 200) return reply(400, serverText.labelLength)
      validateTree(body.tree)
      next.data = body.tree
      if (action === 'save') preserveLegacySaveRestrictions(next.data, last)
      next.label = label
    }
    if (action === 'publish') validateTree(next.data)
    if (action === 'save' && actor?.role === 'editor') {
      const live = await liveVersion()
      if (!live) return reply(503, serverText.noPublishedRevision)
      if (introducesVisibility(project(live.data, last.data), project(live.data, next.data)))
        return reply(403, serverText.adminRelease)
    }
    if (action === 'restore' || action === 'import-backup') {
      const live = await liveVersion()
      if (!live) return reply(503, serverText.noPublishedRevision)
      resetPrivacy(next.data, last.data, live.data)
    }
    if (!(await store.insert(next))) return conflict()
    return state(next)
  } catch (error) {
    if (error instanceof ValidationError) return reply(400, error.message)
    return errorResponse(error)
  }
}

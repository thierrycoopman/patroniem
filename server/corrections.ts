import { server as serverText } from '../src/locales/nl/server.ts'
import { recordId } from '../src/shared/validate.ts'
import type { Correction } from '../src/model.ts'
import type { Actor } from './api.ts'
import { audit, errorResponse, methodNotAllowed, privateHeaders, readObject, reply } from './http.ts'

export interface InboxStore {
  add(item: Correction): Promise<boolean>
  remove(id: string): Promise<boolean>
  list(): Promise<Correction[]>
}

export async function corrections(
  request: Request,
  actor: Actor | undefined,
  store: InboxStore,
  allowPost?: (request: Request) => boolean | Promise<boolean>,
) {
  if (!['GET', 'HEAD', 'POST', 'DELETE'].includes(request.method))
    return methodNotAllowed(['GET', 'HEAD', 'POST', 'DELETE'])
  if (request.method !== 'POST') {
    if (!actor) return reply(401, serverText.signIn)
    if (actor.role !== 'admin') return reply(403, serverText.adminCorrections)
  }
  try {
    if (request.method === 'HEAD')
      return reply(200, null, { ...privateHeaders, 'Content-Type': 'application/json' })
    if (request.method === 'POST') {
      if (allowPost && !(await allowPost(request))) return reply(429, serverText.inboxFull)
      const body = await readObject(request, 8 * 1024)
      const personId = typeof body.personId === 'string' ? body.personId.trim() : ''
      const text = typeof body.text === 'string' ? body.text.trim() : ''
      const kind = body.kind
      if (
        !personId ||
        !recordId.test(personId) ||
        text.length < 5 ||
        text.length > 1500 ||
        (kind !== 'Verbetering' && kind !== 'Verwijdering')
      )
        return reply(400, serverText.invalidCorrection)
      if (
        !(await store.add({ id: crypto.randomUUID(), date: new Date().toISOString(), personId, kind, text }))
      )
        return reply(429, serverText.inboxFull)
      return reply(201, null)
    }
    if (request.method === 'DELETE') {
      const { id } = await readObject(request, 8 * 1024)
      if (typeof id !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))
        return reply(400, serverText.invalidCorrectionId)
      if (await store.remove(id)) audit('correction-delete')
    }
    return Response.json(await store.list(), { headers: privateHeaders })
  } catch (error) {
    return errorResponse(error)
  }
}

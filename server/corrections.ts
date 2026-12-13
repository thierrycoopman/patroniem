import { server } from '../src/locale/nl/server.ts'
import type { Correction } from '../src/model.ts'
export const createInbox =
  'CREATE TABLE IF NOT EXISTS inbox(id TEXT PRIMARY KEY,date TEXT,personId TEXT,kind TEXT,text TEXT)'
export interface InboxStore {
  add(item: Correction): Promise<void>
  remove(id: string): Promise<void>
  list(): Promise<Correction[]>
}
export async function corrections(request: Request, authenticated: boolean, store: InboxStore) {
  const headers = { 'Cache-Control': 'private, no-store' }
  if (request.method === 'POST') {
    const { personId, text, kind } = (await request.json()) as Correction
    if (
      typeof personId !== 'string' ||
      !personId ||
      personId.length > 200 ||
      typeof text !== 'string' ||
      text.trim().length < 5 ||
      text.length > 1500 ||
      !['Verbetering', 'Verwijdering'].includes(kind)
    ) {
      return new Response(server.corrections.invalid, { status: 400, headers })
    }
    await store.add({ id: crypto.randomUUID(), date: new Date().toISOString(), personId, kind, text })
    return new Response(null, { status: 201, headers })
  }
  if (!authenticated) return new Response(server.signInRequired, { status: 401, headers })
  if (request.method === 'DELETE') {
    const { id } = (await request.json()) as Correction
    await store.remove(id)
  }
  return Response.json(await store.list(), { headers })
}

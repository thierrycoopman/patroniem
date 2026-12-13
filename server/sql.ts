import type { Correction, Revision } from '../src/model.ts'
import type { History, Store } from './api.ts'
import type { InboxStore } from './corrections.ts'
import { project, publicMediaKeys } from './publication.ts'
import { decodeSnapshot, encodeSnapshot } from './snapshot.ts'

type Parameter = string | number | null
export type Statement = { text: string; parameters: Parameter[] }

export interface Sql {
  first<T>(statement: Statement): Promise<T | undefined>
  all<T>(statement: Statement): Promise<T[]>
  run(statement: Statement): Promise<number>
  batch(statements: Statement[]): Promise<number[]>
}
const statement = (text: string, ...parameters: Parameter[]): Statement => ({ text, parameters })

type Row = Omit<Revision, 'data' | 'actor'> & { data: string; actor: string | null }

function retainLegacyWithdrawals(current: Revision, live: Revision) {
  for (const [draft, published] of [
    [current.data.sources, live.data.sources],
    [current.data.stories, live.data.stories],
  ] as const) {
    const approved = new Set(published.filter((entry) => entry.approved).map(({ id }) => id))
    for (const entry of draft) if (entry.approved === false && approved.has(entry.id)) entry.withdrawn = true
  }
}

export function sqlStore(sql: Sql): Store {
  const readStored = async (id?: number) => {
    const columns = 'SELECT id,label,date,live,data,actor FROM versions'
    const row = await sql.first<Row>(
      id === undefined
        ? statement(columns + ' ORDER BY id DESC LIMIT 1')
        : statement(columns + ' WHERE id=?', id),
    )
    if (!row) return
    try {
      return { ...row, actor: row.actor ?? undefined, data: await decodeSnapshot(row.data) }
    } catch (error) {
      throw new Error('Stored revision could not be decoded', { cause: error })
    }
  }

  const read = async (id?: number) => {
    const current = await readStored(id)
    // Only a legacy draft that is still current can encode a prior takedown this way.
    if (id === undefined && current?.actor === undefined && current && current.live !== current.id) {
      const live = await readStored(current.live)
      if (live) retainLegacyWithdrawals(current, live)
    }
    return current
  }

  function index(keys: Set<string>, revision: number, when: string, parameter: number) {
    const statements = [statement('DELETE FROM public_media WHERE ' + when, parameter)]
    const list = [...keys]
    // D1 bounds the size of bound values. Each group uses one small JSON parameter.
    for (let i = 0; i < list.length; i += 2500) {
      statements.push(
        statement(
          'INSERT INTO public_media (key) SELECT value FROM json_each(?) WHERE ' +
            when +
            ' ON CONFLICT(key) DO NOTHING',
          JSON.stringify(list.slice(i, i + 2500)),
          parameter,
        ),
      )
    }
    statements.push(
      statement(
        'INSERT INTO public_media_state (id,revision) SELECT 1,? WHERE ' +
          when +
          ' ON CONFLICT(id) DO UPDATE SET revision=excluded.revision',
        revision,
        parameter,
      ),
    )
    return statements
  }

  let initialize: Promise<void> | undefined
  async function rebuildLegacyIndex() {
    const current = await readStored()
    if (!current) return
    const live = current.live === current.id ? current : await readStored(current.live)
    if (!live) return
    if (current.actor === undefined && live !== current) retainLegacyWithdrawals(current, live)
    const when =
      '(SELECT MAX(id) FROM versions)=? AND NOT EXISTS (' +
      'SELECT 1 FROM public_media_state WHERE id=1 AND revision=(SELECT MAX(id) FROM versions))'
    await sql.batch(index(publicMediaKeys(project(live.data, current.data)), current.id, when, current.id))
  }

  function lookup(key: string) {
    return sql.first<{ indexed: number; allowed: number }>(
      statement(
        'SELECT EXISTS(SELECT 1 FROM public_media_state WHERE id=1 AND revision=(SELECT MAX(id) FROM versions)) AS indexed,' +
          ' EXISTS(SELECT 1 FROM public_media WHERE key=?) AS allowed',
        key,
      ),
    )
  }
  return {
    read,
    async history() {
      const rows = await sql.all<Omit<History[number], 'actor'> & { actor: string | null }>(
        statement('SELECT id,label,date,actor FROM versions ORDER BY id DESC LIMIT 100'),
      )
      return rows.map(({ id, label, date, actor }) => ({ id, label, date, actor: actor ?? undefined }))
    },
    async insert(row) {
      const live = row.live === row.id ? row : await read(row.live)
      if (!live) throw new Error('Missing published revision')
      const data = await encodeSnapshot(row.data)
      const when = 'NOT EXISTS (SELECT 1 FROM versions WHERE id>=?)'
      const statements = index(publicMediaKeys(project(live.data, row.data)), row.id, when, row.id)
      statements.push(
        statement(
          'INSERT INTO versions (id,label,date,live,data,actor) SELECT ?,?,?,?,?,? WHERE ' +
            when +
            ' ON CONFLICT(id) DO NOTHING',
          row.id,
          row.label,
          row.date,
          row.live,
          data,
          row.actor ?? null,
          row.id,
        ),
      )
      return (await sql.batch(statements)).at(-1) === 1
    },
    async isPublicMedia(key) {
      const status = await lookup(key)
      if (status?.indexed) return status.allowed === 1
      initialize ??= rebuildLegacyIndex().finally(() => {
        initialize = undefined
      })
      await initialize
      const updated = await lookup(key)
      return updated?.indexed === 1 && updated.allowed === 1
    },
  }
}

export function sqlInbox(sql: Sql): InboxStore {
  return {
    async add(item) {
      return (
        (await sql.run(
          statement(
            'INSERT INTO inbox (id,date,personId,kind,text) SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM inbox)<500',
            item.id,
            item.date,
            item.personId,
            item.kind,
            item.text,
          ),
        )) === 1
      )
    },
    async remove(id) {
      return (await sql.run(statement('DELETE FROM inbox WHERE id=?', id))) === 1
    },
    list() {
      return sql.all<Correction>(
        statement('SELECT id,date,personId,kind,text FROM inbox ORDER BY date DESC,id LIMIT 200'),
      )
    },
  }
}

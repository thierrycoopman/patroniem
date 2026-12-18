import { server as serverText } from '../src/locales/nl/server.ts'
import { audit, methodNotAllowed, privateHeaders, reply } from './http.ts'
import type { Actor } from './api.ts'
import type { Sql } from './sql.ts'
import { byteLimit, CapacityError, d1PartLimit, fromBase64, streamFrom, utf8 } from './streams.ts'

const archiveLimit = 64 * 1024 * 1024
const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
export const archiveMarker = '<!--PATRONIEM_ARCHIVE-->'

type ArchiveDatabase = Pick<Sql, 'first' | 'all'>

function base64Part(value: string) {
  if (
    value.length > d1PartLimit ||
    value.length % 4 !== 0 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(value) ||
    value.trim() !== value
  )
    throw new Error('Invalid archive encoding')
  if (value.endsWith('==')) {
    if ((chars.indexOf(value.at(-3)!) & 15) !== 0) throw new Error('Invalid archive padding')
    return (value.length / 4) * 3 - 2
  }
  if (value.endsWith('=')) {
    if ((chars.indexOf(value.at(-2)!) & 3) !== 0) throw new Error('Invalid archive padding')
    return (value.length / 4) * 3 - 1
  }
  return (value.length / 4) * 3
}

export async function archiveChunks(db: ArchiveDatabase) {
  const manifest = await db.first<{ digest: string; parts: number; bytes: number }>({
    text: 'SELECT digest,parts,bytes FROM archive_manifest ORDER BY created DESC,digest LIMIT 1',
    parameters: [],
  })
  if (
    !manifest ||
    !/^[a-f0-9]{64}$/.test(manifest.digest) ||
    !Number.isSafeInteger(manifest.parts) ||
    manifest.parts <= 0 ||
    manifest.parts > 1024 ||
    !Number.isSafeInteger(manifest.bytes) ||
    manifest.bytes < 0
  )
    throw new Error('Missing or invalid archive')
  if (manifest.bytes > archiveLimit) throw new CapacityError()

  async function* chunks() {
    let compressed = 0
    for (let first = 0; first < manifest!.parts;) {
      const expected = Math.min(8, manifest!.parts - first)
      const final = first + expected === manifest!.parts
      const rows = await db.all<{ part: number; payload: string }>({
        text: 'SELECT part,payload FROM archive_chunks WHERE digest=? AND part>=? ORDER BY part LIMIT ?',
        parameters: [manifest!.digest, first, final ? expected + 1 : expected],
      })
      if (rows.length !== expected) throw new Error('Incomplete archive')
      for (const { part, payload } of rows) {
        if (part !== first++) throw new Error('Incomplete archive')
        compressed += base64Part(payload)
        if (compressed > archiveLimit + 1024 * 1024) throw new CapacityError()
        yield payload
      }
    }
  }
  return { manifest, chunks }
}

function markerIndex(html: string) {
  const position = html.indexOf(archiveMarker)
  if (position < 0) throw new Error('Missing workshop archive marker')
  return position
}

export async function archivePage(db: ArchiveDatabase, html: string, position = markerIndex(html)) {
  const { manifest, chunks } = await archiveChunks(db)
  async function* page() {
    yield* utf8(html.slice(0, position))
    yield* utf8(
      '<script type="application/octet-stream" id="private-archive" data-digest="' + manifest.digest + '">',
    )
    let dot = ''
    for await (const payload of chunks()) {
      yield* utf8(dot + payload)
      dot = '.'
    }
    yield* utf8('</script>' + html.slice(position + archiveMarker.length))
  }
  return streamFrom(page())
}

export async function downloadArchive(request: Request, actor: Actor | undefined, db?: ArchiveDatabase) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return methodNotAllowed(['GET', 'HEAD'])
  if (actor?.role !== 'admin' || !db || request.headers.get('Sec-Fetch-Site') !== 'same-origin')
    return reply(403, serverText.noAccess)
  try {
    const { manifest, chunks } = await archiveChunks(db)
    const headers = {
      ...privateHeaders,
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': 'attachment; filename="origineel.ged"',
      'X-Archive-Digest': manifest.digest,
    }
    if (request.method === 'HEAD') return new Response(null, { headers })
    async function* decodeChunks() {
      for await (const chunk of chunks()) yield fromBase64(chunk)
    }
    let decoded = 0
    const body = streamFrom(decodeChunks())
      .pipeThrough(new DecompressionStream('gzip'))
      .pipeThrough(byteLimit(archiveLimit))
      .pipeThrough(
        new TransformStream<Uint8Array, Uint8Array>({
          transform(chunk, controller) {
            decoded += chunk.byteLength
            if (decoded > manifest.bytes) throw new Error('Archive size does not match the manifest')
            controller.enqueue(chunk)
          },
          flush() {
            if (decoded !== manifest.bytes) throw new Error('Archive size does not match the manifest')
            audit('archive-export-complete')
          },
        }),
      )
    audit('archive-export-start')
    return new Response(body, { headers })
  } catch (error) {
    if (error instanceof CapacityError) return reply(413, serverText.archiveLimit)
    return reply(503, serverText.unavailableArchive)
  }
}

export async function workshop(
  request: Request,
  actor: Actor | undefined,
  load: () => Promise<string>,
  db?: ArchiveDatabase,
) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return methodNotAllowed(['GET', 'HEAD'])
  const site = request.headers.get('Sec-Fetch-Site')
  if (site === 'cross-site' || site === 'same-site') return reply(403, serverText.noAccess)
  if (!actor) return reply(401, serverText.signIn)
  if (actor.role === 'reader') return reply(403, serverText.noAccess)
  const parameters = new URL(request.url).searchParams
  const containsArchive = parameters.has('archief')
  if (containsArchive && actor.role !== 'admin') return reply(403, serverText.noAccess)
  if (containsArchive && (!db || parameters.has('download')))
    return reply(404, serverText.archiveNotAvailable)
  const headers = new Headers(privateHeaders)
  headers.set('Content-Type', 'text/html; charset=utf-8')
  if (parameters.has('download'))
    headers.set('Content-Disposition', 'attachment; filename="Patroniem-werkplaats.html"')
  try {
    const html = await load()
    const position = markerIndex(html)
    if (request.method === 'HEAD') return new Response(null, { headers })
    if (!containsArchive) return new Response(html, { headers })
    const body = (await archivePage(db!, html, position)).pipeThrough(
      new TransformStream<Uint8Array, Uint8Array>({
        flush() {
          audit('archive-export-complete')
        },
      }),
    )
    audit('archive-export-start')
    return new Response(body, { headers })
  } catch (error) {
    if (error instanceof CapacityError) return reply(413, serverText.archiveLimit)
    return reply(503, serverText.temporaryWorkshop)
  }
}

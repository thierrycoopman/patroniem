import type { D1Database } from '@cloudflare/workers-types'

export async function archiveChunks(db: D1Database) {
  const manifest = await db
    .prepare('SELECT digest, parts FROM archive_manifest ORDER BY created DESC LIMIT 1')
    .first<{ digest: string; parts: number }>()
  if (!manifest || !/^[a-f0-9]{64}$/.test(manifest.digest)) throw Error('Missing archive')
  const { results } = await db
    .prepare('SELECT part,payload FROM archive_chunks WHERE digest=? ORDER BY part')
    .bind(manifest.digest)
    .all<{ part: number; payload: string }>()
  if (
    results.length !== manifest.parts ||
    results.some((row, i) => row.part !== i || !/^[a-zA-Z0-9+/]+=*$/.test(row.payload))
  )
    throw Error('Incomplete archive')
  return { manifest, results }
}
export async function archivePage(db: D1Database, html: string) {
  const { manifest, results } = await archiveChunks(db)
  const tag =
    '<script type="application/octet-stream" id="private-archive" data-digest="' +
    manifest.digest +
    '">' +
    results.map((row) => row.payload).join('.') +
    '</script>'
  return html.replace('<body>', () => '<body>' + tag)
}

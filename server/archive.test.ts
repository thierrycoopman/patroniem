import assert from 'node:assert/strict'
import test from 'node:test'
import { gzipSync } from 'node:zlib'
import { archiveChunks, archiveMarker, archivePage, downloadArchive, workshop } from './archive.ts'
import type { Statement } from './sql.ts'

const digest = 'a'.repeat(64)
const admin = { email: 'admin@example.test', role: 'admin' } as const
const editor = { email: 'editor@example.test', role: 'editor' } as const
const template = '<body>' + archiveMarker + '<main></main></body>'

function archive(rows: { part: number; payload: string }[], parts = rows.length, bytes = 2) {
  return {
    async first<T>() {
      return { digest, parts, bytes } as T
    },
    async all<T>({ parameters }: Statement) {
      const [key, first, limit] = parameters
      assert.equal(key, digest)
      return rows.filter(({ part }) => part >= Number(first)).slice(0, Number(limit)) as T[]
    },
  }
}

test('the private viewer receives ordered chunks without modifying the offline template', async () => {
  const page = await archivePage(
    archive([
      { part: 0, payload: 'YQ==' },
      { part: 1, payload: 'Yg==' },
    ]),
    template,
  )
  const html = await new Response(page).text()
  assert.match(html, /YQ==\.Yg==<\/script><main>/)
  assert.ok(!template.includes('private-archive'))
  assert.ok(!html.includes(archiveMarker))
})

test('the private viewer rejects incomplete archives, markup, noncanonical padding and absent markers', async () => {
  await assert.rejects(archivePage(archive([]), template), /Missing or invalid archive/)
  await assert.rejects(
    archivePage(archive([{ part: 0, payload: 'YQ==' }]), '<body>'),
    /Missing workshop archive marker/,
  )
  const incomplete = await archivePage(archive([{ part: 0, payload: 'YQ==' }], 2), template)
  await assert.rejects(new Response(incomplete).text(), /Incomplete archive/)
  for (const payload of ['</script>', 'YR==', 'YQ=', 'YQ==\n']) {
    const page = await archivePage(archive([{ part: 0, payload }]), template)
    await assert.rejects(new Response(page).text(), /Invalid archive/)
  }
  const overflow = archive([{ part: 0, payload: 'YQ==' }], 1, 64 * 1024 * 1024 + 1)
  await assert.rejects(archiveChunks(overflow), /Byte limit exceeded/)
})

test('archive download streams a gzip archive only to a same-origin administrator', async () => {
  const content = '0 HEAD\n0 TRLR\n'
  const compressed = gzipSync(content)
  const db = archive(
    [
      { part: 0, payload: compressed.subarray(0, 5).toString('base64') },
      { part: 1, payload: compressed.subarray(5).toString('base64') },
    ],
    2,
    content.length,
  )
  const request = (site?: string) =>
    new Request('https://example.test/api/archief', {
      headers: site ? { 'Sec-Fetch-Site': site } : undefined,
    })
  assert.equal((await downloadArchive(request('same-origin'), editor, db)).status, 403)
  assert.equal((await downloadArchive(request(), admin, db)).status, 403)
  const response = await downloadArchive(request('same-origin'), admin, db)
  assert.equal(await response.text(), content)
  assert.equal(response.headers.get('X-Archive-Digest'), digest)
  assert.match(response.headers.get('Vary')!, /Cf-Access-Jwt-Assertion/)
  assert.equal(response.headers.get('X-Frame-Options'), 'DENY')
  assert.equal(response.headers.get('Referrer-Policy'), 'no-referrer')
  assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff')
  assert.equal(response.headers.get('Cross-Origin-Resource-Policy'), 'same-origin')
})

test('the archive response stops if the physical decompression size exceeds its ceiling', async () => {
  const compressed = gzipSync(new Uint8Array(64 * 1024 * 1024 + 1))
  const db = archive([{ part: 0, payload: compressed.toString('base64') }], 1, 64 * 1024 * 1024)
  const response = await downloadArchive(
    new Request('https://example.test/api/archief', {
      headers: { 'Sec-Fetch-Site': 'same-origin' },
    }),
    admin,
    db,
  )
  const reader = response.body!.getReader()
  let total = 0
  await assert.rejects(async () => {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
    }
  }, /Byte limit exceeded/)
  assert.ok(total <= 64 * 1024 * 1024)
})

test('a workshop navigation can load the clean file without exposing archive chunks', async () => {
  const db = archive([{ part: 0, payload: 'YQ==' }])
  const request = (query: string, site = 'same-origin') =>
    new Request('https://example.test/api/werkplaats' + query, {
      headers: { 'Sec-Fetch-Site': site },
    })
  assert.equal((await workshop(request('', 'cross-site'), admin, async () => template, db)).status, 403)
  assert.equal((await workshop(request('?archief=1'), editor, async () => template, db)).status, 403)
  assert.equal(
    (await workshop(request('?archief=1&download=1'), admin, async () => template, db)).status,
    404,
  )
  assert.equal(
    await (await workshop(request('?download=1'), editor, async () => template, db)).text(),
    template,
  )
})

test('a download with an incorrect decoded length starts but never emits an export completion', async (t) => {
  const logs = t.mock.method(console, 'info', () => {})
  const text = '0 HEAD\n0 TRLR\n'
  const compressed = gzipSync(text).toString('base64')
  for (const bytes of [text.length - 1, text.length + 1]) {
    const db = archive([{ part: 0, payload: compressed }], 1, bytes)
    const request = new Request('https://example.test/api/archief', {
      headers: { 'Sec-Fetch-Site': 'same-origin' },
    })
    const response = await downloadArchive(request, admin, db)
    await assert.rejects(response.text(), /Archive size does not match the manifest/)
  }
  assert.deepEqual(
    logs.mock.calls.map(({ arguments: [line] }) => JSON.parse(line as string).event),
    ['archive-export-start', 'archive-export-start'],
  )
})

test('cancelling an export stops archive reads and emits no completion', async (t) => {
  const logs = t.mock.method(console, 'info', () => {})
  const payload = new Uint8Array(64 * 1024)
  const gzip = gzipSync(payload)
  const rows = Array.from(gzip, (byte, part) => ({ part, payload: Buffer.from([byte]).toString('base64') }))
  const fixture = archive(rows, rows.length, payload.byteLength)
  let reads = 0
  const db = {
    first: fixture.first,
    all<T>(query: Statement) {
      reads++
      return fixture.all<T>(query)
    },
  }
  const request = new Request('https://example.test/api/archief', {
    headers: { 'Sec-Fetch-Site': 'same-origin' },
  })
  const response = await downloadArchive(request, admin, db)
  await response.body!.cancel()
  assert.ok(reads < Math.ceil(rows.length / 8))
  assert.deepEqual(
    logs.mock.calls.map(({ arguments: [line] }) => JSON.parse(line as string).event),
    ['archive-export-start'],
  )
})

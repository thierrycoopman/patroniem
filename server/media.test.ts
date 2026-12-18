import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { Actor } from './api.ts'
import { extension, media, type MediaStore } from './media.ts'

const editor: Actor = { email: 'editor@example.test', role: 'editor' }
const reader: Actor = { email: 'reader@example.test', role: 'reader' }

const key = 'a'.repeat(64) + '.webp'
const original = 'b'.repeat(64) + '.jpg'
const pdf = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n')

test('guest delivery consults only the public index and protects private originals', async () => {
  const stored: MediaStore = {
    async get() {
      return new Uint8Array([0])
    },
    async put() {},
  }
  let allowed = true
  const store = { isPublicMedia: async (id: string) => allowed && id === key }
  const get = (id: string, actor?: Actor) =>
    media(new Request('https://example.test/api/media/' + id), store, actor, stored)
  assert.equal((await get(original)).status, 404)
  assert.equal((await get(original, reader)).status, 404)
  assert.equal((await get(original, editor)).status, 200)
  const published = await get(key)
  assert.equal(published.status, 200)
  assert.equal((await get(key, reader)).status, 200)
  assert.match(published.headers.get('Cache-Control')!, /no-store/)
  allowed = false
  assert.equal((await get(key)).status, 404)
})

test('uploads enforce length and file container boundaries before writing', async () => {
  let stored = 0
  const storage: MediaStore = {
    async get() {
      return null
    },
    async put(id, bytes) {
      assert.match(id, /^[a-f0-9]{64}\.pdf$/)
      assert.deepEqual(bytes, pdf)
      stored++
    },
  }
  const store = { isPublicMedia: async () => false }
  const post = (actor?: Actor, value: Uint8Array<ArrayBuffer> = pdf, length?: string) =>
    media(
      new Request('https://example.test/api/media/', {
        method: 'POST',
        body: value,
        headers: length === undefined ? undefined : { 'Content-Length': length },
      }),
      store,
      actor,
      storage,
    )
  assert.equal((await post(undefined)).status, 401)
  assert.equal((await post(reader)).status, 403)
  assert.equal((await post(editor, pdf, '-4')).status, 400)
  assert.equal((await post(editor, pdf, 'unknown')).status, 400)
  const tooLarge = await post(editor, pdf, String(26 * 1024 * 1024))
  assert.equal(tooLarge.status, 413)
  assert.match(tooLarge.headers.get('Content-Security-Policy')!, /sandbox/)
  assert.equal((await post(editor, new TextEncoder().encode('%PDF-1.7\n'))).status, 415)
  assert.equal((await post(editor, new TextEncoder().encode('<html>'))).status, 415)
  assert.equal((await post(editor)).status, 200)
  assert.equal(stored, 1)

  const webp = readFileSync('public/marie.webp')
  assert.equal(extension(webp), 'webp')
  assert.equal(extension(webp.subarray(0, 12)), undefined)
  assert.equal(extension(webp.subarray(0, -1)), undefined)
  assert.equal(extension(new Uint8Array([0xff, 0xd8, 0xff])), undefined)
  assert.equal(extension(new Uint8Array([0x89, 80, 78, 71, 13, 10, 26, 10])), undefined)
})

import assert from 'node:assert/strict'
import test from 'node:test'
import type { Correction } from '../src/model.ts'
import { corrections, type InboxStore } from './corrections.ts'

const admin = { email: 'admin@example.test', role: 'admin' } as const
const editor = { email: 'editor@example.test', role: 'editor' } as const

test('corrections validate, trim and cap visitor messages while keeping moderation private', async () => {
  const rows: Correction[] = []
  const store: InboxStore = {
    async add(item) {
      if (rows.length >= 1) return false
      rows.push(item)
      return true
    },
    async list() {
      return rows
    },
    async remove(id) {
      if (rows[0]?.id !== id) return false
      rows.shift()
      return true
    },
  }
  const guest = { personId: '  marie ', text: ' Dit is een test. ', kind: 'Verbetering' }
  const request = (method: string, body?: string, type = 'application/json') =>
    new Request('https://example.test/api/corrections', {
      method,
      body,
      headers: { 'Content-Type': type },
    })
  const post = (body: string, type?: string) => corrections(request('POST', body, type), undefined, store)

  assert.equal((await post(JSON.stringify(guest), 'text/plain')).status, 415)
  assert.equal((await post('{')).status, 400)
  assert.equal((await post(JSON.stringify({ ...guest, extra: 'x'.repeat(9_000) }))).status, 413)
  assert.equal((await post(JSON.stringify({ ...guest, kind: 'other' }))).status, 400)
  assert.equal((await post(JSON.stringify({ ...guest, text: '  ab  ' }))).status, 400)
  assert.equal((await post(JSON.stringify(guest))).status, 201)
  assert.equal(rows[0].personId, 'marie')
  assert.equal(rows[0].text, 'Dit is een test.')
  assert.equal((await post(JSON.stringify(guest))).status, 429)

  assert.equal((await corrections(request('GET'), undefined, store)).status, 401)
  assert.equal((await corrections(request('GET'), editor, store)).status, 403)
  assert.equal(
    (await corrections(request('DELETE', JSON.stringify({ id: 'incorrect' })), admin, store)).status,
    400,
  )
  assert.equal(
    (await corrections(request('DELETE', JSON.stringify({ id: rows[0].id })), editor, store)).status,
    403,
  )
  const response = await corrections(request('DELETE', JSON.stringify({ id: rows[0].id })), admin, store)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), [])
})

import assert from 'node:assert/strict'
import test from 'node:test'
import type { D1Database } from '@cloudflare/workers-types'
import { archivePage } from './archive.ts'

function archive(payload: string, part = 1) {
  const digest = 'a'.repeat(64)
  return {
    prepare: () => ({
      first: async () => ({ digest, parts: 2 }),
      bind: (key: string) => {
        assert.equal(key, digest)
        return {
          all: async () => ({
            results: [
              { part: 0, payload: 'YQ==' },
              { part, payload },
            ],
          }),
        }
      },
    }),
  } as unknown as D1Database
}

test('the private viewer receives ordered chunks without modifying the offline template', async () => {
  const template = '<body><main></main></body>'
  const page = await archivePage(archive('Yg=='), template)
  assert.ok(page.includes('YQ==.Yg==</script><main>'))
  assert.ok(!template.includes('private-archive'))
})

test('the private viewer rejects gaps and markup in archive chunks', async () => {
  await assert.rejects(archivePage(archive('Yg==', 2), '<body>'), /Incomplete archive/)
  await assert.rejects(archivePage(archive('</script>'), '<body>'), /Incomplete archive/)
})

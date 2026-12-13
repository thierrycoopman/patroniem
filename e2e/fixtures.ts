import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test'
import { createHash } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'
import { createLocalHandler } from '../server/local.ts'
import type { Sql, Statement } from '../server/sql.ts'
import { example } from '../src/workshop/example.ts'
import type { Tree } from '../src/model.ts'

export const workshopUrl = pathToFileURL(resolve('build/werkplaats.html')).href
export const fictionalImage = resolve('public/marie.webp')
export const syntheticNote = 'Fictieve oefening: controleer de vermelde geboorteplaats.'

export const fictionalArchive = Buffer.from(example)
export const fictionalArchiveDigest = createHash('sha256').update(fictionalArchive).digest('hex')

function privateArchive(): Pick<Sql, 'first' | 'all'> {
  const compressed = gzipSync(fictionalArchive)
  const middle = Math.floor(compressed.length / 2)
  const rows = [compressed.subarray(0, middle), compressed.subarray(middle)].map((chunk, part) => ({
    part,
    payload: chunk.toString('base64'),
  }))
  return {
    async first<T>({ text, parameters }: Statement) {
      if (!text.includes('FROM archive_manifest') || parameters.length)
        throw Error('Unexpected manifest query.')
      return { digest: fictionalArchiveDigest, parts: rows.length, bytes: fictionalArchive.length } as T
    },
    async all<T>({ text, parameters }: Statement) {
      const [digest, offset, limit] = parameters
      if (
        !text.includes('FROM archive_chunks') ||
        digest !== fictionalArchiveDigest ||
        typeof offset !== 'number' ||
        typeof limit !== 'number'
      )
        throw Error('Unexpected archive chunk query.')
      return rows.slice(offset, offset + limit) as T[]
    },
  }
}

function productionDocumentPolicy() {
  const headers = readFileSync(resolve('dist/_headers'), 'utf8')
  const name = 'content-security-policy:'
  const policies = headers
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.toLowerCase().startsWith(name))
  if (policies.length !== 1) throw Error('The built Pages headers must define one document CSP.')
  return policies[0].slice(name.length).trim()
}

type DraftState = {
  draft: Tree
  revision: number
  publishedRevision: number
}
type Fixtures = { browserErrors: void }

export const test = base.extend<Fixtures>({
  // eslint-disable-next-line no-empty-pattern -- Playwright requires a destructured fixture dependency list.
  baseURL: async ({}, use) => {
    if (process.env.PATRONIEM_TEST !== '1') throw Error('Playwright requires the in-memory local adapter.')
    const before = statSync('.local/media', { bigint: true, throwIfNoEntry: false })?.mtimeNs
    const policy = productionDocumentPolicy()
    const handle = await createLocalHandler({ archive: privateArchive() })
    const server = createServer((request, response) => {
      const path = (request.url || '/').split('?', 1)[0]
      if (request.headers['sec-fetch-dest'] === 'document' && path !== '/api' && !path.startsWith('/api/'))
        response.setHeader('Content-Security-Policy', policy)
      void handle(request, response)
    })
    try {
      await new Promise<void>((ready, reject) => {
        server.once('error', reject)
        server.listen(0, '127.0.0.1', () => {
          server.off('error', reject)
          ready()
        })
      })
      const address = server.address()
      if (typeof address !== 'object' || !address) throw Error('The preview did not open a loopback port.')
      await use('http://127.0.0.1:' + address.port)
    } finally {
      if (server.listening) {
        const closed = new Promise<void>((done, reject) => {
          server.close((error) => (error ? reject(error) : done()))
        })
        server.closeAllConnections()
        await closed
      }
      handle.close()
      expect(statSync('.local/media', { bigint: true, throwIfNoEntry: false })?.mtimeNs).toBe(before)
    }
  },
  browserErrors: [
    async ({ context }, use) => {
      const errors: string[] = []
      const watched = new WeakSet<Page>()
      function watch(page: Page) {
        if (watched.has(page)) return
        watched.add(page)
        page.on('pageerror', (error) => errors.push(page.url() + ': ' + error.message))
        page.on('console', (message) => {
          if (/content security policy|content-security-policy/i.test(message.text())) {
            errors.push(page.url() + ': ' + message.text())
          }
        })
      }
      context.on('page', watch)
      context.pages().forEach(watch)
      try {
        await use()
      } finally {
        context.off('page', watch)
        expect(errors, 'Uncaught browser errors and CSP violations').toEqual([])
      }
    },
    { auto: true },
  ],
})

export { expect }

export async function openAdmin(page: Page, path = '/beheer') {
  await page.goto(path)
  await page.getByRole('button', { name: 'Lokaal beheer openen' }).click()
  await expect(page.locator('.ad-main')).toBeVisible()
}

export async function openAdminMenu(page: Page) {
  const button = page.getByRole('button', { name: 'Menu van Beheer', exact: true })
  if ((await button.isVisible()) && (await button.getAttribute('aria-expanded')) === 'false') {
    await button.click()
  }
  return page.getByRole('navigation', { name: 'Beheer', exact: true })
}

export async function login(request: APIRequestContext, baseURL: string) {
  const response = await request.post('/api/session', { headers: { Origin: baseURL } })
  expect(response.ok()).toBe(true)
  expect(await response.json()).toMatchObject({ authenticated: true, role: 'admin' })
}

export async function draftState(request: APIRequestContext): Promise<DraftState> {
  const response = await request.get('/api/admin')
  expect(response.ok(), await response.text()).toBe(true)
  return response.json()
}

export async function publicTree(request: APIRequestContext): Promise<Tree> {
  const response = await request.get('/api/tree')
  expect(response.ok(), await response.text()).toBe(true)
  return response.json()
}

export async function saveDraft(request: APIRequestContext, baseURL: string, tree: Tree, revision: number) {
  const response = await request.post('/api/save', {
    headers: { Origin: baseURL },
    data: { tree, revision, label: 'Fictieve oefening' },
  })
  expect(response.ok(), await response.text()).toBe(true)
  return (await response.json()) as DraftState
}

export async function publish(request: APIRequestContext, baseURL: string, revision: number) {
  const response = await request.post('/api/publish', { headers: { Origin: baseURL }, data: { revision } })
  expect(response.ok(), await response.text()).toBe(true)
  return (await response.json()) as DraftState
}

export async function uploadFictionalImage(request: APIRequestContext, baseURL: string) {
  const response = await request.post('/api/media/', {
    headers: { Origin: baseURL, 'Content-Type': 'image/webp' },
    data: readFileSync(fictionalImage),
  })
  expect(response.ok(), await response.text()).toBe(true)
  return ((await response.json()) as { id: string }).id
}

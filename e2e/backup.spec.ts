import { readFileSync } from 'node:fs'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import type { Page } from '@playwright/test'
import type { Tree } from '../src/model.ts'
import {
  draftState,
  expect,
  fictionalArchive,
  openAdmin,
  publicTree,
  publish,
  saveDraft,
  test,
  uploadFictionalImage,
} from './fixtures.ts'

async function downloadZip(page: Page) {
  const started = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Concept downloaden als ZIP' }).click()
  const download = await started
  expect(download.suggestedFilename()).toMatch(/^familie-prive-\d{4}-\d{2}-\d{2}\.zip$/)
  return readFileSync(await download.path())
}

async function selectZip(page: Page, buffer: Buffer) {
  await page.getByLabel('Reservekopie kiezen').setInputFiles({
    name: 'fictieve-reservekopie.zip',
    mimeType: 'application/zip',
    buffer,
  })
  await page.getByRole('button', { name: 'Kopie nakijken en terugzetten' }).click()
}

test('exports a complete draft and restores it after confirming a different site name', async ({
  page,
  request: guest,
  baseURL,
}) => {
  await openAdmin(page, '/beheer/reservekopie')
  const working = await draftState(page.request)
  const key = await uploadFictionalImage(page.request, baseURL!)
  working.draft.sources.find(({ id }) => id === 'gezin')!.files = [{ view: key, caption: 'Fictieve foto' }]
  working.draft.people.find(({ id }) => id === 'marie')!.photo = '/api/media/' + key
  working.draft.siteYaml = '# Fictieve opmerking bij de website\n' + JSON.stringify(working.draft.site)
  const saved = await saveDraft(page.request, baseURL!, working.draft, working.revision)
  const live = await publish(page.request, baseURL!, saved.revision)
  await page.reload()
  const exported = await downloadZip(page)
  const files = unzipSync(exported)
  const manifest = JSON.parse(strFromU8(files['concept.json'])) as { version: number; tree: Tree }
  expect(manifest.version).toBe(1)
  expect(manifest.tree.site.title).toBe('Familie Lindendael')
  expect(strFromU8(files['site.yaml'])).toContain('# Fictieve opmerking bij de website')
  expect(strFromU8(files['artikels/1.md'])).toContain('Een zondag op de hoeve')
  expect(files['bronnen.yaml']).toBeDefined()
  expect(files['paginas/verhalen.yaml']).toBeDefined()
  expect(manifest.tree.sources.find(({ id }) => id === 'gezin')?.files?.[0].original).toBeUndefined()
  expect(files['media/' + key]).toBeDefined()
  expect(Buffer.from(files['origineel.ged'])).toEqual(fictionalArchive)
  expect((await guest.get('/api/media/' + key)).ok()).toBe(true)

  live.draft.site.title = 'Familie Oefenwijk'
  delete live.draft.siteYaml
  live.draft.sources.find(({ id }) => id === 'gezin')!.withdrawn = true
  delete live.draft.people.find(({ id }) => id === 'marie')!.photo
  const restricted = await saveDraft(page.request, baseURL!, live.draft, live.revision)
  await page.reload()
  await selectZip(page, exported)
  const confirmation = page.getByRole('dialog')
  await expect(confirmation).toContainText('Deze kopie heeft een andere websitenaam')
  await expect(confirmation).toContainText('Familie Lindendael')
  await expect(confirmation).toContainText('Familie Oefenwijk')
  const restoring = page.waitForResponse((response) => response.url().endsWith('/api/import-backup'))
  await confirmation.getByRole('button', { name: 'Kopie terugzetten' }).click()
  expect((await restoring).ok()).toBe(true)
  await expect(page.getByText('Teruggezet als concept. Kijk bronnen en verhalen opnieuw na.')).toBeVisible()

  const restored = await draftState(page.request)
  expect(restored.revision).toBeGreaterThan(restricted.revision)
  expect(restored.publishedRevision).toBe(live.publishedRevision)
  expect(restored.draft.site.title).toBe('Familie Lindendael')
  expect(restored.draft.siteYaml).toContain('# Fictieve opmerking bij de website')
  expect(restored.draft.sources.find(({ id }) => id === 'gezin')?.withdrawn).toBe(true)
  const publicView = await publicTree(guest)
  expect(publicView.sources.some(({ id }) => id === 'gezin')).toBe(false)
  expect(publicView.people.some(({ id }) => id === 'privaat')).toBe(false)
  expect(publicView.people.find(({ id }) => id === 'marie')?.photo).toBeUndefined()
  expect((await guest.get('/api/media/' + key)).status()).toBe(404)
})

test('rejects a damaged zip and a manifest with a nonlocal media URL before saving', async ({ page }) => {
  await openAdmin(page, '/beheer/reservekopie')
  const before = await draftState(page.request)
  const exported = await downloadZip(page)
  const writes: string[] = []
  page.on('request', (request) => {
    if (request.method() === 'POST' && /\/api\/(?:media|import-backup)/.test(request.url()))
      writes.push(request.url())
  })
  await selectZip(page, exported.subarray(0, exported.length - 22))
  const error = page.getByRole('alert')
  await expect(error).toContainText('Dit bestand is geen volledige, ondersteunde reservekopie.')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  const files = unzipSync(exported)
  const manifest = JSON.parse(strFromU8(files['concept.json'])) as { tree: Tree }
  manifest.tree.people[0].photo = 'https://other.example.test/fictional-image.webp'
  files['concept.json'] = strToU8(JSON.stringify(manifest))
  await selectZip(page, Buffer.from(zipSync(files)))
  await expect(error).toContainText('Controleer de instelling bij /people.')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(writes).toEqual([])
  expect((await draftState(page.request)).revision).toBe(before.revision)
})

import { draftState, expect, fictionalImage, openAdmin, saveDraft, test } from './fixtures.ts'

test('the mobile guide opens a topic and supports printing every chapter', async ({ page }) => {
  await page.goto('/beheer/handleiding')
  await page.getByText('Lokaal beheer openen').click()
  const guide = page.locator('.guide')
  await expect(guide.getByRole('searchbox')).toBeVisible()
  await expect(page.locator('.guide article:visible')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()!.width,
  )
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.guide article:visible')).toHaveCount(12)
  await page.emulateMedia({ media: 'screen' })
  await guide.getByRole('link', { name: /Een persoon en familieleden/ }).click()
  await expect(page.locator('.guide article:visible')).toHaveCount(1)
  await expect(guide.getByRole('link', { name: 'Ga naar personen' })).toHaveAttribute(
    'href',
    '/beheer/personen',
  )
})

test('uploads a fictional file through the media library and saves it as a draft', async ({ page }) => {
  await openAdmin(page, '/beheer/media')
  const main = page.locator('.ad-main')
  await main.getByText('Foto of document toevoegen', { exact: true }).click()
  await main.getByLabel('Titel (verplicht)', { exact: true }).fill('Familieportret uit 1890')
  await main.locator('input[type=file]').setInputFiles(fictionalImage)
  await expect(main.getByText(/Bestanden klaar/)).toBeVisible()
  await main.getByLabel('Bijschrift 1').fill('Marie in de tuin')
  await main.getByRole('button', { name: 'Concept opslaan' }).click()
  await expect(main.locator('.ad-record').first()).toContainText('Familieportret')
  const { draft } = await draftState(page.request)
  const source = draft.sources.find(({ title }) => title === 'Familieportret uit 1890')
  expect(source).toMatchObject({ approved: false, files: [{ caption: 'Marie in de tuin' }] })
  expect(source?.files?.[0].view).toMatch(/^[a-f0-9]{64}\.webp$/)
})

test('recovers the story editor across a reload and saves the heading', async ({ page }) => {
  await openAdmin(page, '/beheer/verhalen/nieuw')
  const main = page.locator('.ad-main')
  await main.getByLabel('Titel (verplicht)', { exact: true }).fill('Een feest in de tuin')
  await main.getByRole('textbox', { name: 'Tekst van het verhaal' }).fill('Een bijzonder feest')
  await main.getByRole('button', { name: 'Tussenkop' }).click()
  const warning = page.waitForEvent('dialog')
  const reloading = page.reload()
  const dialog = await warning
  expect(dialog.type()).toBe('beforeunload')
  await dialog.accept()
  await reloading
  await main.getByText('Verder schrijven').click()
  await expect(main.locator('.tiptap h2')).toHaveText('Een bijzonder feest')
  await main.getByLabel(/Tekst, afbeeldingen/).check()
  await main.getByRole('button', { name: 'Concept opslaan' }).click()
  await expect(main.locator('.ad-record').first()).toContainText('Een feest')
  const { draft } = await draftState(page.request)
  expect(draft.stories[0].text).toContain('## Een bijzonder feest')
})

test('builds a page with the selected story and publishes it through confirmation', async ({ page }) => {
  await openAdmin(page, '/beheer/website')
  const main = page.locator('.ad-main')
  const confirmation = page.getByRole('dialog')
  await main.getByRole('button', { name: 'Pagina’s' }).click()
  await main.getByText('Pagina toevoegen').click()
  await main.getByLabel('Paginatitel').last().fill('Familiefeesten')
  const last = main.locator('fieldset').last()
  await last.getByLabel('Tekst', { exact: true }).fill('Feesten door de jaren heen')
  await last.getByLabel('Soort onderdeel').selectOption('story')
  await last.getByText('Onderdeel toevoegen').click()
  await last.getByLabel('Verhaal kiezen').selectOption({ label: 'Een zondag op de hoeve' })
  await last.getByLabel('Verhaal omhoog').click()
  await last.getByText('Voorbeeld van de onderdelen').click()
  await expect(last.locator('.block-preview')).toContainText('Een zondag op de hoeve')
  await main.getByRole('button', { name: 'Concept opslaan' }).click()
  await expect(main.getByText('Opgeslagen als concept.')).toBeVisible()
  await page.goto('/beheer/publiceren')
  await main.getByRole('checkbox').check()
  await main.getByText('Nu publiceren').click()
  await confirmation.getByRole('button', { name: 'Nu publiceren' }).click()
  await expect(main.getByText('De meest recente versie staat online.')).toBeVisible()
  await page.goto('/')
  const menu = page.getByRole('button', { name: 'Menu' })
  if (await menu.isVisible()) await menu.click()
  await page.getByRole('link', { name: 'Familiefeesten' }).click()
  await page.locator('.content-link').first().click()
  await expect(page.getByRole('heading', { name: 'Een zondag op de hoeve' })).toBeVisible()
})

test('keeps an edited form when in-app navigation is cancelled', async ({ page }) => {
  await openAdmin(page, '/beheer/verhalen/nieuw')
  const title = page.getByLabel('Titel (verplicht)', { exact: true })
  await title.fill('Nog niet opgeslagen oefenverhaal')

  await page
    .getByRole('navigation', { name: 'Beheer', exact: true })
    .getByRole('link', { name: 'Personen' })
    .click()
  const confirmation = page.getByRole('dialog')
  await expect(confirmation).toContainText('Uw wijzigingen in dit scherm gaan verloren.')
  await confirmation.getByRole('button', { name: 'Verder werken' }).click()
  await expect(title).toHaveValue('Nog niet opgeslagen oefenverhaal')
  await page
    .getByRole('navigation', { name: 'Beheer', exact: true })
    .getByRole('link', { name: 'Personen' })
    .click()
  await confirmation.getByRole('button', { name: 'Bewerking verlaten' }).click()
  await expect(page).toHaveURL(/\/beheer\/personen$/)
})

test('compares a stale draft with the latest revision and reloads after confirmation', async ({
  page,
  baseURL,
}) => {
  await openAdmin(page, '/beheer/verhalen/nieuw')
  const title = page.getByLabel('Titel (verplicht)', { exact: true })
  await title.fill('Een lokaal oefenverhaal')
  const latest = await draftState(page.request)
  latest.draft.stories[0].title = 'De nieuwe gedeelde versie'
  await saveDraft(page.request, baseURL!, latest.draft, latest.revision)

  const save = page.waitForResponse(
    (response) => response.url().endsWith('/api/save') && response.status() === 409,
  )
  await page.getByRole('button', { name: 'Concept opslaan' }).click()
  await save
  await expect(page.getByRole('alert')).toContainText('Iemand anders heeft het concept intussen gewijzigd.')
  await expect(title).toHaveValue('Een lokaal oefenverhaal')
  await page.getByRole('button', { name: 'Wijzigingen bekijken' }).click()
  await expect(page.getByRole('heading', { name: 'Nieuwste concept' })).toBeVisible()
  await page.getByRole('button', { name: 'Laatste concept laden' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Laatste concept laden' }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.goto('/beheer/verhalen')
  await expect(page.locator('.ad-main')).toContainText('De nieuwe gedeelde versie')
})

test('editors can place a photograph and a story between paragraphs with a keyboard', async ({ page }) => {
  await openAdmin(page, '/beheer/verhalen/nieuw')
  const main = page.locator('.ad-main')
  await main.getByLabel('Titel (verplicht)', { exact: true }).fill('Familiegeschiedenis '.repeat(9))
  const editor = main.getByRole('textbox', { name: 'Tekst van het verhaal' })
  await editor.fill('De eerste alinea.')
  await editor.press('Enter')
  await page.keyboard.type('Tweede alinea.')
  await main.locator('summary').filter({ hasText: 'in de tekst' }).press('Enter')
  const list = main.locator('.placement-list')
  await list.getByRole('combobox', { name: 'Foto of document' }).selectOption('gezin')
  await list.getByLabel('Plaats in de tekst').selectOption('1')
  await list.getByRole('button', { name: 'In de tekst plaatsen' }).press('Enter')
  await list.locator('select').first().selectOption('story')
  await list.getByRole('combobox', { name: 'Verhaal', exact: true }).selectOption('atelier')
  await list.getByRole('button', { name: 'In de tekst plaatsen' }).press('Enter')
  const preview = main.locator('details').filter({ has: page.locator('.article-copy') })
  await preview.locator('summary').press('Enter')
  await expect(preview.locator('a[href="/bron/gezin"] img')).toBeVisible()
  await expect(preview.locator('a[href="/verhaal/atelier"]')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()!.width,
  )
  await main.getByRole('button', { name: 'Concept opslaan' }).click()
  await expect(main.locator('.ad-record').first()).toContainText('Familiegeschiedenis')
  const { draft } = await draftState(page.request)
  expect(draft.stories[0].placements).toEqual([
    { type: 'source', ref: 'gezin', after: 1 },
    { type: 'story', ref: 'atelier', after: 1 },
  ])
})

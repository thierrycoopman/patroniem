import { draftState, expect, login, openAdmin, publish, saveDraft, syntheticNote, test } from './fixtures.ts'

test('search a name and a period, then follow a household to its sources', async ({ page }) => {
  await page.goto('/')
  await page.getByPlaceholder('Voornaam of familienaam').fill('Marie de Wilde 1890-1910')
  await page.getByRole('button', { name: 'Zoeken', exact: true }).click()
  const matches = page.locator('.resultlist a')
  await expect(matches).toHaveCount(2)
  await matches.filter({ hasText: 'Jozef Maes' }).click()
  await page.getByRole('link', { name: 'Bronnen', exact: true }).click()
  await page
    .getByRole('link', { name: /Huwelijksakte/ })
    .first()
    .click()
  await expect(page.getByRole('heading', { name: /Huwelijksakte/ })).toBeVisible()
  await expect(page.locator('main')).toContainText('Getuige')
})

test('family navigation connects branches, people and charts without hidden records', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.wordmark')).toHaveText('Lindendael')
  await page.getByText('Alle takken', { exact: false }).first().click()
  await page.getByLabel('Zoek een familietak').fill('Lokeren')
  await page.locator('.branches a').first().click()
  await expect(page.locator('h1')).toContainText('Tak West')
  await expect(page.locator('main')).not.toContainText('Eliane')
  await page.locator('.branch-root a').first().click()
  await page.locator('.pf-heading a[href="/takken/west"]').click()
  await page.getByText('Stamboom bekijken').click()
  await expect(page).toHaveURL(/stamboom\/marie$/)
})

test('compares namesakes and omits a consumed period while keeping the other filters', async ({ page }) => {
  await page.goto('/zoeken?q=Marie')
  const results = page.locator('.resultlist')
  await expect(results.getByRole('link')).toHaveCount(2)
  const choices = results.getByRole('checkbox', { name: 'Vergelijk Marie de Wilde' })
  await choices.nth(0).check()
  await choices.nth(1).check()
  const comparison = page.locator('.comparison')
  await expect(comparison.locator('.card')).toHaveCount(2)
  await expect(comparison).toContainText('Lokeren')
  await expect(comparison).toContainText('Zele')
  await expect(comparison).toContainText('Jozef Maes')

  await page.goto('/zoeken?q=Marie+1910-1890&plaats=Lokeren&jaar=1874&familie=Jozef')
  await expect(page.getByText('Leefde in 1890–1910')).toBeVisible()
  await page.getByRole('link', { name: 'Periode wissen' }).click()
  const params = new URL(page.url()).searchParams
  expect(Object.fromEntries(params)).toEqual({
    q: 'Marie',
    plaats: 'Lokeren',
    jaar: '1874',
    familie: 'Jozef',
  })
  await expect(results.getByRole('link')).toHaveCount(1)
})

test('treats a four-digit fictional postal code as a location term', async ({ page, baseURL }) => {
  await login(page.request, baseURL!)
  const { draft, revision } = await draftState(page.request)
  draft.people.find(({ id }) => id === 'marie')!.birthPlace = '9999 Oefenwijk'
  const saved = await saveDraft(page.request, baseURL!, draft, revision)
  await publish(page.request, baseURL!, saved.revision)
  await page.goto('/zoeken?q=Marie+9999')
  const results = page.locator('.resultlist')
  await expect(results.getByRole('link')).toHaveCount(1)
  await expect(results).toContainText('9999 Oefenwijk')
  await expect(page.getByRole('link', { name: 'Periode wissen' })).toHaveCount(0)
})

test('follows a kinship path and changes between pedigree and fan without losing context', async ({
  page,
}) => {
  await page.goto('/verwantschap/marie')
  await page.getByPlaceholder('Naam, plaats of jaar').fill('Jozef Maes')
  await page.getByRole('button', { name: /Jozef Maes/ }).click()
  await expect(page.locator('.pf-kin ol li')).toHaveCount(2)
  await expect(page.locator('.pf-kin ol')).toContainText('Marie de Wilde')
  await expect(page.locator('.pf-kin ol')).toContainText('Jozef Maes')
  await expect(page.locator('.pf-kin').getByRole('link', { name: /Huwelijksakte/ })).toBeVisible()
  await page.goto('/stamboom/marie?van=jozef')
  await page.getByRole('button', { name: 'Kwartierstaat', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Kwartierstaat van Marie de Wilde' })).toBeVisible()
  await page.getByRole('button', { name: 'Waaier', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Kwartierwaaier van Marie de Wilde' })).toBeVisible()
  expect(new URL(page.url()).searchParams.get('van')).toBe('jozef')
  await expect(page.getByRole('link', { name: 'Terug naar Jozef Maes' })).toHaveAttribute(
    'href',
    '/stamboom/jozef',
  )
})

test('a printed page keeps the record and leaves the screen controls out', async ({ page }) => {
  await page.goto('/persoon/marie')
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.mast .wordmark')).toBeVisible()
  await expect(page.locator('.mast nav')).toBeHidden()
  await expect(page.locator('.pf-tabs')).toBeHidden()
  await expect(page.locator('main button:visible')).toHaveCount(0)
  await expect(page.locator('main .person svg:last-child:not(:first-child):visible')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Marie de Wilde', level: 1 })).toBeVisible()
  await expect(page.locator('main')).toContainText('Huwelijksakte van Marie en Jozef')
  await page.emulateMedia({ media: 'screen' })

  // A wide screen shows the diagram and a phone the list; paper always gets the list by generation.
  await page.goto('/stamboom/marie')
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.pf-canvas')).toBeHidden()
  await expect(page.locator('.pf-generation:visible')).toHaveCount(3)
  await expect(page.locator('.pf-generation').last()).toContainText('Leonie Vermeulen')
  await page.emulateMedia({ media: 'screen' })

  await page.goto('/stamboom/marie?weergave=waaier')
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.pf-fan svg')).toBeVisible()
  await expect(page.locator('.pf-pedigree ol li')).toHaveCount(7)
})

test('discovers collections, places, surnames and public-only statistics', async ({ page, request }) => {
  await page.goto('/collecties')
  await expect(page.getByRole('heading', { name: 'Familiealbum' })).toBeVisible()
  await page.getByRole('link', { name: /Het gezin Maes bij de hoeve/ }).click()
  await expect(page.getByRole('heading', { name: 'Het gezin Maes bij de hoeve' })).toBeVisible()
  await page.goto('/plaatsen')
  await page.getByRole('link', { name: /Lokeren/ }).click()
  await expect(page.getByRole('heading', { name: 'Lokeren', exact: true })).toBeVisible()
  await page.goto('/familienamen')
  await page.getByRole('link', { name: /^de Wilde\s*\d/ }).click()
  await expect(page.getByRole('heading', { name: 'de Wilde', exact: true })).toBeVisible()
  await page.goto('/statistieken')
  await expect(page.getByRole('heading', { name: 'Geboortejaar per eeuw' })).toBeVisible()
  const projected = await (await request.get('/api/tree')).json()
  await expect(
    page.getByRole('link', { name: new RegExp('^Personen\\s*' + projected.people.length + '$') }),
  ).toBeVisible()
  await expect(page.locator('main')).not.toContainText('Eliane')
})

test('a visitor correction reaches the signed-in inbox and can be resolved there', async ({ page }) => {
  await page.goto('/persoon/marie')
  await page
    .getByText('Klopt er iets niet? Meld een fout of vraag een verwijdering aan', { exact: true })
    .click()
  await page.getByLabel(/Wat moet er veranderen bij Marie/).fill(syntheticNote)
  await page.getByRole('button', { name: 'Melding versturen' }).click()
  await expect(page.locator('.correction').getByRole('status')).toContainText(
    'De beheerder heeft uw melding ontvangen',
  )
  await openAdmin(page, '/beheer/meldingen')
  const notification = page.locator('article').filter({ hasText: syntheticNote })
  await expect(notification).toBeVisible()
  await expect(notification.getByRole('link', { name: 'Fiche van Marie de Wilde openen' })).toHaveAttribute(
    'href',
    '/beheer/personen/marie',
  )
  await notification.getByRole('button', { name: 'Afgehandeld en verwijderen' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Afgehandeld en verwijderen' }).click()
  await expect(page.getByText('Er zijn geen openstaande meldingen.')).toBeVisible()
})

test('article photographs link to a reviewed detail and disappear when it is withdrawn', async ({
  page,
  baseURL,
}) => {
  await login(page.request, baseURL!)
  const { draft, revision } = await draftState(page.request)
  const story = draft.stories.find((s) => s.id === 'hoeve')!
  story.placements = [
    { type: 'source', ref: 'gezin', detail: 'huwelijk', after: 1 },
    { type: 'story', ref: 'atelier', after: 2 },
  ]
  story.relatedSources = ['gezin']
  const saved = await saveDraft(page.request, baseURL!, draft, revision)
  await publish(page.request, baseURL!, saved.revision)
  await page.goto('/verhaal/hoeve')
  const photo = page.locator('.article-media a')
  await expect(photo).toHaveAttribute('href', '/bron/huwelijk')
  await expect(photo.locator('img')).toHaveAttribute('src', '/familie.webp')
  await expect(page.locator('.article-copy a[href="/verhaal/atelier"]')).toBeVisible()
  await expect(page.locator('.reading a[href="/bron/gezin"]')).toHaveCount(0)
  const current = await draftState(page.request)
  current.draft.sources.find((s) => s.id === 'huwelijk')!.withdrawn = true
  await saveDraft(page.request, baseURL!, current.draft, current.revision)
  await page.reload()
  await expect(page.locator('.article-copy')).toBeVisible()
  await expect(photo).toHaveCount(0)
  await expect(page.locator('.reading a[href="/bron/gezin"]')).toHaveCount(0)
})

test('long menus wrap whole links and illustrated Markdown uses the larger scan', async ({
  page,
  baseURL,
}) => {
  await login(page.request, baseURL!)
  const { draft, revision } = await draftState(page.request)
  const story = draft.stories.find((s) => s.id === 'hoeve')!
  story.format = 'markdown'
  story.text = '# Het erf\n\n> Een herinnering\n\n- De schuur\n- Het huis\n\nEen **oude** boom.'
  story.placements = [{ type: 'source', ref: 'gezin', detail: 'huwelijk', after: 2 }]
  draft.sources.find((s) => s.id === 'huwelijk')!.image = '/marie.webp'
  for (const [i, title] of [
    'Verhalen',
    'Familiebrieven',
    'Vereniging',
    'Kronieken',
    'Beeldarchief',
    'Getuigenissen',
  ].entries()) {
    const id = 'rubriek' + i
    draft.site.pages.push({ id, title, blocks: [{ type: 'story', ref: story.id }] })
    draft.site.navigation.push(`page:${id}`)
  }
  const saved = await saveDraft(page.request, baseURL!, draft, revision)
  await publish(page.request, baseURL!, saved.revision)
  await page.goto('/verhaal/hoeve')
  await expect(page.locator('.article-media img')).toHaveAttribute('src', '/marie.webp')
  await expect(page.locator('.reading h1')).toHaveCount(1)
  await expect(page.locator('.article-copy h2')).toHaveText('Het erf')
  await expect(page.locator('.article-copy blockquote')).toContainText('Een herinnering')
  await expect(page.locator('.article-copy li')).toHaveCount(2)
  await page.evaluate(() => document.fonts.ready)
  const toggle = page.locator('.burger')
  if (await toggle.isVisible()) await toggle.press('Enter')
  await expect(page.locator('#hoofdnavigatie')).toContainText('Getuigenissen')
  expect(
    await page.locator('#hoofdnavigatie a').evaluateAll((links) =>
      links.every((link) => {
        const range = document.createRange()
        range.selectNodeContents(link.lastChild!)
        return range.getClientRects().length <= 1
      }),
    ),
  ).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

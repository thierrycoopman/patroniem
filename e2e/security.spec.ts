import {
  draftState,
  expect,
  fictionalArchive,
  fictionalArchiveDigest,
  login,
  openAdmin,
  publicTree,
  publish,
  saveDraft,
  test,
  uploadFictionalImage,
} from './fixtures.ts'

test('published data excludes private profiles and guest access to private APIs', async ({ request }) => {
  const data = await (await request.get('/api/tree')).text()
  expect(data).not.toContain('Eliane')
  expect(data).not.toContain('privaat')
  expect(data).toContain('Lindendael')
  for (const name of ['admin', 'preview', 'corrections', 'werkplaats']) {
    expect((await request.get('/api/' + name)).status()).toBe(401)
  }
})

test('the local workshop requires a signed-in preview session before opening or downloading', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.getByText('Werkplaats')).toHaveCount(0)
  for (const path of ['/werkplaats', '/werkplaats.html']) {
    await page.goto(path)
    await expect(page).toHaveURL(/\/beheer\/werkplaats$/)
    await expect(page.getByText('Probeer een voorbeeldbestand')).toHaveCount(0)
  }
  await page.goto('/beheer/inlezen')
  await page.getByText('Lokaal beheer openen').click()
  await page.getByText('Open de GEDCOM-werkplaats').click()
  await expect(page).toHaveURL(/\/beheer\/werkplaats$/)
  await page.getByText('Werkplaats openen').waitFor()
  const download = page.waitForEvent('download')
  await page.getByText('Downloaden voor gebruik zonder internet').click()
  expect((await download).suggestedFilename()).toBe('Patroniem-werkplaats.html')
  await page.goto('/api/werkplaats')
  await expect(page.getByText('Probeer een voorbeeldbestand')).toBeVisible()
})

test('a guest cannot mutate the draft or access private routes', async ({ page, request, baseURL }) => {
  const headers = { Origin: baseURL! }
  for (const action of ['save', 'publish', 'restore', 'import-backup', 'media/']) {
    expect((await request.post('/api/' + action, { headers, data: {} })).status(), action).toBe(401)
  }
  expect((await request.delete('/api/corrections', { headers, data: { id: 'voorbeeld' } })).status()).toBe(
    401,
  )

  const denied = page.waitForResponse((response) => response.url().endsWith('/api/preview'))
  const document = await page.goto('/?preview=1')
  expect(document?.headers()['content-security-policy']).toContain("default-src 'none'")
  expect(document?.headers()['content-security-policy']).not.toContain("'unsafe-eval'")
  expect((await denied).status()).toBe(401)
  await expect(page.getByRole('alert')).toContainText(
    'Het voorbeeld van het concept kon niet worden geladen.',
  )
})

test('a configured private archive denies guests and downloads for the signed-in administrator', async ({
  page,
  request: guest,
  baseURL,
}) => {
  const headers = { 'Sec-Fetch-Site': 'same-origin' }
  const denied = await guest.get('/api/archief', { headers })
  expect(denied.status()).toBe(403)
  expect(denied.headers()['cache-control']).toContain('no-store')
  expect(denied.headers()['x-archive-digest']).toBeUndefined()

  await login(page.request, baseURL!)
  const response = await page.request.get('/api/archief', { headers })
  expect(response.status()).toBe(200)
  expect(response.headers()['content-type']).toBe('application/octet-stream')
  expect(response.headers()['content-disposition']).toBe('attachment; filename="origineel.ged"')
  expect(response.headers()['x-archive-digest']).toBe(fictionalArchiveDigest)
  expect(await response.body()).toEqual(fictionalArchive)
})

test('ordinary editor requests require the site origin and leave the draft unchanged otherwise', async ({
  request,
  baseURL,
}) => {
  await login(request, baseURL!)
  const { revision, draft } = await draftState(request)
  for (const action of ['save', 'publish', 'restore', 'import-backup']) {
    const response = await request.post('/api/' + action, {
      headers: { Origin: 'https://other.example.test' },
      data: { revision, tree: draft, label: 'Fictieve oefening', id: revision },
    })
    expect(response.status(), action).toBe(403)
  }
  expect((await draftState(request)).revision).toBe(revision)
})

test('logout erases temporary editor drafts and ends access in the same tab', async ({ page }) => {
  await openAdmin(page)
  await page.evaluate(() => {
    sessionStorage.setItem('patroniem-draft-stories-nieuw', 'Fictieve oefening')
    sessionStorage.setItem('unrelated-preference', 'bewaren')
  })
  await page.getByRole('button', { name: 'Afmelden' }).click()
  await expect(page).toHaveURL(/\/$/)
  expect(await page.evaluate(() => sessionStorage.getItem('patroniem-draft-stories-nieuw'))).toBeNull()
  expect(await page.evaluate(() => sessionStorage.getItem('unrelated-preference'))).toBe('bewaren')
  expect((await page.request.get('/api/admin')).status()).toBe(401)
})

test('editorial draft edits preserve published media and explicit withdrawal removes it immediately', async ({
  page,
  request: guest,
  baseURL,
}) => {
  await login(page.request, baseURL!)
  const key = await uploadFictionalImage(page.request, baseURL!)
  expect((await guest.get('/api/media/' + key)).status()).toBe(404)
  const initial = await draftState(page.request)
  const fixture = initial.draft.sources.find(({ id }) => id === 'gezin')!
  fixture.files = [{ view: key, caption: 'Fictieve foto' }]
  const ready = await saveDraft(page.request, baseURL!, initial.draft, initial.revision)
  const live = await publish(page.request, baseURL!, ready.revision)
  expect((await guest.get('/api/media/' + key)).ok()).toBe(true)

  const edited = live.draft.sources.find(({ id }) => id === 'gezin')!
  edited.title = 'Nog niet gepubliceerde oefentitel'
  edited.approved = false
  await saveDraft(page.request, baseURL!, live.draft, live.revision)
  expect((await publicTree(guest)).sources.find(({ id }) => id === 'gezin')?.title).toBe(
    'Het gezin Maes bij de hoeve',
  )
  expect((await guest.get('/api/media/' + key)).ok()).toBe(true)

  await page.goto('/beheer/bronnen/gezin')
  await page.getByRole('button', { name: 'Meteen offline halen' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Meteen offline halen' }).click()
  await expect
    .poll(async () => (await publicTree(guest)).sources.some(({ id }) => id === 'gezin'))
    .toBe(false)
  const denied = await guest.get('/api/media/' + key)
  expect(denied.status()).toBe(404)
  expect(denied.headers()['cache-control']).toContain('no-store')
})

test('living, unknown and withdrawn people are omitted together with their links and evidence', async ({
  page,
  request: guest,
  baseURL,
}) => {
  await login(page.request, baseURL!)
  const current = await draftState(page.request)
  expect(current.draft.people.find(({ id }) => id === 'privaat')?.status).toBe('living')
  const original = current.draft.people.find(({ id }) => id === 'marie')!
  const unknown = {
    ...original,
    id: 'onbekend-fixture',
    first: 'Onbekend-fixture',
    status: 'unknown' as const,
    private: false,
    death: '',
    parents: [],
    partners: [],
    events: [],
  }
  const withdrawn = {
    ...original,
    id: 'ingetrokken-fixture',
    first: 'Ingetrokken-fixture',
    withdrawn: true,
    parents: [],
    partners: [],
    events: [],
  }
  original.partners.push(unknown.id, withdrawn.id, 'privaat')
  current.draft.people.push(unknown, withdrawn)
  const hidden = current.draft.sources.find(({ id }) => id === 'huwelijk')!
  hidden.participants.push({ personId: unknown.id, role: 'Fictieve getuige' })
  const saved = await saveDraft(page.request, baseURL!, current.draft, current.revision)
  await publish(page.request, baseURL!, saved.revision)

  const data = await publicTree(guest)
  const names = data.people.map(({ id }) => id)
  expect(names).toContain('marie')
  expect(names).not.toContain('privaat')
  expect(names).not.toContain(unknown.id)
  expect(names).not.toContain(withdrawn.id)
  expect(data.people.find(({ id }) => id === 'marie')?.partners).toEqual(['jozef'])
  expect(data.sources.some(({ id }) => id === hidden.id)).toBe(false)
  const response = JSON.stringify(data)
  for (const id of ['privaat', unknown.id, withdrawn.id]) expect(response).not.toContain(JSON.stringify(id))
  await page.goto('/zoeken?q=ingetrokken-fixture')
  await expect(page.getByText('Geen personen gevonden.')).toBeVisible()
})

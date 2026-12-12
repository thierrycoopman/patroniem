import { test, expect } from '@playwright/test'
import { pathToFileURL } from 'node:url'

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

test('published data excludes private profiles and guest access to private APIs', async ({ request }) => {
  const data = await (await request.get('/api/tree')).text()
  expect(data).not.toContain('Eliane')
  expect(data).not.toContain('privaat')
  expect(data).toContain('Lindendael')
  for (const name of ['admin', 'preview', 'corrections', 'werkplaats']) {
    expect((await request.get('/api/' + name)).status()).toBe(401)
  }
})

test('the offline download opens a family without a network', async ({ context, page }) => {
  const requests: string[] = []
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) requests.push(req.url())
  })
  await context.setOffline(true)
  await page.goto(pathToFileURL('build/werkplaats.html').href)
  await page.getByText('Probeer een voorbeeldbestand').click()
  await expect(page.getByText('GEDCOM 7.0 · 6 personen')).toBeVisible()
  await page.getByText('Stamboom bekijken', { exact: true }).click()
  await expect(page.locator('.research .resultlist a')).toHaveCount(6)
  await page.locator('.research .resultlist a').first().click()
  await expect(page.locator('.research h1,.research h2').first()).toBeVisible()
  expect(requests).toEqual([])
})

test('only signed-in administrators can open or download the workshop', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('Werkplaats')).toHaveCount(0)
  for (const path of ['/werkplaats', '/werkplaats.html']) {
    await page.goto(path)
    await expect(page).toHaveURL(/\/beheer\/werkplaats$/)
    await expect(page.getByText('Probeer een voorbeeldbestand')).toHaveCount(0)
  }
  await page.goto('/beheer/inlezen')
  await page.getByText('Lokaal beheer openen').click()
  await page.getByText('Naar de zelfstandige GEDCOM-werkplaats').click()
  await expect(page).toHaveURL(/\/beheer\/werkplaats$/)
  await page.getByText('Werkplaats openen').waitFor()
  const download = page.waitForEvent('download')
  await page.getByText('Downloaden voor offline gebruik').click()
  expect((await download).suggestedFilename()).toBe('Patroniem-werkplaats.html')
  await page.goto('/api/werkplaats')
  await expect(page.getByText('Probeer een voorbeeldbestand')).toBeVisible()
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

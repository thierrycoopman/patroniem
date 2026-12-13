import { readFileSync } from 'node:fs'
import { parse } from '../src/workshop/codec.ts'
import { example } from '../src/workshop/example.ts'

import { expect, test, workshopUrl } from './fixtures.ts'

test('the offline download opens a family without a network', async ({ context, page }) => {
  const requests: string[] = []
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) requests.push(req.url())
  })
  await context.setOffline(true)
  await page.goto(workshopUrl)
  await page.getByText('Probeer een voorbeeldbestand').click()
  await expect(page.getByText('GEDCOM 7.0 · 6 personen')).toBeVisible()
  await page.getByText('Stamboom bekijken', { exact: true }).click()
  const research = page.locator('.research')
  await expect(research.locator('.resultlist a')).toHaveCount(6)
  await research.locator('.resultlist a[href="/persoon/I1"]').click()
  await expect(research.getByRole('heading', { name: 'Marie de Wilde', exact: true })).toBeVisible()
  await research.getByRole('button', { name: 'Vorige', exact: true }).click()
  await expect(research.getByRole('heading', { name: 'Personen zoeken', exact: true })).toBeVisible()
  expect(requests).toEqual([])
})

test('repairs missing reciprocal links and the trailer in a fictional file', async ({ page }) => {
  const incomplete = example.replace('1 CHIL @I1@\n', '').replace('0 TRLR\n', '')
  await page.goto(workshopUrl)
  await page.locator('input[type=file]').setInputFiles({
    name: 'oefening.ged',
    mimeType: 'text/plain',
    buffer: Buffer.from(incomplete),
  })
  await expect(page.getByRole('heading', { name: 'Bestandscontrole' })).toBeVisible()
  await expect(page.getByText('2 aandachtspunten', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Zoek ontbrekende gezinskoppelingen en afsluitregel' }).click()
  await page.getByRole('button', { name: '2 ontbrekende regels aanvullen' }).click()
  await expect(page.getByText('Geen problemen gevonden bij de basiscontrole.')).toBeVisible()
  await expect(page.locator('.wk-status')).toContainText('Ontbrekende regels aangevuld')
})

test('merges namesakes, splits a fact, and undoes only the split without changing the task', async ({
  page,
}) => {
  await page.goto(workshopUrl)
  await page.getByRole('button', { name: 'Probeer een voorbeeldbestand' }).click()
  const tasks = page.getByRole('navigation', { name: 'Gereedschap' })
  const merge = tasks.getByRole('button', { name: 'Samenvoegen' })
  const split = tasks.getByRole('button', { name: 'Opsplitsen' })
  await merge.click()
  await page.locator('.wk-content').getByRole('button', { name: 'Vergelijken', exact: true }).click()
  await page.getByRole('button', { name: 'Ja, samenvoegen' }).click()
  await expect(page.locator('.wk-bar')).toContainText('5 personen')
  await expect(page.locator('.wk-status')).toContainText('Personen samengevoegd')
  await expect(merge).toHaveAttribute('aria-current', 'page')

  await split.click()
  await page.getByRole('button', { name: /Marie de Wilde.*@I1@/ }).click()
  await page.getByLabel('Naam van de tweede persoon').fill('Nora /Oefening/')
  await page.getByRole('checkbox', { name: /Beroep.*Weefster/ }).check()
  await page.locator('.wk-content').getByRole('button', { name: 'Opsplitsen', exact: true }).click()
  await expect(page.locator('.wk-bar')).toContainText('6 personen')
  await expect(page.locator('.wk-status')).toContainText('Persoon opgesplitst')
  await expect(split).toHaveAttribute('aria-current', 'page')
  await page.getByRole('button', { name: 'Ongedaan maken' }).click()
  await expect(page.locator('.wk-bar')).toContainText('5 personen')
  await expect(split).toHaveAttribute('aria-current', 'page')
})

test('extracts an ancestor branch and exports a compatible private copy', async ({ page }) => {
  await page.goto(workshopUrl)
  await page.getByRole('button', { name: 'Probeer een voorbeeldbestand' }).click()
  const tasks = page.getByRole('navigation', { name: 'Gereedschap' })
  await tasks.getByRole('button', { name: 'Tak opslaan' }).click()
  await page.getByRole('button', { name: /Marie de Wilde.*@I1@/ }).click()
  await page.getByLabel('Stappen vanaf de gekozen persoon').selectOption('1')
  await expect(page.getByRole('heading', { name: /in deze tak/ })).toBeVisible()
  const branch = page.waitForEvent('download')
  await page.getByRole('checkbox', { name: /Ik maak een privékopie/ }).check()
  await page.locator('.wk-content').getByRole('button', { name: 'Tak opslaan', exact: true }).click()
  const extracted = await branch
  expect(extracted.suggestedFilename()).toMatch(/-familietak\.ged$/)
  const subtree = parse(readFileSync(await extracted.path(), 'utf8'))
  expect(subtree.blocked).toBe(false)
  expect(subtree.people.map(({ id }) => id)).toEqual(expect.arrayContaining(['@I1@', '@I2@', '@I3@']))
  expect(subtree.people.some(({ id }) => id === '@I6@')).toBe(false)

  await tasks.getByRole('button', { name: 'Omzetten' }).click()
  await page.getByLabel('Bestandsversie').selectOption('5.5.1')
  await page.getByRole('button', { name: 'Kopie voorbereiden' }).click()
  await page.getByRole('checkbox', { name: /Ik maak een privékopie/ }).check()
  const exported = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Kopie downloaden' }).click()
  const copy = await exported
  expect(copy.suggestedFilename()).toMatch(/-5\.5\.1\.ged$/)
  const converted = parse(readFileSync(await copy.path(), 'utf8'))
  expect(converted.version).toBe('5.5.1')
  expect(converted.people).toHaveLength(6)
  expect(converted.blocked).toBe(false)
})

test('private death review explains estimates and keeps the selected thresholds on return', async ({
  page,
}) => {
  await page.goto(workshopUrl)
  await page.getByText('Probeer een voorbeeldbestand').click()
  await page.getByText('Stamboom bekijken', { exact: true }).click()
  await page.getByRole('link', { name: 'Overlijden beoordelen' }).click()
  await page.getByRole('combobox', { name: 'Selectie' }).selectOption('birth')
  const panel = page.locator('.wk-deaths')
  await expect(panel.locator('.wk-row')).toHaveCount(5)
  await panel.locator('summary').press('Enter')
  await panel.getByRole('spinbutton').first().fill('150')
  await expect(panel.locator('.wk-row')).toHaveCount(4)
  await panel.locator('.wk-row').first().press('Enter')
  await page.getByRole('button', { name: 'Vorige', exact: true }).click()
  await expect(panel.locator('.wk-row')).toHaveCount(4)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

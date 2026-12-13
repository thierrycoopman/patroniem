import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test, expect, type Page } from '@playwright/test'

// The administrator is older and not technical, and visitors of every age read these pages. These checks keep
// the WCAG 2.2 AA basics from regressing; docs/design/experience.md lists what still needs a person to test.
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const visitor = [
  '/',
  '/zoeken?q=marie',
  '/zoeken?q=zzz',
  '/takken',
  '/familienamen',
  '/plaatsen',
  '/statistieken',
  '/collecties',
  '/persoon/marie',
  '/persoon/marie/levensloop',
  '/persoon/marie/bronnen',
  '/stamboom/marie',
  '/stamboom/marie?weergave=kwartierstaat',
  '/verwantschap/marie',
  '/bestaat-niet',
]
const admin = [
  '/beheer',
  '/beheer/handleiding',
  '/beheer/personen',
  '/beheer/personen/marie',
  '/beheer/inlezen',
  '/beheer/verhalen/nieuw',
  '/beheer/media',
  '/beheer/bronnen',
  '/beheer/website',
  '/beheer/meldingen',
  '/beheer/geschiedenis',
  '/beheer/reservekopie',
  '/beheer/publiceren',
]

async function signIn(page: Page) {
  await page.goto('/beheer')
  await page.getByRole('button', { name: 'Lokaal beheer openen' }).click()
  await expect(page.getByRole('navigation', { name: 'Beheer' })).toBeVisible()
}
async function violations(page: Page) {
  await page.addScriptTag({ content: axe })
  return page.evaluate(async () => {
    const run = (window as unknown as { axe: { run: (context: Document, options: object) => Promise<any> } })
      .axe.run
    const result = await run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    })
    return result.violations.map(
      (v: { id: string; nodes: { target: string[] }[] }) =>
        v.id + ': ' + v.nodes.map((n) => n.target.join(' ')).join(', '),
    )
  })
}
const widest = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth)

for (const [name, width, height] of [
  ['desktop', 1280, 900],
  ['phone', 390, 844],
] as const)
  test(`no automatic accessibility failures on ${name}`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width, height })
    const found: string[] = []
    const scan = async (path: string) => {
      await page.goto(path)
      await expect(page.locator('main :is(h1, h2)').first()).toBeVisible()
      for (const violation of await violations(page)) found.push(path + ' → ' + violation)
    }
    for (const path of visitor) await scan(path)
    await signIn(page)
    for (const path of admin) await scan(path)
    expect(found).toEqual([])
  })

test('every page has its own title and announces itself after navigation', async ({ page }) => {
  test.setTimeout(60_000)
  const titles = new Map<string, string>()
  for (const path of visitor.filter((path) => !path.includes('zzz'))) {
    await page.goto(path)
    await expect(page.locator('main h1').first()).toBeVisible()
    if (path !== '/') await expect(page).toHaveTitle(/ · .* · /)
    titles.set(path, await page.title())
  }
  expect(new Set(titles.values()).size).toBe(titles.size)

  await page.goto('/')
  await page
    .getByRole('navigation', { name: 'Hoofdnavigatie' })
    .getByRole('link', { name: 'Familietakken' })
    .click()
  await expect(page).toHaveTitle(/^Familietakken · /)
  await expect(page.locator('main')).toBeFocused()
  await expect(page.getByRole('status').filter({ hasText: 'Pagina geopend: Familietakken' })).toHaveCount(1)

  await signIn(page)
  await page.getByRole('navigation', { name: 'Beheer' }).getByRole('link', { name: 'Personen' }).click()
  await expect(page).toHaveTitle(/^Personen · /)
})

test('saving a person without a name shows the problem and goes to the field', async ({ page }) => {
  await signIn(page)
  await page.goto('/beheer/personen/nieuw')
  await page.getByRole('button', { name: 'Concept opslaan' }).click()
  const alert = page.getByRole('alert')
  await expect(alert).toBeInViewport({ ratio: 1 })
  const first = page.getByLabel('Voornamen', { exact: true })
  await expect(first).toBeFocused()
  await expect(first).toHaveAttribute('aria-invalid', 'true')
  await first.fill('Anna')
  await expect(first).not.toHaveAttribute('aria-invalid', 'true')
})

for (const [name, width, height] of [
  ['desktop', 1280, 900],
  ['phone', 390, 844],
] as const)
  test(`the save bar never covers the field that has keyboard focus on ${name}`, async ({ page }) => {
    test.setTimeout(60_000)
    await page.setViewportSize({ width, height })
    await signIn(page)
    for (const path of ['/beheer/personen/marie', '/beheer/website']) {
      await page.goto(path)
      const bar = page.locator('.ad-sticky')
      await expect(bar).toBeVisible()
      await page.locator('main').focus()
      const hidden: string[] = []
      for (let stop = 0; stop < 120; stop++) {
        await page.keyboard.press('Tab')
        const state = await page.evaluate(() => {
          const active = document.activeElement as HTMLElement
          const bar = document.querySelector('.ad-sticky')!
          if (!active || active === document.body) return { done: true }
          if (bar.contains(active) || !document.querySelector('main')!.contains(active))
            return { done: bar.contains(active) }
          const box = active.getBoundingClientRect()
          const top = bar.getBoundingClientRect().top
          // Hidden when more than half of the control sits under the bar.
          return { done: false, hidden: box.top + box.height / 2 > top, label: active.outerHTML.slice(0, 90) }
        })
        if (state.hidden) hidden.push(state.label!)
        if (state.done) break
      }
      expect(hidden, path).toEqual([])
    }
  })

test('pages reflow at 320 pixels and with the largest reading size', async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width: 320, height: 600 })
  await page.addInitScript(() => localStorage.setItem('lettergrootte', '23'))
  for (const path of visitor.filter((path) => !path.startsWith('/stamboom'))) {
    await page.goto(path)
    await expect(page.locator('main h1').first()).toBeVisible()
    expect(await widest(page), path).toBeLessThanOrEqual(320)
  }
  await signIn(page)
  for (const path of admin) {
    await page.goto(path)
    await expect(page.locator('main h2').first()).toBeVisible()
    expect(await widest(page), path).toBeLessThanOrEqual(320)
  }
})

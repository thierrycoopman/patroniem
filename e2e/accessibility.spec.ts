import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { test, expect, openAdminMenu, login } from './fixtures.ts'

// The administrator is older and not technical, and visitors of every age read these pages. These checks keep
// the WCAG 2.2 AA basics from regressing; docs/design/experience.md lists what still needs a person to test.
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
  await expect(page.locator('.ad-main')).toBeVisible()
}
async function violations(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  return result.violations.map(
    ({ id, nodes }) => id + ': ' + nodes.map(({ target }) => target.join(' ')).join(', '),
  )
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
  await expect(page.locator('main h1')).toBeVisible()
  const menu = page.getByRole('button', { name: 'Menu', exact: true })
  if (await menu.isVisible()) await menu.click()
  await page
    .getByRole('navigation', { name: 'Hoofdnavigatie' })
    .getByRole('link', { name: 'Familietakken' })
    .click()
  await expect(page).toHaveTitle(/^Familietakken · /)
  await expect(page.locator('main')).toBeFocused()
  await expect(page.getByRole('status').filter({ hasText: 'Pagina geopend: Familietakken' })).toHaveCount(1)

  await signIn(page)
  await (await openAdminMenu(page)).getByRole('link', { name: 'Personen' }).click()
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
  await page.addInitScript(() => localStorage.setItem('lettergrootte', 'extra-large'))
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

test('narrow administration keeps headings on screen and the menu works with a keyboard', async ({
  page,
  baseURL,
}) => {
  const width = page.viewportSize()!.width
  test.skip(width > 390, 'The mobile projects cover both narrow viewports.')
  test.setTimeout(60_000)
  await page.setViewportSize({ width, height: width === 320 ? 568 : 844 })
  if (width === 320) await page.addInitScript(() => localStorage.setItem('lettergrootte', 'extra-large'))
  await login(page.request, baseURL!)

  const navigation = page.getByRole('navigation', { name: 'Beheer', exact: true })
  const toggle = page.getByRole('button', { name: 'Menu van Beheer' })
  for (const path of [...admin, '/beheer/personen/nieuw']) {
    await page.goto(path)
    await expect(page.locator('.ad-main h2').first(), path).toBeInViewport({ ratio: 1 })
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await expect(navigation).toBeHidden()
    expect(await widest(page), path).toBeLessThanOrEqual(width)
  }

  await page.goto('/beheer')
  await expect(page.locator('.ad-menu-bar')).toContainText('Overzicht')
  await toggle.focus()
  await page.keyboard.press('Enter')
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect(navigation).toBeVisible()
  const targets = [toggle, ...(await navigation.getByRole('link').all())]
  for (const target of targets) {
    const box = await target.boundingBox()
    expect(box!.width).toBeGreaterThanOrEqual(44)
    expect(box!.height).toBeGreaterThanOrEqual(44)
  }
  await expect(navigation.getByText('Website en beheer', { exact: true })).toBeVisible()
  expect(await widest(page)).toBeLessThanOrEqual(width)

  const people = navigation.getByRole('link', { name: 'Personen', exact: true })
  await people.focus()
  await page.keyboard.press('Escape')
  await expect(toggle).toBeFocused()
  await expect(navigation).toBeHidden()
  await toggle.press('Enter')
  await people.press('Enter')
  await expect(page).toHaveURL(/\/beheer\/personen$/)
  await expect(page.locator('main')).toBeFocused()
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(navigation).toBeHidden()
  await expect(page.locator('.ad-menu-bar')).toContainText('Personen')
})

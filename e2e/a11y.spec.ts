import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { expect, login, openAdmin, test, workshopUrl } from './fixtures.ts'

const wcagAA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

async function assertAxe(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(wcagAA).analyze()
  const failures = violations.flatMap(({ id, nodes }) =>
    nodes.map(({ target, failureSummary }) => ({ id, target, failureSummary })),
  )
  expect(failures, 'WCAG A/AA failures on ' + page.url()).toEqual([])
}

async function assertHeadings(page: Page) {
  const headings = await page
    .locator('h1:visible, h2:visible, h3:visible, h4:visible, h5:visible, h6:visible')
    .evaluateAll((elements) =>
      elements.map((element) => ({
        level: Number(element.tagName[1]),
        text: element.textContent?.trim() || '',
      })),
    )
  expect(headings.filter(({ level }) => level === 1)).toHaveLength(1)
  expect(headings[0]?.level).toBe(1)
  for (let index = 1; index < headings.length; index++) {
    expect(headings[index].level, 'Heading level at ' + headings[index].text).toBeLessThanOrEqual(
      headings[index - 1].level + 1,
    )
  }
}

async function assertReflow(page: Page) {
  const widths = await page.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth,
  }))
  expect(widths.document, 'Page scroll width on ' + page.url()).toBeLessThanOrEqual(widths.viewport)
}

async function assertTouchTarget(target: Locator) {
  await expect(target).toBeVisible()
  const size = await target.boundingBox()
  expect(size?.width, 'Target width').toBeGreaterThanOrEqual(44)
  expect(size?.height, 'Target height').toBeGreaterThanOrEqual(44)
}

async function assertSkipFocus(page: Page) {
  const skip = page.getByRole('link', { name: 'Naar de inhoud' })
  await page.keyboard.press('Tab')
  await expect(skip).toBeFocused()
  const focus = await skip.evaluate((element) => {
    const css = getComputedStyle(element)
    function luminance(value: string) {
      const match = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(value)
      if (!match) throw Error('Expected computed RGB: ' + value)
      const [r, g, b] = match.slice(1).map((component) => {
        const channel = Number(component) / 255
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const colors = [luminance(css.outlineColor), luminance(css.backgroundColor)].sort((a, b) => b - a)
    return {
      width: parseFloat(css.outlineWidth),
      style: css.outlineStyle,
      offset: parseFloat(css.outlineOffset),
      contrast: (colors[0] + 0.05) / (colors[1] + 0.05),
    }
  })
  expect(focus.width).toBeGreaterThanOrEqual(2)
  expect(focus.style).not.toBe('none')
  expect(focus.offset).toBeLessThan(0)
  expect(focus.contrast).toBeGreaterThanOrEqual(3)
}

for (const theme of ['linde', 'inkt']) {
  test(
    'WCAG 2.2 A/AA across visitor, family, administration and workshop routes in ' + theme,
    async ({ page, baseURL }) => {
      await page.addInitScript((name) => localStorage.setItem('thema', name), theme)
      await login(page.request, baseURL!)
      const routes = [
        { path: '/', heading: 'Wie zoekt u?' },
        { path: '/zoeken?q=Marie', heading: 'Personen zoeken' },
        { path: '/persoon/marie', heading: 'Marie de Wilde' },
        { path: '/stamboom/marie', heading: 'Marie de Wilde' },
        { path: '/stamboom/marie?weergave=waaier', heading: 'Kwartierwaaier van Marie de Wilde' },
        { path: '/beheer/website', heading: 'Website instellen' },
        { path: '/beheer/werkplaats', heading: 'GEDCOM-werkplaats' },
        { path: '/api/werkplaats', heading: 'GEDCOM-werkplaats' },
      ]
      for (const { path, heading } of routes) {
        await test.step(path, async () => {
          await page.goto(path)
          await expect(page.getByRole('heading', { name: heading, exact: true }).first()).toBeVisible()
          await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
          await assertAxe(page)
          await assertHeadings(page)
          await assertReflow(page)
        })
      }
    },
  )
}

test('standalone workshop and Research are accessible without the hosting shell', async ({ page }) => {
  await page.goto(workshopUrl)
  await page.getByRole('button', { name: 'Probeer een voorbeeldbestand' }).click()
  await expect(page.getByRole('heading', { name: 'Bestandscontrole' })).toBeVisible()
  await assertAxe(page)
  await assertHeadings(page)
  await assertReflow(page)
  const buttons = page.getByRole('navigation', { name: 'Gereedschap' }).getByRole('button')
  if (page.viewportSize()!.width <= 390) {
    for (const button of await buttons.all()) await assertTouchTarget(button)
  }
  await buttons.filter({ hasText: 'Stamboom bekijken' }).click()
  await expect(page.getByRole('heading', { name: 'Personen zoeken' })).toBeVisible()
  await assertAxe(page)
  await assertHeadings(page)
  await assertReflow(page)
})

test('keyboard skip link has a visible contrast-checked focus ring and transfers focus', async ({ page }) => {
  await page.goto('/')
  await assertSkipFocus(page)
  await page.keyboard.press('Enter')
  await expect(page.locator('#inhoud')).toBeFocused()
  await expect(page).toHaveURL(/#inhoud$/)
})

test('Extra groot and forced colours preserve reflow and mobile controls', async ({ page }) => {
  await page.goto('/zoeken?q=Marie')
  const preferences = page.getByRole('button', { name: 'Leesvoorkeuren' })
  if (page.viewportSize()!.width <= 390) await assertTouchTarget(preferences)
  await preferences.click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('radio', { name: 'Extra groot' }).check()
  await dialog.getByRole('radio', { name: /Inkt/ }).check()
  await dialog.getByRole('button', { name: 'Klaar' }).click()
  await expect(page.locator('html')).toHaveCSS('font-size', '23px')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'inkt')
  await assertReflow(page)

  await page.emulateMedia({ forcedColors: 'active' })
  expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true)
  await assertReflow(page)
  if (page.viewportSize()!.width <= 390) {
    await assertTouchTarget(page.locator('.compare-target').first())
    await assertTouchTarget(page.getByRole('button', { name: 'Zoeken', exact: true }))
  }
  await openAdmin(page, '/beheer/handleiding')
  await expect(page.locator('.admin')).toHaveCSS('font-size', '23px')
  await assertReflow(page)
})

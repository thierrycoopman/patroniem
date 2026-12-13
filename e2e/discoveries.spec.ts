import AxeBuilder from '@axe-core/playwright'
import { test, expect, login, draftState, saveDraft, publish } from './fixtures.ts'

test('family time distinguishes named people, carries a source back and follows the witness', async ({
  page,
}) => {
  await page.goto('/persoon/marie/levensloop')
  const time = page.locator('.pf-time')
  const summary = time.locator('summary')
  await summary.focus()
  await page.keyboard.press('Enter')
  const years = page.getByRole('slider', { name: /Jaar in het leven/ })
  await expect(years).toHaveValue('1898')
  await expect(time.locator('[data-named=true]')).toHaveCount(3)
  await expect(time.locator('.pf-life').filter({ hasText: 'Karel' })).toContainText('Getuige')
  await expect(time.locator('.pf-life').filter({ hasText: 'Anna' })).not.toContainText('In de bron')
  await years.press('ArrowRight')
  await expect(years).toHaveValue('1899')
  await expect(time.locator('[data-named=true]')).toHaveCount(0)
  await time.getByRole('button', { name: /1910/ }).click()
  await expect(years).toHaveValue('1910')
  await expect(time.locator('.pf-life').filter({ hasText: 'Alice' })).toContainText('Dochter')
  await time.getByRole('link', { name: /Het gezin Maes/ }).click()
  await page.getByRole('link', { name: 'Terug naar familiefoto van Marie de Wilde' }).click()
  await expect(summary).toBeFocused()
  await expect(years).toHaveValue('1910')
  await time.getByRole('button', { name: /1898/ }).click()
  await time.getByRole('link', { name: /Huwelijksakte/ }).click()
  await page.getByText('Wie zien we terug?', { exact: true }).click()
  const table = page.locator('.pf-compare')
  await expect(table.locator('div.pf-match')).toHaveCount(2)
  await expect(table.locator('div.pf-match').first()).toContainText('Bruid')
  await expect(table.locator('div.pf-match').first()).toContainText('Moeder')
  await expect(table).not.toContainText('Karel')
  await page.getByText('Hoe zijn ze verwant?', { exact: true }).click()
  await page.locator('.pf-pair select').last().selectOption('karel')
  await expect(page.locator('.pf-route a')).toHaveText([
    'Marie de Wilde',
    'Anna Lindendael',
    'Louis Lindendael',
    'Karel Lindendael',
  ])
  await page.getByRole('link', { name: 'Bekijk de verwantschap' }).click()
  await expect(page).toHaveURL(/verwantschap\/marie\?met=karel/)
})

test('discoveries reflow with a long surname, extra-large text and both themes', async ({
  page,
  baseURL,
}) => {
  await login(page.request, baseURL!)
  const { draft, revision } = await draftState(page.request)
  draft.people[0].last = 'Lindendael-Vermeulenhuizen-Vandenberghe'
  const saved = await saveDraft(page.request, baseURL!, draft, revision)
  await publish(page.request, baseURL!, saved.revision)
  for (const [route, theme] of [
    ['/persoon/marie/levensloop', 'linde'],
    ['/bron/huwelijk', 'inkt'],
  ]) {
    await page.goto('/')
    await page.evaluate((name) => {
      localStorage.setItem('thema', name)
      localStorage.setItem('lettergrootte', 'extra-large')
    }, theme)
    await page.goto(route)
    await page.locator('.pf-discovery summary').first().waitFor()
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await expect(page.locator('html')).toHaveAttribute('data-text-size', 'extra-large')
    for (const element of await page.locator('.pf-discovery summary').all()) await element.click()
    await expect(page.locator('.pf-discovery').first()).toContainText('Lindendael-Vermeulenhuizen')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([])

    await page.emulateMedia({ media: 'print' })
    await expect(page.locator('.pf-discovery:visible')).toHaveCount(0)
    if (route === '/bron/huwelijk') {
      await expect(page.locator('.pf-citation')).toBeVisible()
      await expect(page.locator('.pf-mentioned')).toBeVisible()
    } else {
      await expect(page.locator('.pf-event-date').first()).toBeVisible()
    }
    await page.emulateMedia({ media: 'screen' })
  }
})

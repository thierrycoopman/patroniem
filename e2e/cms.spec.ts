import { test, expect } from '@playwright/test'

test('the mobile guide opens a topic and supports printing every chapter', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/beheer/handleiding')
  await page.getByText('Lokaal beheer openen').click()
  const guide = page.locator('.guide')
  await expect(guide.getByRole('searchbox')).toBeVisible()
  await expect(page.locator('.guide article:visible')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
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

import { expect, test } from './fixtures.ts'

test('first response stays generic and the visitor view provides links and headings', async ({
  page,
  request,
}) => {
  const response = await request.get('/persoon/marie?van=fictional')
  expect(response.headers()['x-robots-tag']).toBe('noindex')
  expect(response.headers()['cache-control']).toBe('private, no-store')
  const shell = await response.text()
  expect(shell).toContain('lang="nl"')
  expect(shell).toContain('name="robots" content="noindex"')
  expect(shell).not.toMatch(/Marie|fictional|canonical|ld\+json|og:|<h1|<a /i)
  await page.goto('/persoon/marie')
  await expect(page).toHaveTitle(/Marie de Wilde/)
  await expect(page.locator('main h1')).toContainText('Marie')
  await expect(page.locator('main a[href^="/persoon/"]').first()).toBeVisible()
  await expect(page.locator('img:not([alt])')).toHaveCount(0)
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex')
  const robots = await request.get('/robots.txt')
  expect(robots.headers()['content-type']).toContain('text/plain')
  expect(await robots.text()).toBe('User-agent: *\nDisallow:\n')
  for (const path of ['/sitemap.xml', '/getperson.php?personID=fictional']) {
    const result = await request.get(path)
    expect(result.status()).toBe(404)
    expect(await result.text()).toBe('')
  }
})

test('anonymous invite-only previews never request a tree or reflect the URL', async ({ page }) => {
  const calls: string[] = []
  await page.route('**/api/**', (route) => {
    calls.push(new URL(route.request().url()).pathname)
    return route.fulfill({ json: { magic: true, inviteOnly: true, authenticated: false } })
  })
  await page.goto('/verhaal/fictional-secret?preview=1&q=fictional-query')
  await expect(page.locator('input[type=email]')).toBeVisible()
  expect(calls).toEqual(['/api/session'])
  expect(await page.content()).not.toMatch(/fictional-|preview=1|canonical|ld\+json|og:title/)
})

test('missing routes preserve accessible navigation without echoing unverified names', async ({ page }) => {
  const response = await page.goto('/fictional-missing')
  expect(response?.status()).toBe(404)
  await expect(page.locator('main h1')).toBeVisible()
  for (const path of ['/familienaam/fictional-secret', '/plaats/fictional-secret', '/persoon/privaat']) {
    await page.goto(path)
    await expect(page.locator('main h1')).toBeVisible()
    expect(await page.content()).not.toMatch(/fictional-secret|privaat|Eliane/)
  }
})

import { test, expect } from '@playwright/test'

test('an administrator confirms a link explicitly and reviews a pasted list', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  let signedIn = false
  let commits = 0
  await page.route('**/api/session', (route) =>
    route.fulfill({
      json: { magic: true, inviteOnly: true, authenticated: signedIn, role: signedIn ? 'admin' : 'guest' },
    }),
  )
  await page.route('**/api/auth/verify', (route) => {
    expect(route.request().postDataJSON()).toEqual({ token: 'fictional' })
    signedIn = true
    return route.fulfill({ json: { ok: true } })
  })
  await page.route('**/api/users', (route) => route.fulfill({ json: { users: [] } }))
  await page.route('**/api/users/bulk', (route) => {
    const { mode, text } = route.request().postDataJSON()
    expect(text).toContain('reader@example.org')
    if (mode === 'commit') commits++
    return route.fulfill({
      json: { rows: [{ email: 'reader@example.org', line: 1, status: mode === 'commit' ? 'added' : 'new' }] },
    })
  })
  // Use a fictional preview editor session for the existing CMS endpoints.
  await page.request.post('/api/session', { headers: { Origin: new URL(baseURL!).origin } })
  await page.goto('/aanmelden#token=fictional')
  const confirm = page.getByRole('button', { name: 'Aanmelden', exact: true })
  await expect(confirm).toBeVisible()
  expect(page.url()).not.toContain('fictional')
  expect(signedIn).toBe(false)
  await confirm.press('Enter')
  await expect(page).toHaveURL(/\/$/)
  await page.goto('/beheer/gebruikers')
  const input = page.getByLabel('Eén e-mailadres per regel')
  await input.fill('reader@example.org')
  await page.getByRole('button', { name: 'Lijst controleren' }).press('Enter')
  await expect(page.getByText('Controleer de lijst')).toBeVisible()
  expect(commits).toBe(0)
  await page.getByRole('button', { name: '1 lezer toevoegen' }).press('Enter')
  await expect(page.getByText('1 lezer toegevoegd.')).toBeVisible()
  expect(commits).toBe(1)
  await expect(input).toHaveValue('')
})

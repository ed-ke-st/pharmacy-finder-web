import { expect, test } from '@playwright/test'

test('offers a standalone manifest and works offline after the first visit', async ({
  context,
  page,
}) => {
  await page.route('https://tiles.openfreemap.org/**', (route) => route.abort())
  await page.goto('/')

  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
    'href',
    '/icons/pharmacy-180.png',
  )
  const manifestUrl = await page.locator('link[rel="manifest"]').getAttribute('href')
  const manifestResponse = await page.request.get(manifestUrl!)
  expect(manifestResponse.ok()).toBe(true)
  expect(await manifestResponse.json()).toMatchObject({
    start_url: '/',
    display: 'standalone',
    icons: expect.arrayContaining([
      expect.objectContaining({ sizes: '192x192' }),
      expect.objectContaining({ sizes: '512x512' }),
    ]),
  })

  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)

  await context.setOffline(true)
  await page.reload()
  const search = page.getByRole('searchbox')
  await search.fill('Ii')
  await search.press('Enter')
  await expect(page.getByRole('heading', { name: 'Nearest to the centre of Ii' })).toBeVisible()
})

test('opens the browser install prompt only when the user asks', async ({ page }) => {
  await page.route('https://tiles.openfreemap.org/**', (route) => route.abort())
  await page.goto('/')
  const install = page.getByRole('button', { name: 'Install Pharmacy Finder' })

  // Emulate the browser making installation available. The native dialog sits outside the page.
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true })
    Object.defineProperty(event, 'prompt', {
      value: async () => {
        document.documentElement.dataset.installRequested = 'true'
      },
    })
    window.dispatchEvent(event)
  })

  await expect(install).toBeVisible()
  await expect(page.locator('html')).not.toHaveAttribute('data-install-requested', 'true')
  await install.click()
  await expect(page.locator('html')).toHaveAttribute('data-install-requested', 'true')
  await expect(install).toHaveCount(0)
})

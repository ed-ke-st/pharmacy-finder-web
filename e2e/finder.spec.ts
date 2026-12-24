import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

// A public landmark (Helsinki Central Station), not anyone's own location.
const STATION = { latitude: 60.1719, longitude: 24.9414, accuracy: 25 }
const APP = 'http://localhost:4173/'
const TILES = 'https://tiles.openfreemap.org/'

// These tests intercept requests to exercise specific network failures.
test.use({ serviceWorkers: 'block' })

const locate = (page: Page) => page.getByRole('button', { name: 'Use my location' })
const resultHeading = (page: Page) => page.getByRole('heading', { level: 2 })
const violations = async (page: Page) =>
  (
    await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .analyze()
  ).violations.map((v) => v.id)

// A small stand-in style. Tests must not load a free public service, and stay the same offline.
test.beforeEach(async ({ page }) => {
  await page.route(`${TILES}styles/**`, (route) =>
    route.fulfill({
      json: {
        version: 8,
        sources: { base: { type: 'vector', tiles: [`${TILES}test/{z}/{x}/{y}.pbf`], maxzoom: 14 } },
        layers: [
          { id: 'land', type: 'background', paint: { 'background-color': '#ddd' } },
          { id: 'water', type: 'fill', source: 'base', 'source-layer': 'water' },
        ],
      },
    }),
  )
  await page.route(`${TILES}test/**`, (route) => route.fulfill({ status: 204 }))
})

async function useStation(page: Page) {
  await page.context().grantPermissions(['geolocation'])
  await page.context().setGeolocation(STATION)
}

test('shows the nearest pharmacies as pins, and shares only coarse map tiles', async ({ page }) => {
  await useStation(page)
  const requests: string[] = []
  page.on('request', (request) => requests.push(request.url()))

  await page.goto('/')
  await locate(page).click()
  await expect(resultHeading(page)).toContainText('Nearest to you')
  await expect(resultHeading(page)).toBeFocused()

  const pins = page.locator('.maplibregl-marker button')
  await expect(pins).toHaveCount(4)
  await expect(pins.first()).toBeInViewport({ ratio: 1 })
  // Pressing a pin opens the matching details.
  const second = page.getByRole('listitem').nth(1).getByRole('button')
  await expect(second).toHaveAttribute('aria-expanded', 'false')
  await expect(async () => {
    await pins.nth(1).click({ timeout: 1000 })
    await expect(second).toHaveAttribute('aria-expanded', 'true', { timeout: 500 })
  }).toPass()

  const outside = requests.filter((url) => !url.startsWith(APP) && /^https?:/.test(url))
  expect(outside.filter((url) => !url.startsWith(TILES))).toEqual([])
  expect(requests.filter((url) => url.includes('60.17'))).toEqual([])
  // At zoom 14 a tile is about 1.2 km wide here, so the map host never sees a finer area.
  const zooms = outside.flatMap((url) => /test\/(\d+)\//.exec(url)?.[1] ?? []).map(Number)
  expect(zooms.length).toBeGreaterThan(0)
  expect(Math.max(...zooms)).toBeLessThanOrEqual(14)
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0)
})

test('keeps the chosen pin in the gap between the panels on a scrolled phone', async ({ page }) => {
  await useStation(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 700 })
  await page.goto('/')
  await locate(page).click()
  await expect(page.locator('.maplibregl-marker button')).toHaveCount(4)
  await page.evaluate(() => window.scrollTo(0, 60))
  await page.getByRole('listitem').nth(3).getByRole('button').click()
  await expect(async () => {
    const pin = (await page.locator('.maplibregl-marker button').nth(3).boundingBox())!
    const search = (await page.getByRole('searchbox').boundingBox())!
    const panel = (await resultHeading(page).boundingBox())!
    expect(pin.y).toBeGreaterThan(search.y + search.height)
    expect(pin.y + pin.height).toBeLessThan(panel.y)
  }).toPass({ timeout: 5000 })
})

test('pulses only the nearest pin, for under five seconds, and not with reduced motion', async ({
  page,
}) => {
  await useStation(page)
  await page.goto('/')
  await locate(page).click()
  const pulse = page.locator('[data-pulse] > span')
  await expect(pulse).toHaveCount(1)
  const motion = () =>
    pulse.evaluate((element) => {
      const style = getComputedStyle(element)
      return {
        name: style.animationName,
        seconds: parseFloat(style.animationDuration) * Number(style.animationIterationCount),
      }
    })
  expect(await motion()).toMatchObject({ name: 'nearest' })
  expect((await motion()).seconds).toBeLessThan(5)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await motion()).toMatchObject({ name: 'none' })
})

test('works at 400% zoom, and the map has buttons for zooming', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 320, height: 256 }) // 1280 x 1024 at 400%
  await page.goto('/')
  await page.getByRole('searchbox').fill('inari')
  await page.keyboard.press('Enter')
  await expect(resultHeading(page)).toBeFocused()
  await expect(resultHeading(page)).toBeInViewport()
  // Playwright refuses to click anything that is covered, so these also check for overlap.
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await page.getByRole('button', { name: 'Zoom out' }).click()
  await page.getByRole('link', { name: 'OpenFreeMap' }).click({ trial: true })
})

test('keeps the zoom buttons clear of an error, and moves the map without dragging', async ({
  page,
  context,
}) => {
  await context.clearPermissions()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('searchbox').fill('kallio')
  await page.keyboard.press('Enter')
  await locate(page).click()
  await expect(page.getByText('Location access is off')).toBeVisible()
  await page.getByRole('button', { name: 'Zoom in' }).click()

  const pin = page.locator('.maplibregl-marker').first()
  const before = (await pin.boundingBox())!
  const gap = (await page.getByRole('button', { name: 'Zoom out' }).boundingBox())!
  await page.mouse.click(60, gap.y + gap.height / 2)
  await expect.poll(async () => (await pin.boundingBox())!.x).not.toBeCloseTo(before.x, 0)
})

test('submits the exact town even when a larger town shares its prefix', async ({ page }) => {
  await page.goto('/')
  const search = page.getByRole('searchbox')
  await search.fill('Tervo')
  await search.press('Enter')
  await expect(resultHeading(page)).toContainText('Nearest to the centre of Tervo')
  await expect(resultHeading(page)).not.toContainText('Tervola')
})

test('explains a denied permission and works by keyboard alone', async ({ page, context }) => {
  await context.clearPermissions()
  await page.goto('/')
  await expect(locate(page)).toBeVisible()
  await locate(page).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Location access is off')).toBeVisible()

  await page.keyboard.press('Tab')
  await page.keyboard.type('abo')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Turku', exact: true })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(resultHeading(page)).toContainText('Nearest to the centre of Turku')
  await expect(resultHeading(page)).toBeFocused()

  // Closed details stay out of the tab order: first item, its link, then the second item.
  const items = page.getByRole('listitem')
  await page.keyboard.press('Tab')
  await expect(items.nth(0).getByRole('button')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(items.nth(0).getByRole('link')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(items.nth(1).getByRole('button')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(items.nth(1).getByRole('link')).toBeVisible()
  await expect(items.nth(0).getByRole('link')).toBeHidden()
})

test('recovers when the pharmacy list fails to load', async ({ page }) => {
  await page.route('**/pharmacies.v1.json', (route) => route.fulfill({ status: 503 }))
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('could not be loaded')
  await page.unroute('**/pharmacies.v1.json')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(locate(page)).toBeVisible()
})

test('still finds a pharmacy when the map cannot load', async ({ page }) => {
  await page.route(`${TILES}**`, (route) => route.abort())
  await page.route('**/assets/PharmacyMap*', (route) => route.abort())
  await useStation(page)
  await page.goto('/')
  await locate(page).click()
  await expect(resultHeading(page)).toContainText('Nearest to you')
})

test('makes the round button 30% of a phone and 20% of a desktop, then shrinks it', async ({
  page,
}) => {
  await useStation(page)
  const width = async () => (await locate(page).boundingBox())!.width
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await expect(locate(page)).toBeVisible()
  expect(await width()).toBeCloseTo(256, 0)
  await page.setViewportSize({ width: 400, height: 800 })
  expect(await width()).toBeCloseTo(120, 0)
  await locate(page).click()
  await expect(resultHeading(page)).toBeVisible()
  await expect.poll(width).toBeCloseTo(48, 0)
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`has no axe violations and fits 320 px, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto('/')
    await page.getByRole('searchbox').fill('kan')
    await expect(page.getByText(/^Showing 6 of \d+ matches$/)).toBeAttached()
    expect(await violations(page)).toEqual([])

    // Inari shows the "long way" notice, the fullest version of the result.
    await page.getByRole('searchbox').fill('inari')
    await page.getByRole('button', { name: 'Inari', exact: true }).click()
    await expect(page.getByText('That is a long way')).toBeVisible()
    await expect(page.locator('.maplibregl-marker')).not.toHaveCount(0)
    expect(await violations(page)).toEqual([])
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBe(0)
  })
}

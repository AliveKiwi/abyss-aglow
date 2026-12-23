import { expect, test, type Locator, type Page } from '@playwright/test'
import { createSessionStore } from '../../src/server/session/open'
import { recordDive } from '../fixtures/recorded-dive'
import { playFeatureTurn, startFeature } from '../fixtures/saved-feature'
import { withFreshGame } from './game'

// Chromium emulates three device pixels per CSS pixel. Bounding boxes and insets are already in CSS pixels.
test.use({ hasTouch: true, isMobile: true, deviceScaleFactor: 3 })

const landscape = {
  name: 'landscape', width: 844, height: 390, insets: { top: 0, right: 47, bottom: 21, left: 47 },
  scale: (390 - 21) / 1080, minimumText: 24,
}
const portrait = {
  name: 'portrait', width: 390, height: 844, insets: { top: 47, right: 0, bottom: 34, left: 0 },
  scale: 390 / 1080, minimumText: 28,
}
type Phone = typeof portrait

/** Created by AA-112. */
async function openPhone(page: Page, phone: Phone, url: string) {
  await page.setViewportSize({ width: phone.width, height: phone.height })
  const browser = await page.context().newCDPSession(page)
  await browser.send('Emulation.setSafeAreaInsetsOverride', { insets: phone.insets })
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
  await page.goto(url)
  await expect(page.locator('#balance-amount')).toHaveText(/\$/)
  // Callback created by AA-112.
  const scale = await page.locator('#game').evaluate(game =>
    parseFloat(getComputedStyle(game).getPropertyValue('--stage-scale')))
  expect(scale).toBeCloseTo(phone.scale, 5)
}

/** Created by AA-112. */
function designPixels(cssPixels: number, phone: Phone) {
  // Absorb subpixel rounding in Chromium's transform matrix, without rounding up a 75.9 px target.
  return Number((cssPixels / phone.scale).toFixed(3))
}

/** Created by AA-112. */
async function checkText(labels: Locator, phone: Phone, pseudo?: '::after') {
  await expect(labels).not.toHaveCount(0)
  for (const label of await labels.all()) {
    await expect(label).toBeVisible()
    // Fixed stage labels are scaled after layout. Dialog text is already in CSS pixels.
    // Callback created by AA-112.
    const { id, size, content } = await label.evaluate((element, pseudo) => {
      const transform = getComputedStyle(element).transform
      const zoom = transform === 'none' ? 1 : new DOMMatrix(transform).a
      const style = getComputedStyle(element, pseudo)
      return { id: element.id || element.tagName, size: parseFloat(style.fontSize) * zoom, content: style.content }
    }, pseudo)
    if (pseudo) expect(content).toContain('STOP')
    expect(designPixels(size, phone), id + (pseudo ?? '')).toBeGreaterThanOrEqual(phone.minimumText)
  }
}

/** Created by AA-112. */
async function checkSafeArea(element: Locator, phone: Phone) {
  await expect(element).toBeInViewport({ ratio: 0.999 })
  const id = await element.getAttribute('id') || element.toString()
  const box = (await element.boundingBox())!
  expect(box.x, id).toBeGreaterThanOrEqual(phone.insets.left)
  expect(box.y, id).toBeGreaterThanOrEqual(phone.insets.top)
  expect(box.x + box.width, id).toBeLessThanOrEqual(phone.width - phone.insets.right)
  expect(box.y + box.height, id).toBeLessThanOrEqual(phone.height - phone.insets.bottom)
  return { id, box }
}

/** Created by AA-112. */
async function checkTargets(elements: Locator, phone: Phone, scroll = false) {
  await expect(elements).not.toHaveCount(0)
  for (const element of await elements.all()) {
    if (scroll) await element.scrollIntoViewIfNeeded()
    const { id, box } = await checkSafeArea(element, phone)
    const shorterSide = Math.min(box.width, box.height)
    expect(designPixels(shorterSide, phone), id).toBeGreaterThanOrEqual(76)
  }
}

for (const phone of [landscape, portrait]) {
  // Created by AA-112.
  test(`${phone.name} keeps text, touch targets and the open menu usable`, async ({ page }, info) => {
    const sessions = createSessionStore()
    await recordDive(sessions, sessions.open('practice-a').sessionId)
    // Callback created by AA-112.
    await withFreshGame(['base_no_win'], async url => {
      await openPhone(page, phone, url)
      const controls = page.locator('button:visible')
      await expect(controls).toHaveCount(8)
      await checkTargets(controls, phone)
      await checkText(page.locator('.money-label, .money-amount'), phone)

      await page.locator('#menu').tap()
      const menu = page.locator('#options')
      await expect(menu.locator('button:visible')).toHaveCount(6)
      await checkSafeArea(menu, phone)
      await checkTargets(menu.locator('button:visible'), phone)
      await checkText(menu.locator('h2, button:visible'), phone)
      await page.screenshot({ path: info.outputPath('menu.jpg'), scale: 'css', quality: 95 })

      await page.locator('#read-history').tap()
      const round = page.locator('#history-list button')
      await expect(round).toHaveCount(1)
      await round.tap()
      await expect(page.locator('#replay')).toBeVisible()
      await checkSafeArea(menu, phone)
      await checkText(menu.locator('#replay-stage, #replay-totals output, button:visible'), phone)
      await checkTargets(menu.locator('button:visible'), phone, true)
      await page.locator('#menu-close').tap()

      await page.locator('#info').tap()
      const rules = page.locator('#feature-info')
      await checkSafeArea(rules, phone)
      await checkTargets(rules.locator('button'), phone)
      await checkText(rules.locator('h2, table, button, output'), phone)
      await rules.locator('form button').tap()

      const auto = page.locator('#autoplay')
      await auto.tap()
      const panel = page.locator('#auto-panel')
      await checkSafeArea(panel, phone)
      await checkText(panel.locator('h2, label, button'), phone)
      // Autoplay can scroll. Each label also activates its input.
      await checkTargets(panel.locator('label, button'), phone, true)
      const paid = page.waitForResponse('**/api/spin')
      await page.getByRole('button', { name: '10', exact: true }).tap()
      await (await paid).finished()
      await expect(auto).toHaveText('9')
      await expect(auto).toHaveAttribute('data-stop', 'STOP')
      await checkText(auto, phone)
      await checkText(auto, phone, '::after')
      await checkText(page.locator('#spin-message'), phone)
    }, sessions)
  })

  // Created by AA-112.
  test(`${phone.name} fits x999 beside the saved SCATTER and WILD`, async ({ page }) => {
    const saved = startFeature('base_trigger_3')
    playFeatureTurn(saved, saved.round!.id, 'free_retrigger_wild')
    // Exercise the full three-digit design without changing any awards.
    saved.round!.freeSpins!.multiplier = 999
    // Callback created by AA-112.
    await page.route('**/api/init', route => route.fulfill({ json: saved }))
    // Callback created by AA-112.
    await withFreshGame([], async url => {
      await openPhone(page, phone, url)
      const welcome = page.locator('#welcome')
      await checkSafeArea(welcome, phone)
      await checkTargets(welcome.locator('button'), phone)
      await checkText(welcome.locator('h2, p, button'), phone)
      await page.clock.fastForward(550)
      await welcome.locator('button').tap()
      await page.clock.runFor(32)
      await expect(page.locator('#lure-multiplier')).toHaveText('x999')
      await expect(page.locator('#free-spins-count')).toHaveText('1/20')
      // The readouts are hidden from sight. Only the canvas shows clipping or overlapping letter shapes.
      await expect(page).toHaveScreenshot(`comfort-${phone.name}.png`, { scale: 'css' })
    })
  })
}

for (const reduced of [false, true]) {
  // Created by AA-112.
  test(`EPIC counts the same win with Reduce motion ${reduced ? 'on' : 'off'}`, async ({ page }, info) => {
    // Callback created by AA-112.
    await withFreshGame(['base_epic_120x'], async url => {
      await openPhone(page, portrait, url)
      if (reduced) {
        await page.locator('#menu').tap()
        await page.locator('#menu-reduced').tap()
        await expect(page.locator('#menu-reduced')).toHaveAttribute('aria-pressed', 'true')
        await page.locator('#menu-close').tap()
      }
      const reply = page.waitForResponse('**/api/spin')
      await page.locator('#spin').tap()
      await (await reply).finished()
      await page.clock.fastForward(2_400)
      await page.clock.fastForward(1_200)
      await expect(page.locator('#spin-message')).toHaveText('BIG WIN')
      await page.clock.fastForward(9_200)
      await expect(page.locator('#spin-message')).toHaveText('EPIC WIN')
      // Compare the same patch above the title. Only the coin shower moves here.
      const clip = { x: 0, y: 0, width: portrait.width, height: 140 }
      const before = await page.screenshot({ clip, scale: 'css' })
      await page.clock.fastForward(400)
      const after = await page.screenshot({ clip, scale: 'css' })
      expect(before.equals(after)).toBe(reduced)
      await expect(page.locator('#win-amount')).toHaveText('$106.40')
      await page.screenshot({ path: info.outputPath('epic.jpg'), scale: 'css', quality: 92 })
      await page.clock.fastForward(3_400)
      await expect(page.locator('#win-amount')).toHaveText('$120.00')
    })
  })
}

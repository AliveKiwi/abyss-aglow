import { expect, test, type Page } from '@playwright/test'
import { rotate, withFreshGame } from './game'

declare global {
  interface Window { musicLevels: number[], sceneMusic?: AudioParam }
}

/** Created by AA-073. Modified by AA-074. */
async function setup(page: Page, url: string) {
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  await page.goto(url)
  const spin = page.getByRole('button', { name: 'Spin', exact: true })
  const win = page.getByRole('status', { name: 'WIN' })
  const balance = page.locator('#balance-amount')
  const message = page.locator('#spin-message')
  await expect(spin).toBeEnabled()
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))

  /** Created by AA-073. */
  async function land() {
    const reply = page.waitForResponse('**/api/spin')
    await spin.click()
    await (await reply).finished()
    await page.clock.fastForward(2_400)
    await page.clock.fastForward(1_200)
  }

  return { spin, win, balance, message, land }
}

/** Created by AA-075. */
async function watchMusic(page: Page) {
  // Watch the same audio control fade down and back up without replacing the sound.
  // Callback created by AA-073. Modified by AA-075.
  await page.addInitScript(() => {
    window.musicLevels = []
    const ramp = AudioParam.prototype.linearRampToValueAtTime
    /** Created by AA-073. Modified by AA-075. */
    AudioParam.prototype.linearRampToValueAtTime = function (value, time) {
      if (value === 0.35) window.sceneMusic = this
      if (this === window.sceneMusic) window.musicLevels.push(value)
      return ramp.call(this, value, time)
    }
  })
}

// Created by AA-073. Modified by AA-074, AA-075.
test('BIG survives a turn at 20× and clears before another paid spin', async ({ page }) => {
  await watchMusic(page)

  /** Created by AA-073. */
  function levels() {
    // Callback created by AA-073.
    return page.evaluate(() => window.musicLevels)
  }

  // Callback created by AA-073. Modified by AA-074, AA-075.
  await withFreshGame(['base_win_19_75x', 'base_win_20x', 'base_big_win', 'base_no_win'], async url => {
    const { spin, win, balance, message, land } = await setup(page, url)
    await land()
    await expect(page.getByRole('button', { name: 'Skip count' })).toBeEnabled()
    await page.clock.fastForward(1_600)
    await expect(win).toHaveText('$19.75')
    await expect(balance).toHaveText('$1,268.75')
    await expect(spin).toBeEnabled()
    expect(await levels()).toEqual([])

    await land()
    await expect(message).toHaveText('BIG WIN')
    await expect(balance).toHaveText('$1,287.75')
    await expect(spin).toBeDisabled()
    await expect.poll(levels).toEqual([0.35])
    await page.keyboard.press('Space')
    await page.clock.fastForward(2_000)
    await expect(win).toHaveText('$10.00')
    await expect(page.getByRole('button', { name: 'Increase bet' })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Turbo' })).toBeDisabled()
    await expect(balance).toHaveText('$1,287.75')

    await page.clock.fastForward(2_000)
    await expect(win).toHaveText('$20.00')
    await expect(spin).toBeDisabled()
    await expect(page).toHaveScreenshot('big-win-landscape.png', {
      clip: { x: 170, y: 70, width: 620, height: 370 },
    })
    await rotate(page, 540, 960)
    await expect(message).toHaveText('BIG WIN')
    await expect(win).toHaveText('$20.00')
    await page.clock.fastForward(1_700)
    expect(await levels()).toEqual([0.35, 1])
    await page.clock.fastForward(450)
    await expect(spin).toBeEnabled()
    await expect(message).toHaveText('YOU WON $20.00')
    await expect(balance).toHaveText('$1,287.75')

    await land()
    await expect(message).toHaveText('BIG WIN')
    await expect.poll(levels).toEqual([0.35, 1, 0.35])
    await page.clock.fastForward(4_000)
    await expect(win).toHaveText('$20.25')
    await expect(page).toHaveScreenshot('big-win-portrait.png', {
      clip: { x: 0, y: 279, width: 540, height: 340 },
    })
    await page.clock.fastForward(2_250)
    await expect(spin).toBeEnabled()
    await expect(message).toHaveText('YOU WON $20.25')
    await expect(balance).toHaveText('$1,307.00')
    await land()
    await expect(win).toHaveText('$0.00')
    await expect(message).toHaveText('')
    await expect(spin).toBeEnabled()
  })
})

// Created by AA-074. Modified by AA-075.
test('a 53× win finishes on MEGA and a 120× win continues to EPIC', async ({ page }) => {
  // Callback created by AA-074. Modified by AA-075.
  await withFreshGame(['base_mega_win', 'base_epic_120x', 'base_win_20x'], async url => {
    const { spin, win, balance, message, land } = await setup(page, url)

    await land()
    await expect(message).toHaveText('BIG WIN')
    await expect(balance).toHaveText('$1,302.00')
    await page.clock.fastForward(4_000)
    await expect(message).toHaveText('MEGA WIN')
    await expect(win).toHaveText('$50.00')
    await page.clock.fastForward(4_000)
    await expect(win).toHaveText('$53.00')
    await expect(page).toHaveScreenshot('mega-win-landscape.png', {
      clip: { x: 170, y: 70, width: 620, height: 370 },
    })
    await page.clock.fastForward(2_250)
    await expect(spin).toBeEnabled()

    await rotate(page, 540, 960)
    await land()
    await expect(message).toHaveText('BIG WIN')
    await expect(balance).toHaveText('$1,421.00')
    await page.clock.fastForward(6_000)
    await expect(message).toHaveText('MEGA WIN')
    await expect(win).toHaveText('$75.00')
    await page.clock.fastForward(2_000)
    await expect(message).toHaveText('EPIC WIN')
    await expect(win).toHaveText('$100.00')
    await page.clock.fastForward(5_000)
    await expect(win).toHaveText('$120.00')
    await expect(page).toHaveScreenshot('epic-win-portrait.png', {
      clip: { x: 0, y: 279, width: 540, height: 340 },
    })
    await page.clock.fastForward(1_800)
    await expect(spin).toBeDisabled()
    await expect(message).toHaveText('EPIC WIN')
    await page.clock.fastForward(450)
    await expect(message).toHaveText('YOU WON $120.00')
    await expect(balance).toHaveText('$1,421.00')
    await expect(spin).toBeEnabled()

    await land()
    await expect(message).toHaveText('BIG WIN')
    await page.clock.fastForward(4_000)
    await expect(win).toHaveText('$20.00')
    await expect(message).toHaveText('BIG WIN')
    await page.clock.fastForward(2_250)
    await expect(spin).toBeEnabled()
  })
})

// Created by AA-075. Modified by AA-076, AA-114.
test.describe('Big Win touch input', () => {
  test.use({ hasTouch: true })

  // Created by AA-075. Modified by AA-076, AA-114.
  test('two taps reveal EPIC and release the controls without buying a spin', async ({ page }) => {
    await watchMusic(page)
    /** Created by AA-075. */
    function volume() {
      // Callback created by AA-075.
      return page.evaluate(() => window.sceneMusic?.value)
    }

    let spins = 0
    const assets = new Set<string>()
    // Callback created by AA-076.
    page.on('response', response => {
      if (response.ok()) assets.add(response.url())
    })
    // Callback created by AA-075.
    page.on('request', request => {
      if (request.url().endsWith('/api/spin')) spins++
    })
    // Callback created by AA-075. Modified by AA-076, AA-114.
    await withFreshGame(['base_epic_120x', 'base_no_win'], async url => {
      const { spin, win, balance, message, land } = await setup(page, url)
      const bet = page.getByRole('button', { name: 'Increase bet' })
      const turbo = page.getByRole('button', { name: 'Turbo' })
      await land()
      // The first title waits for its files. Start measuring the count when it appears.
      await expect(page.locator('#big-win-skip')).toBeVisible()
      await page.clock.fastForward(2_000)
      await expect(message).toHaveText('BIG WIN')
      await expect(win).toHaveText('$25.00')
      await expect(balance).toHaveText('$1,369.00')
      await expect.poll(volume).toBeCloseTo(0.35)
      for (const file of ['animation/coin_spin.json', 'animation/coin_spin.png', 'audio/sfx/coin_shower_loop.ogg']) {
        expect(assets.has(new URL('/assets/' + file, url).href), file).toBe(true)
      }
      await expect(page.getByRole('button', { name: 'Skip count' })).toBeVisible()
      await page.touchscreen.tap(480, 270)
      await expect(message).toHaveText('EPIC WIN')
      await expect(win).toHaveText('$120.00')
      await expect(page.getByRole('button', { name: 'CLOSE' })).toBeVisible()
      expect(await volume()).toBeCloseTo(0.35)
      await expect(spin).toBeDisabled()
      await expect(bet).toBeDisabled()
      await expect(turbo).toBeDisabled()

      await rotate(page, 540, 960)
      await expect(message).toHaveText('EPIC WIN')
      await expect(win).toHaveText('$120.00')
      await page.touchscreen.tap(270, 480)
      await expect(message).toHaveText('YOU WON $120.00')
      await expect(page.locator('#big-win-skip')).toBeHidden()
      await expect.poll(volume).toBeCloseTo(1)
      await expect(spin).toBeEnabled()
      await expect(bet).toBeEnabled()
      await expect(turbo).toBeEnabled()
      await page.touchscreen.tap(270, 480)
      await page.clock.fastForward(20_000)
      await expect(balance).toHaveText('$1,369.00')
      expect(spins).toBe(1)
      await land()
      await expect(win).toHaveText('$0.00')
      await expect(balance).toHaveText('$1,368.00')
      expect(spins).toBe(2)
    })
  })
})

// Created by AA-095. Modified by AA-114.
test('reduced motion follows both preferences and still counts the full 20× win', async ({ page }) => {
  // Callback created by AA-095. Modified by AA-114.
  await withFreshGame(['base_win_20x'], async url => {
    const { land, win, balance } = await setup(page, url)
    await page.locator('#menu').click()
    const choice = page.locator('#menu-reduced')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.clock.runFor(32)
    await expect(choice).toBeDisabled()
    await expect(choice).toHaveAttribute('aria-pressed', 'true')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.clock.runFor(32)
    await expect(choice).toBeEnabled()
    await choice.click()
    await page.keyboard.press('Escape')
    await land()
    await expect(page.locator('#big-win-skip')).toBeVisible()
    await page.clock.fastForward(2000)
    await expect(win).toHaveText('$10.00')
    await page.clock.fastForward(2000)
    await expect(win).toHaveText('$20.00')
    await expect(balance).toHaveText('$1,269.00')
  })
})

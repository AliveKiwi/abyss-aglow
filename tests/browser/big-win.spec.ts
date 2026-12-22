import { expect, test, type Page } from '@playwright/test'
import { withFreshGame } from './game'

declare global {
  interface Window { musicLevels: number[] }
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

// Created by AA-073. Modified by AA-074.
test('BIG survives a turn at 20× and clears before another paid spin', async ({ page }) => {
  // Watch the same audio control fade down and back up without replacing the sound.
  // Callback created by AA-073.
  await page.addInitScript(() => {
    window.musicLevels = []
    const ramp = AudioParam.prototype.linearRampToValueAtTime
    let scene: AudioParam | undefined
    /** Created by AA-073. */
    AudioParam.prototype.linearRampToValueAtTime = function (value, time) {
      if (value === 0.35) scene = this
      if (this === scene) window.musicLevels.push(value)
      return ramp.call(this, value, time)
    }
  })

  /** Created by AA-073. */
  function levels() {
    // Callback created by AA-073.
    return page.evaluate(() => window.musicLevels)
  }

  // Callback created by AA-073. Modified by AA-074.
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
    await page.setViewportSize({ width: 540, height: 960 })
    await page.clock.runFor(160)
    await expect(page.locator('canvas')).toHaveAttribute('width', '540')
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

// Created by AA-074.
test('a 53× win finishes on MEGA and a 120× win continues to EPIC', async ({ page }) => {
  // Callback created by AA-074.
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

    await page.setViewportSize({ width: 540, height: 960 })
    await page.clock.runFor(160)
    await expect(page.locator('canvas')).toHaveAttribute('width', '540')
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

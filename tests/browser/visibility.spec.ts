import { expect, test, type Page } from '@playwright/test'
import { createSessionStore } from '../../src/server/session/open'
import { trackBalance } from '../fixtures/track-balance'
import { withFreshGame } from './game'

declare global {
  interface Window { masterGain: GainNode }
}

/** Created by AA-107. */
async function changeVisibility(page: Page, hidden: boolean) {
  // Playwright normally keeps every tab visible. Deliver the browser event on the test clock.
  // Callback created by AA-107.
  await page.evaluate(value => {
    Object.defineProperty(document, 'hidden', { configurable: true, value })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)
}

/** Created by AA-107. */
async function checkAudio(page: Page, state: AudioContextState) {
  // Callback created by AA-107.
  await expect.poll(() => page.evaluate(
    // Callback created by AA-107.
    () => [window.masterGain.context.state, window.masterGain.gain.value],
  )).toEqual([state, 0])
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'false')
}

// Created by AA-107.
test('two absences preserve a delayed win, its half-count and the player’s mute choice', async ({ page }, info) => {
  const sessions = createSessionStore()
  const writes = trackBalance(sessions.open('practice-a'))
  // Observe the final volume of the real Web Audio graph, including effects.
  // Callback created by AA-107.
  await page.addInitScript(() => {
    GainNode.prototype.connect = new Proxy(GainNode.prototype.connect, {
      /** Created by AA-107. */
      apply(connect, source: GainNode, args) {
        if (args[0] === source.context.destination) window.masterGain = source
        return Reflect.apply(connect, source, args)
      },
    })
  })
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
  // Callback created by AA-107.
  await withFreshGame(['base_wild_substitutes'], async url => {
    await page.goto(url)
    const spin = page.locator('#spin')
    const win = page.locator('#win-amount')
    const balance = page.locator('#balance-amount')
    await page.locator('#sound').click()
    await checkAudio(page, 'running')

    let release!: () => void
    // Callback created by AA-107.
    const waiting = new Promise<void>(resolve => { release = resolve })
    let requests = 0
    // Callback created by AA-107.
    await page.route('**/api/spin', async route => {
      requests++
      const response = await route.fetch()
      await waiting
      await route.fulfill({ response })
    })
    const reply = page.waitForResponse('**/api/spin')
    await spin.click()
    try {
      await page.clock.runFor(1_008)
      await expect(spin).toHaveAccessibleName('STOP')
      await page.screenshot({ path: info.outputPath('moving.jpg'), quality: 90 })
      await changeVisibility(page, true)
      await checkAudio(page, 'suspended')
    } finally {
      release()
    }
    expect(await (await reply).json()).toMatchObject({ balance: 124_950, spin: { win: 50 } })
    await page.clock.fastForward(60_000)
    await expect(win).toHaveText('$0.00')
    await expect(balance).toHaveText('$1,249.00')
    await expect(spin).toHaveAccessibleName('STOP')

    await changeVisibility(page, false)
    await checkAudio(page, 'running')
    await page.clock.fastForward(16)
    await page.clock.fastForward(1_400)
    await expect(spin).toBeDisabled()
    await page.clock.fastForward(600)
    await page.screenshot({ path: info.outputPath('line.jpg'), quality: 90 })
    await page.clock.fastForward(600)
    await page.clock.fastForward(200)
    await expect(balance).toHaveText('$1,249.50')
    await expect(win).toHaveText('$0.25')
    await expect(spin).toHaveAccessibleName('Skip count')
    await page.screenshot({ path: info.outputPath('half.jpg'), quality: 90 })

    await changeVisibility(page, true)
    await checkAudio(page, 'suspended')
    await page.clock.fastForward(60_000)
    await changeVisibility(page, false)
    await checkAudio(page, 'running')
    await page.clock.fastForward(16)
    await expect(win).toHaveText('$0.25')
    await page.clock.fastForward(200)
    await expect(spin).toHaveAccessibleName('Spin')
    await expect(spin).toBeEnabled()
    await expect(win).toHaveText('$0.50')
    await expect(balance).toHaveText('$1,249.50')
    await page.clock.fastForward(32)
    await page.screenshot({ path: info.outputPath('paid.jpg'), quality: 90 })
    await page.clock.fastForward(10_000)
    expect(requests).toBe(1)
    expect(writes).toEqual([124_950])
  }, sessions)
})

import { expect, test, type Page } from '@playwright/test'
import { rotate, withFreshGame } from './game'

declare global {
  interface Window { triggerStarts: number, introLevels: number[] }
}

test.use({ hasTouch: true })

/** Created by AA-078. */
async function watchIntroMusic(page: Page) {
  // Callback created by AA-078.
  await page.addInitScript(() => {
    window.introLevels = []
    const ramp = AudioParam.prototype.linearRampToValueAtTime
    let music: AudioParam | undefined
    /** Created by AA-078. */
    AudioParam.prototype.linearRampToValueAtTime = function (value, time) {
      if (value === 0.4) music = this
      if (this === music) window.introLevels.push(value)
      return ramp.call(this, value, time)
    }
  })
  /** Created by AA-078. */
  return function levels() {
    // Callback created by AA-078.
    return page.evaluate(() => window.introLevels)
  }
}

/** Created by AA-077. */
async function watchTrigger(page: Page) {
  // Follow the real file through decoding. Preloading alone must not count as playing it.
  // Callback created by AA-077.
  await page.addInitScript(() => {
    window.triggerStarts = 0
    const files = new WeakSet<ArrayBuffer>()
    const clips = new WeakSet<AudioBuffer>()
    const read = Response.prototype.arrayBuffer
    const decode = AudioContext.prototype.decodeAudioData
    const start = AudioBufferSourceNode.prototype.start
    /** Created by AA-077. */
    Response.prototype.arrayBuffer = async function () {
      const bytes = await read.call(this)
      if (this.url.includes('/audio/sfx/fs_trigger.')) files.add(bytes)
      return bytes
    }
    /** Created by AA-077. */
    AudioContext.prototype.decodeAudioData = async function (bytes, ...callbacks) {
      const audio = await decode.call(this, bytes, ...callbacks)
      if (files.has(bytes)) clips.add(audio)
      return audio
    }
    /** Created by AA-077. */
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.call(this, ...args)
      if (this.buffer && clips.has(this.buffer)) window.triggerStarts++
    }
  })
  /** Created by AA-077. */
  return function starts() {
    // Callback created by AA-077.
    return page.evaluate(() => window.triggerStarts)
  }
}

for (const { id, count, win, award, portrait } of [
  { id: 'base_trigger_3', count: 3, win: '$2.00', award: 10, portrait: false },
  { id: 'base_trigger_3_early', count: 3, win: '$2.00', award: 10, portrait: true },
  { id: 'base_trigger_4', count: 4, win: '$10.00', award: 15, portrait: true },
  { id: 'base_trigger_5', count: 5, win: '$50.00', award: 25, portrait: false },
]) {
  // Created by AA-077. Modified by AA-078.
  test(`${id} plays one trigger and awards ${award} spins with paid controls locked`, async ({ page }, info) => {
    const starts = await watchTrigger(page)
    const levels = await watchIntroMusic(page)
    if (portrait) await page.setViewportSize({ width: 540, height: 960 })
    let requests = 0
    // Callback created by AA-077.
    page.on('request', request => {
      if (request.url().endsWith('/api/spin')) requests++
    })
    // Callback created by AA-077. Modified by AA-078.
    await withFreshGame([id], async url => {
      await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
      await page.goto(url)
      const spin = page.getByRole('button', { name: 'Spin', exact: true })
      const message = page.locator('#spin-message')
      const intro = page.getByRole('button', { name: `Deep Dive Free Spins · ${award} FREE SPINS AWARDED · CONTINUE` })
      await expect(spin).toBeEnabled()
      await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
      const audio = page.waitForResponse(new URL('/assets/audio/sfx/fs_trigger.ogg', url).href)
      const result = page.waitForResponse('**/api/spin')
      await spin.click()
      await (await result).finished()
      expect((await audio).ok()).toBe(true)
      // Even three early Scatters must wait for the last two reels.
      await page.clock.fastForward(2_400)
      await expect(message).toHaveText('GOOD LUCK!')
      await page.clock.fastForward(4_600)
      await page.clock.fastForward(1_200)
      const pay = `${count} SCATTERS PAY ${win}`
      await expect(message).toHaveText(pay)
      await expect(page.getByRole('status', { name: 'WIN' })).toHaveText(win)
      for (const name of ['Spin', 'Decrease bet', 'Increase bet', 'Turbo']) {
        await expect(page.getByRole('button', { name, exact: true })).toBeDisabled()
      }
      await page.keyboard.press('Space')
      await page.clock.fastForward(650)
      expect(await starts()).toBe(0)
      await page.clock.fastForward(50)
      await expect.poll(starts).toBe(1)
      await page.screenshot({ path: info.outputPath('pulse.jpg'), quality: 90 })
      await page.clock.fastForward(1_450)
      await expect(message).toHaveText(pay)
      await expect(intro).toBeHidden()
      await page.clock.fastForward(50)
      await expect(intro).toBeVisible()
      await expect(intro).toBeDisabled()
      await expect.poll(levels).toEqual([0.4])
      await page.clock.fastForward(1_100)
      await page.touchscreen.tap(270, 420)
      await page.clock.fastForward(100)
      await expect(intro).toBeEnabled()
      await expect(spin).toBeDisabled()
      // The button's accessible name and the gold digits on the canvas must agree.
      if (id !== 'base_trigger_3_early') {
        const clip = portrait
          ? { x: 40, y: 290, width: 460, height: 300 }
          : { x: 208, y: 90, width: 544, height: 360 }
        await expect(page).toHaveScreenshot(`intro-${award}.png`, { clip })
      }
      await page.screenshot({ path: info.outputPath('intro.jpg'), quality: 90 })
      if (count === 4) {
        await rotate(page, 960, 540)
        await expect(intro).toBeEnabled()
        await page.touchscreen.tap(480, 270)
      } else if (count === 3 && !portrait) {
        await intro.press('Enter')
      } else {
        await page.clock.fastForward(2_750)
        await expect(intro).toBeVisible()
        await page.clock.fastForward(50)
      }
      await expect(intro).toBeHidden()
      await expect.poll(levels).toEqual([0.4, 1])
      await expect(message).toHaveText(`DEEP DIVE · ${award} FREE SPINS PENDING`)
      await page.clock.fastForward(32)
      await page.screenshot({ path: info.outputPath('pending.jpg'), quality: 90 })
      await page.clock.fastForward(5_000)
      expect(await levels()).toEqual([0.4, 1])
      await expect(spin).toBeDisabled()
      await expect(page.locator('#balance-amount')).toHaveText('$1,249.00')
      expect(await starts()).toBe(1)
      expect(requests).toBe(1)
    })
  })
}

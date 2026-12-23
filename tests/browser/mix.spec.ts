import { expect, test, type Page } from '@playwright/test'
import { watchTrigger } from './audio'
import { withFreshGame } from './game'

declare global {
  interface Window {
    readLoops: () => number[][]
    loopProblems: string[]
  }
}

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })

/** Created by AA-113. */
async function watchMix(page: Page) {
  // Trace actual connections from loop to speakers without replacing the audio engine.
  // Callback created by AA-113.
  await page.addInitScript(() => {
    const next = new WeakMap<AudioNode, GainNode>()
    const active = new Set<AudioBufferSourceNode>()
    const silentAt = new WeakMap<AudioParam, number>()
    window.loopProblems = []
    AudioNode.prototype.connect = new Proxy(AudioNode.prototype.connect, {
      /** Created by AA-113. */
      apply(connect, node: AudioNode, args) {
        if (args[0] instanceof GainNode) next.set(node, args[0])
        return Reflect.apply(connect, node, args)
      },
    })
    const ramp = AudioParam.prototype.linearRampToValueAtTime
    /** Created by AA-113. */
    AudioParam.prototype.linearRampToValueAtTime = function (value, time) {
      if (value === 0) silentAt.set(this, time)
      return ramp.call(this, value, time)
    }
    const start = AudioBufferSourceNode.prototype.start
    const stop = AudioBufferSourceNode.prototype.stop
    /** Created by AA-113. */
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) {
        active.add(this)
        const buffer = this.buffer!
        for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
          const samples = buffer.getChannelData(channel)
          if (samples[0] !== 0 || samples.at(-1) !== 0) {
            window.loopProblems.push(`Nonzero edge on channel ${channel} of ${buffer.duration}s loop`)
          }
        }
        // Callback created by AA-113.
        this.addEventListener('ended', () => active.delete(this), { once: true })
      }
      start.call(this, ...args)
    }
    /** Created by AA-113. */
    AudioBufferSourceNode.prototype.stop = function (when = 0) {
      if (this.loop) {
        const gain = next.get(this)!.gain
        if (!when || silentAt.get(gain) !== when) {
          window.loopProblems.push(`Stopped ${this.buffer!.duration}s loop without a fade to zero`)
        }
      }
      stop.call(this, when)
    }
    // Callback created by AA-113.
    window.readLoops = () => {
      const paths: number[][] = []
      for (const source of active) {
        const gains: number[] = []
        for (let node = next.get(source); node; node = next.get(node)) {
          gains.push(Number(node.gain.value.toFixed(3)))
        }
        paths.push(gains)
      }
      // Callback created by AA-113.
      return paths.sort((a, b) => a[0] - b[0])
    }
  })
  /** Created by AA-113. */
  return function loops() {
    // Callback created by AA-113.
    return page.evaluate(() => window.readLoops())
  }
}

// Created by AA-113.
test('a skipped Big Win and a complete Deep Dive restore only the two idle loops', async ({ page }) => {
  test.setTimeout(60_000)
  const sounds = await watchTrigger(page)
  const loops = await watchMix(page)
  const spins = [
    'base_big_win', 'base_trigger_3', 'free_three_wilds',
    ...Array<string>(8).fill('free_no_win_no_wild'), 'free_largest_screen',
  ]
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
  // Callback created by AA-113.
  await withFreshGame(spins, async url => {
    await page.goto(url)
    const spin = page.locator('#spin')
    const skip = page.locator('#big-win-skip')
    const intro = page.locator('#feature-intro')
    const total = page.locator('#feature-outro')

    /** Created by AA-113. */
    async function paidSpin() {
      const paid = page.waitForResponse('**/api/spin')
      await spin.tap()
      await (await paid).finished()
      await page.clock.fastForward(7_000)
      await page.clock.fastForward(1_200)
    }

    // Each row follows clip → optional scene control → music, ambience or effects → master.
    await page.locator('#menu').tap()
    await page.locator('#menu-music').tap()
    await page.locator('#menu-close').tap()
    await expect.poll(loops).toEqual([[0.3, 1, 1], [0.55, 1, 0, 1]])
    await paidSpin()
    await expect(skip).toBeVisible()
    await expect.poll(loops).toEqual([[0.3, 1, 1], [0.45, 0.85, 1], [0.55, 0.35, 0, 1], [0.7, 0, 1]])
    await skip.tap()
    await expect.poll(loops).toEqual([[0.3, 1, 1], [0.55, 0.35, 0, 1], [0.7, 0, 1]])
    await skip.tap()
    await expect.poll(loops).toEqual([[0.3, 1, 1], [0.55, 1, 0, 1]])

    await page.locator('#sound').tap()
    await page.locator('#menu').tap()
    await page.locator('#menu-music').tap()
    await page.locator('#menu-close').tap()
    await paidSpin()
    await page.clock.fastForward(2_200)
    await expect(intro).toBeVisible()
    await expect.poll(loops).toEqual([[0.3, 1, 0], [0.55, 0.4, 1, 0]])
    await page.clock.fastForward(1_200)
    await intro.tap()
    await expect.poll(sounds).toContain('fs_intro_dive')
    await page.clock.fastForward(1_800)
    await expect.poll(loops).toEqual([[0.3, 1, 0], [0.6, 1, 1, 0]])

    for (let i = 1; i <= 10; i++) {
      const turn = page.waitForResponse('**/api/freespin')
      await page.clock.fastForward(450)
      await (await turn).finished()
      await page.clock.fastForward(2_600)
      if (i !== 1 && i !== 10) continue
      await page.clock.fastForward(1_600)
      await page.clock.fastForward(1_200)
      await page.clock.fastForward(i === 1 ? 900 : 1_600)
    }
    await expect(skip).toBeVisible()
    await expect.poll(loops).toEqual([[0.3, 1, 0], [0.45, 0.85, 0], [0.6, 0.35, 1, 0], [0.7, 1, 0]])
    await page.clock.fastForward(14_800)
    await page.clock.fastForward(450)
    await expect(total).toBeVisible()
    await expect(page.locator('#outro-amount')).toHaveText('$1,632.00')
    await expect.poll(loops).toEqual([[0.3, 1, 0], [0.6, 0.4, 1, 0]])
    await page.clock.fastForward(1_520)
    await total.tap()
    await expect.poll(sounds).toContain('fs_outro_surface')
    await page.clock.fastForward(1_800)
    await expect(spin).toBeEnabled()
    await expect.poll(loops).toEqual([[0.3, 1, 0], [0.55, 1, 1, 0]])
    await page.locator('#sound').tap()
    await expect.poll(loops).toEqual([[0.3, 1, 1], [0.55, 1, 1, 1]])
    // Callback created by AA-113.
    expect(await page.evaluate(() => window.loopProblems)).toEqual([])
  })
})

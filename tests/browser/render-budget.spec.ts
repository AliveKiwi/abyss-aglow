import { devices, expect, test } from '@playwright/test'
import timings from '../../src/client/data/presentation.json' with { type: 'json' }
import { openAndroidGame } from './android'
import { withFreshGame } from './game'
import { profileGame, summarize, type Frame } from './render-profile'

test.use({ launchOptions: { args: ['--enable-gpu'] } })

// Created by AA-117.
test('one 40 ms winner frame breaks the floor even when the average beats 60 fps', () => {
  const frames: Frame[] = Array(59).fill({ ms: 16, draws: 3 })
  frames.push({ ms: 40, draws: 3 })
  const win = summarize(frames)
  expect(win.fps).toBeGreaterThan(60)
  expect(win.lowestFps).toBe(25)
  expect(win.slowFrames).toEqual([60])
  expect(summarize([{ ms: 1_000 / 30, draws: 3 }]).slowFrames).toEqual([])
})

// Created by AA-117.
test('a single 60-draw frame reaches the idle limit and keeps its original time', () => {
  const idle = summarize([{ ms: 17, draws: 1 }, { ms: 16, draws: 60 }])
  expect(idle.maxDraws).toBe(60)
  expect(idle.frameMs).toEqual([17, 16])
  expect(idle.drawCalls).toEqual([1, 60])
})

const spins = ['base_no_win', 'base_all_cells_win']

/** Created by AA-117. Modified by AA-118. */
function verify(report: Awaited<ReturnType<typeof profileGame>>) {
  expect(report.lines).toBe(12)
  expect(report.winningCells).toBe(15)
  expect(report.minAnimatedWinners).toBe(15)
  const { start, peak, end } = report.pulse
  expect(peak).toBeGreaterThan(Math.max(start, end))
  expect(report.idle.maxDraws).toBeLessThan(60)
  expect(report.idle.durationMs).toBeGreaterThanOrEqual(1_000)
  // The moving columns share one stencil. Allow extra batches for texture changes.
  expect(report.spin.maxDraws).toBeLessThanOrEqual(8)
  const { normal, stop } = timings.reels
  const lastStop = normal.firstStopAt + 4 * normal.stopInterval + stop.settle
  expect(report.spin.durationMs).toBeGreaterThanOrEqual(lastStop)
  // The first frame after the line display ends no longer has the pulsing sprites.
  expect(report.winners.durationMs).toBeGreaterThanOrEqual(timings.win.showAllLines - 1_000 / 30)
  for (const name of ['idle', 'spin', 'winners'] as const) {
    const scene = report[name]
    expect(scene.minDraws, name).toBeGreaterThan(0)
    if (name === 'idle') continue
    expect(scene.slowFrames, name).toEqual([])
    expect(Math.round(scene.medianFps), name).toBeGreaterThanOrEqual(60)
  }
}

for (const device of ['Pixel 5', 'Desktop Chrome']) {
  // Created by AA-117.
  test.describe(device, () => {
    // The two layouts share one Chromium worker.
    const { defaultBrowserType, ...layout } = devices[device]
    test.use(layout)

    // Created by AA-117.
    test('idle, spinning reels and 15 simultaneous winners', async ({ page }, info) => {
      // Callback created by AA-117.
      await withFreshGame(spins, async url => {
        verify(await profileGame(page, url, device, info))
      })
    })
  })
}

if (process.env.AA_ANDROID === '1') {
  // Created by AA-117.
  test('USB Android phone runs the same 15 winners on its own GPU', async ({}, info) => {
    // Callback created by AA-117.
    await withFreshGame(spins, async preview => {
      await using phone = await openAndroidGame(preview)
      verify(await profileGame(phone.page, phone.url, phone.device, info))
    })
  })
}

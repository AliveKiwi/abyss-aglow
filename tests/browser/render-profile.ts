import { writeFile } from 'node:fs/promises'
import { expect, type Page, type TestInfo } from '@playwright/test'
import type { Application, Graphics, RenderLayer } from 'pixi.js'
import { winningCells } from '../../src/client/wins/highlight'
import type { PaidSpin } from '../../src/protocol/round'

declare global {
  interface Window { renderApp: Application }
}

export type Frame = { ms: number, draws: number }

/** Frame numbers in the report start at one. Created by AA-117. Modified by AA-118. */
export function frameTiming(times: number[]) {
  if (!times.length) throw new Error('No rendered frames')
  const slowFrames: number[] = []
  let durationMs = 0
  for (const [index, ms] of times.entries()) {
    durationMs += ms
    if (ms > 1_000 / 30) slowFrames.push(index + 1)
  }
  // Callback created by AA-117.
  const sorted = [...times].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  const medianMs = (sorted[middle] + sorted[sorted.length - middle - 1]) / 2
  const worstMs = sorted.at(-1)!
  return {
    frames: times.length, durationMs, fps: times.length * 1_000 / durationMs,
    medianFps: 1_000 / medianMs, worstMs, lowestFps: 1_000 / worstMs, slowFrames,
  }
}

/** Created by AA-117. Modified by AA-118. */
export function summarize(frames: Frame[]) {
  const times: number[] = []
  const draws: number[] = []
  for (const frame of frames) {
    times.push(frame.ms)
    draws.push(frame.draws)
  }
  return {
    ...frameTiming(times),
    minDraws: Math.min(...draws), maxDraws: Math.max(...draws),
    frameMs: times, drawCalls: draws,
  }
}

/** Run in the game page after a paid loss has populated the idle reels. Created by AA-117. */
async function measureRound() {
  const { stage, canvas, ticker } = window.renderApp
  const gl = canvas.getContext('webgl2')
  if (!(gl instanceof WebGL2RenderingContext)) throw new Error('Expected the WebGL 2 game canvas')
  const debug = gl.getExtension('WEBGL_debug_renderer_info')
  const renderer: string = gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
  const symbols = stage.getChildByLabel('symbols', true)!
  const strips = stage.getChildByLabel('moving', true)!
  const lines = stage.getChildByLabel('paylines', true) as Graphics
  const winners = stage.getChildByLabel('winners', true) as RenderLayer
  const button = document.querySelector<HTMLButtonElement>('#spin')!
  const sprites = new Set(symbols.children)
  const scale = symbols.children[0].scale.x
  const idle: Frame[] = []
  const spin: Frame[] = []
  const win: Frame[] = []
  let minAnimatedWinners = sprites.size
  const scales: number[] = []
  let draws = 0
  let idleMs = 0
  const methods = [
    'drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements',
  ] as const
  for (const name of methods) {
    Reflect.set(gl, name, new Proxy(gl[name], {
      /** Created by AA-117. */
      apply(draw, context, args) {
        draws++
        return Reflect.apply(draw, context, args)
      },
    }))
  }

  // Callback created by AA-117.
  await new Promise<void>((resolve, reject) => {
    /** Created by AA-117. */
    function interrupted() {
      ticker.remove(sample)
      reject(new Error('The game was hidden. Keep Chrome in front and the screen unlocked.'))
    }
    if (document.hidden) return interrupted()
    document.addEventListener('visibilitychange', interrupted, { once: true })

    /** Pixi renders at priority -25. Read the completed batch afterwards. Created by AA-117. */
    function sample() {
      const frame = { ms: ticker.elapsedMS, draws }
      draws = 0
      if (idleMs < 1_000) {
        idle.push(frame)
        idleMs += frame.ms
        if (idleMs >= 1_000) button.click()
        return
      }
      // Callback created by AA-117.
      if (strips.children.some(strip => strip.visible)) {
        spin.push(frame)
        return
      }
      if (lines.visible && lines.context.instructions.length) {
        const size = symbols.children[0].scale.x
        let pulsing = 0
        for (const sprite of winners.renderLayerChildren) {
          if (sprites.has(sprite) && sprite.visible && size > scale && sprite.scale.x === size) pulsing++
        }
        minAnimatedWinners = Math.min(minAnimatedWinners, pulsing)
        scales.push(size / scale)
        win.push(frame)
        return
      }
      ticker.remove(sample)
      document.removeEventListener('visibilitychange', interrupted)
      resolve()
    }
    ticker.add(sample, undefined, -50)
  })
  for (const name of methods) Reflect.deleteProperty(gl, name)
  return {
    renderer, viewport: { width: innerWidth, height: innerHeight },
    deviceScaleFactor: window.devicePixelRatio, minAnimatedWinners,
    pulse: { start: scales[0], peak: Math.max(...scales), end: scales.at(-1)! }, idle, spin, win,
  }
}

/** Created by AA-117. */
export async function profileGame(page: Page, url: string, device: string, info: TestInfo) {
  // Callback created by AA-117.
  await page.addInitScript(() => {
    // Callback created by AA-117.
    globalThis.__PIXI_APP_INIT__ = app => { window.renderApp = app as Application }
  })
  await page.goto(url)
  // The browser releases this screen lock when the temporary test tab closes.
  // Callback created by AA-117.
  await page.evaluate(async () => {
    if (document.hidden) throw new Error('Unlock the phone and keep the game visible in Chrome.')
    // Callback created by AA-117.
    if (navigator.wakeLock) await navigator.wakeLock.request('screen').catch(() => undefined)
  })
  const spin = page.getByRole('button', { name: 'Spin', exact: true })
  await spin.click()
  await expect(page.locator('#balance-amount')).toHaveText('$1,249.00')
  await expect(spin).toBeEnabled()
  const [reply, result] = await Promise.all([
    page.waitForResponse('**/api/spin'), page.evaluate(measureRound),
  ])
  const { spin: paid }: { spin: PaidSpin } = await reply.json()
  const report = {
    device, emulatedPhone: device === 'Pixel 5', viewport: result.viewport,
    deviceScaleFactor: result.deviceScaleFactor,
    browser: `Chrome ${page.context().browser()!.version()}`, renderer: result.renderer,
    stops: paid.stops, winCents: paid.win, lines: paid.lineWins.length, winningCells: winningCells(paid).size,
    minAnimatedWinners: result.minAnimatedWinners, pulse: result.pulse,
    idle: summarize(result.idle), spin: summarize(result.spin), winners: summarize(result.win),
  }
  // Callback created by AA-117.
  const json = JSON.stringify(report, (_, value) => typeof value === 'number' ? Number(value.toFixed(3)) : value, 2)
  await writeFile(info.outputPath('render.json'), json + '\n')
  console.log(device, report.renderer)
  for (const name of ['idle', 'spin', 'winners'] as const) {
    const { frames, fps, worstMs, maxDraws, slowFrames } = report[name]
    console.log(`${name}: ${frames} frames at ${fps.toFixed(2)} fps, worst ${worstMs.toFixed(2)} ms, ` +
      `peak draw calls ${maxDraws}, ${slowFrames.length} below 30 fps`)
  }
  return report
}

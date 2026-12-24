import type { Application, Graphics } from 'pixi.js'
import { frameTiming } from './render-profile'

type Timing = { previousLagMs: number, previousWorkMs: number, startLagMs: number, workMs: number }
type Turn = { spin: number[], win: number[], delays?: { spin: Timing[], win: Timing[] } }
type RecordKey = { roundId: string, spinIndex: number }

declare global {
  interface Window { takeTurns: () => Turn[] }
}

/** Installed by Playwright before navigation. Created by AA-118. */
export function watchGame() {
  // Callback created by AA-118.
  globalThis.__PIXI_APP_INIT__ = app => { window.renderApp = app as Application }
}

/** Only retain the current batch of times in the page. Created by AA-118. */
export async function watchFrames(keepAwake = false) {
  if (document.hidden) throw new Error('Keep the game visible')
  const { stage, ticker, canvas } = window.renderApp
  const gl = canvas.getContext('webgl2')!
  const debug = gl.getExtension('WEBGL_debug_renderer_info')
  const strip = stage.getChildByLabel('moving', true)!.children[0]
  const lines = stage.getChildByLabel('paylines', true) as Graphics
  let rolling = false
  let turns: Turn[] = []
  let hidden = false
  // Callback created by AA-118.
  document.addEventListener('visibilitychange', () => { hidden = true })
  // Callback created by AA-118.
  window.takeTurns = () => {
    if (hidden) throw new Error('Game hidden during soak')
    const batch = turns
    turns = []
    return batch
  }
  let began = 0
  let previousLagMs = 0
  let previousWorkMs = 0
  // Bracket the motion update and draw submission. GPU completion is asynchronous.
  // Callback created by AA-118.
  ticker.add(() => { began = performance.now() }, undefined, 50)
  // Read the same uncapped clock as the single-round profile after each Pixi render.
  // Callback created by AA-118.
  ticker.add(() => {
    const workMs = performance.now() - began
    // Pixi sets lastTime to this frame's timestamp after all the tick listeners return.
    const startLagMs = began - (ticker.lastTime + ticker.elapsedMS)
    if (strip.visible && !rolling) turns.push({ spin: [], win: [] })
    const turn = turns[turns.length - 1]
    if (turn && (strip.visible || (lines.visible && lines.context.instructions.length))) {
      const phase = strip.visible ? 'spin' : 'win'
      turn[phase].push(ticker.elapsedMS)
      if (ticker.elapsedMS > 1_000 / 30) {
        turn.delays ??= { spin: [], win: [] }
        turn.delays[phase].push({ previousLagMs, previousWorkMs, startLagMs, workMs })
      }
    }
    previousLagMs = startLagMs
    previousWorkMs = workMs
    rolling = strip.visible
  }, undefined, -50)
  const lock = keepAwake ? await navigator.wakeLock.request('screen') : undefined
  return {
    renderer: String(gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)),
    width: innerWidth, height: innerHeight, wakeLock: lock?.released === false,
  }
}

/** Finish on the enabled Spin action or interruption without polling during play. Created by AA-118. */
export async function settledTurns() {
  const spin = document.querySelector('#spin')!
  // Callback created by AA-118.
  await new Promise<void>((resolve, reject) => {
    const observer = new MutationObserver(check)
    // Callback created by AA-118.
    const timeout = setTimeout(() => { close(); reject(new Error('Autoplay timed out')) }, 12 * 60_000)
    /** Created by AA-118. */
    function close() {
      clearTimeout(timeout)
      observer.disconnect()
      document.removeEventListener('visibilitychange', check)
    }
    /** Created by AA-118. */
    function check() {
      if (!document.hidden && !spin.matches('[data-action="spin"]:enabled')) return
      close()
      resolve()
    }
    document.addEventListener('visibilitychange', check)
    observer.observe(spin, { attributeFilter: ['disabled', 'data-action'] })
    check()
  })
  // Transfer one string to avoid Playwright wrapping every single timestamp.
  return JSON.stringify(window.takeTurns())
}

/** Correlate a slow frame with the committed spin, including free spins. Created by AA-118. */
export function rateTurns(turns: Turn[], keys: RecordKey[]) {
  if (!turns.length || turns.length !== keys.length) {
    throw new Error(`Measured ${turns.length} turns for ${keys.length} saved spins`)
  }
  const misses = []
  const times: Turn = { spin: [], win: [] }
  for (const [index, turn] of turns.entries()) {
    for (const phase of ['spin', 'win'] as const) {
      const gaps = turn[phase]
      if (phase === 'win' && !gaps.length) continue
      const rate = frameTiming(gaps)
      times[phase].push(...gaps)
      if (rate.slowFrames.length || Math.round(rate.medianFps) < 60) {
        // Callback created by AA-118.
        const gapsMs = rate.slowFrames.map(frame => gaps[frame - 1])
        misses.push({ ...keys[index], phase, medianFps: rate.medianFps, frames: rate.slowFrames, gapsMs,
          timings: turn.delays?.[phase] })
      }
    }
  }
  /** Created by AA-118. */
  function summary(gaps: number[]) {
    if (!gaps.length) return null
    const { slowFrames, ...timing } = frameTiming(gaps)
    return { ...timing, below30: slowFrames.length }
  }
  return { spin: summary(times.spin), win: summary(times.win), misses }
}

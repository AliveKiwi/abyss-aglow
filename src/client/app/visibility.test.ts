import { Container, Ticker } from 'pixi.js'
import { expect, onTestFinished, test, vi } from 'vitest'
import { anglerWin } from '../../../tests/fixtures/paid-spin'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import { setupSpinControls } from '../../../tests/fixtures/spin-controls'
import { connectMixer } from '../audio/mixer'
import { createMotionClock } from '../motion/clock'
import { createReelMotion } from '../reels/start'
import { createWinCounter } from '../wins/counter'
import { mountStage } from './stage'
import { connectVisibility } from './visibility'

/** Created by AA-107. */
function setup(initiallyHidden = false) {
  vi.useFakeTimers()
  // Callback created by AA-107.
  onTestFinished(() => { vi.useRealTimers() })
  const page = Object.assign(new EventTarget(), { hidden: initiallyHidden })
  const output = {
    play: vi.fn(), musicLevel: vi.fn(), prepare: vi.fn(), setMuted: vi.fn(), setPaused: vi.fn(),
  }
  // Callback created by AA-107.
  const mixer = connectMixer(page, () => output)
  const clock = createMotionClock()
  const ticker = new Ticker()
  const stage = new Container()
  // Supply frames by hand, including a late frame after the tab has been hidden.
  const start = vi.spyOn(ticker, 'start').mockImplementation(vi.fn())
  const stop = vi.spyOn(ticker, 'stop')
  ticker.update(0)
  const listen = vi.spyOn(page, 'addEventListener')
  const remove = vi.spyOn(page, 'removeEventListener')
  const visibility = connectVisibility(page, mixer)
  visibility.attach({ ticker, stage }, clock)

  /** Created by AA-107. */
  function shutdown() {
    if (stage.destroyed) return
    ticker.destroy()
    stage.destroy()
  }
  onTestFinished(shutdown)

  /** Created by AA-107. */
  function hide(hidden: boolean) {
    page.hidden = hidden
    page.dispatchEvent(new Event('visibilitychange'))
  }

  return { page, output, mixer, clock, ticker, start, stop, visibility, hide, shutdown, listen, remove }
}

// Created by AA-107.
test('a late Angler win waits for the player, then counts once before the next bet', async () => {
  const { visibility, clock, ticker, hide, mixer, output, page } = setup()
  const motion = createReelMotion(clock, await setupWindow(), { play: mixer.play })
  const finish = vi.spyOn(motion, 'finish')
  const game = setupSpinControls(undefined, motion, { visibility, counter: createWinCounter(clock, mixer.play) })
  page.dispatchEvent(new Event('click'))
  game.tap(0)
  ticker.update(1_000)
  hide(true)
  game.answer({ ...anglerWin, requestId: game.sent().requestId })
  await vi.advanceTimersByTimeAsync(0)
  ticker.update(61_000)
  expect(finish).not.toHaveBeenCalled()
  expect(output.play).not.toHaveBeenCalledWith('reel_stop_1', 0)
  expect(game.paint).not.toHaveBeenCalled()
  expect(game.changes).toEqual(['$1,249.00'])
  expect(game.win.textContent).toBe('$0.00')
  expect(game.presentation.phase).toBe('requesting')

  hide(false)
  await vi.advanceTimersByTimeAsync(0)
  expect(finish).toHaveBeenCalledOnce()
  ticker.update(62_000)
  expect(game.paint).not.toHaveBeenCalled()
  ticker.update(63_400)
  await vi.advanceTimersByTimeAsync(0)
  expect(game.presentation.phase).toBe('counting')
  expect(game.paint).toHaveBeenCalledExactlyOnceWith(anglerWin.spin.window)
  expect(game.changes).toEqual(['$1,249.00', '$1,249.50'])
  ticker.update(63_600)
  expect(game.win.textContent).toBe('$0.25')
  hide(true)
  game.space()
  ticker.update(123_600)
  hide(false)
  ticker.update(124_600)
  expect(game.win.textContent).toBe('$0.25')
  ticker.update(124_800)
  await vi.advanceTimersByTimeAsync(0)
  expect(game.presentation.phase).toBe('idle')
  expect(game.win.textContent).toBe('$0.50')
  expect(game.button.disabled).toBe(false)
  expect(game.request).toHaveBeenCalledOnce()
  expect(finish).toHaveBeenCalledOnce()
  // Callback created by AA-107.
  expect(output.play.mock.calls.filter(([id]) => id === 'countup_end')).toHaveLength(1)
})

// Created by AA-107.
test('even without a reel animation, a hidden reply cannot paint a win or unlock a second stake', async () => {
  const { visibility, hide } = setup()
  const game = setupSpinControls(undefined, undefined, { visibility })
  game.space()
  hide(true)
  game.answer({ ...anglerWin, requestId: game.sent().requestId })
  await vi.advanceTimersByTimeAsync(0)
  expect(game.win.textContent).toBe('$0.00')
  expect(game.button.disabled).toBe(true)
  game.space()
  hide(false)
  hide(true)
  await vi.advanceTimersByTimeAsync(0)
  expect(game.paint).not.toHaveBeenCalled()
  hide(false)
  await vi.advanceTimersByTimeAsync(0)
  expect(game.win.textContent).toBe('$0.50')
  expect(game.changes).toEqual(['$1,249.00', '$1,249.50'])
  expect(game.request).toHaveBeenCalledOnce()
  expect(game.paint).toHaveBeenCalledExactlyOnceWith(anglerWin.spin.window)
})

// Created by AA-107.
test('a hidden tab stops the ticker and pauses sound without changing mute', () => {
  const { page, mixer, output, start, stop, hide } = setup()
  mixer.setMuted(true)
  page.dispatchEvent(new Event('pointerup'))
  hide(true)
  expect(stop).toHaveBeenCalledOnce()
  expect(output.setPaused).toHaveBeenLastCalledWith(true)
  hide(false)
  expect(start).toHaveBeenCalledOnce()
  expect(output.setPaused).toHaveBeenLastCalledWith(false)
  expect(output.setMuted).toHaveBeenCalledExactlyOnceWith(true)
  expect(output.play).toHaveBeenCalledTimes(2)
})

// Created by AA-107.
test('starting hidden pauses even the first audio gesture and blocks a stake until visible', async () => {
  const { page, visibility, output, start, stop, hide, shutdown } = setup(true)
  const canvas = { ownerDocument: page } as HTMLCanvasElement
  // Callback created by AA-107.
  const unmount = await mountStage({ append: vi.fn() }, async () => ({ canvas, start, destroy: shutdown }))
  const game = setupSpinControls(undefined, undefined, { visibility })
  page.dispatchEvent(new Event('click'))
  game.space()
  game.tap(1_000)
  hide(true)
  expect(game.request).not.toHaveBeenCalled()
  expect(output.setPaused).toHaveBeenCalledExactlyOnceWith(true)
  expect(stop).toHaveBeenCalledOnce()
  expect(start).not.toHaveBeenCalled()
  hide(false)
  hide(false)
  expect(start).toHaveBeenCalledOnce()
  expect(output.setPaused.mock.calls).toEqual([[true], [false]])
  expect(output.setMuted).not.toHaveBeenCalled()
  unmount()
})

// Created by AA-107.
test('destroying a stage removes its one listener and retires a waiting result', async () => {
  const { visibility, hide, listen, remove, start, shutdown } = setup()
  const game = setupSpinControls(undefined, undefined, { visibility })
  game.space()
  hide(true)
  game.answer({ ...anglerWin, requestId: game.sent().requestId })
  await vi.advanceTimersByTimeAsync(0)
  expect(listen).toHaveBeenCalledExactlyOnceWith('visibilitychange', expect.any(Function))
  shutdown()
  visibility.dispose()
  expect(remove).toHaveBeenCalledExactlyOnceWith('visibilitychange', listen.mock.calls[0][1])
  hide(false)
  await vi.advanceTimersByTimeAsync(0)
  expect(start).not.toHaveBeenCalled()
  expect(game.paint).not.toHaveBeenCalled()
  expect(game.changes).toEqual(['$1,249.00'])
})

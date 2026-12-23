import { vi } from 'vitest'
import type { createReelMotion } from '../../src/client/reels/start'
import { connectSpin, type SpinView } from '../../src/client/round/request'
import type { SpinRequest } from '../../src/protocol/spin'
import { playFreeSpin } from '../../src/server/rounds/free'
import { playPaidSpin } from '../../src/server/rounds/paid'
import { freeDraw } from './free-spin'
import { initReply } from './init'
import { scriptedDraw } from './paid-spin'
import { withOneFreeSpinLeft } from './saved-feature'

export { withOneFreeSpinLeft }

/** Created by AA-054. */
export function exampleSpin(scenario: string, balance = initReply.balance) {
  const result = playPaidSpin({ balance }, 5, scriptedDraw(scenario))
  if ('error' in result) throw new Error(result.error.message)
  return result
}

/** Created by AA-069. */
export function exampleFinalFreeSpin() {
  const session = withOneFreeSpinLeft()
  const result = playFreeSpin(session, session.round!.id, freeDraw('free_two_wilds_win'))
  if ('error' in result) throw new Error(result.error.message)
  return result
}

/** Created by AA-053. Modified by AA-054, AA-055, AA-067, AA-091, AA-102, AA-103. */
export function setupSpinControls(session = initReply, motion?: ReturnType<typeof createReelMotion>, options: Partial<SpinView> = {}) {
  const button = Object.assign(new EventTarget(), { disabled: true, ariaLabel: '', dataset: {} })
  const keys = new EventTarget()
  const bet = { lineBet: 5, totalBet: 100, setLocked: vi.fn(), restore: vi.fn() }
  const win = { textContent: '' }
  const message = { textContent: '' }
  const changes: string[] = []
  const amount = {
    /** Created by AA-053. */
    set textContent(value: string) { changes.push(value) },
  }
  const paint = vi.fn()
  const highlight = vi.fn()
  const request = vi.fn<typeof fetch>()
  let finish!: (reply: Response) => void
  // Callback created by AA-053.
  request.mockImplementation(() => {
    // Callback created by AA-053.
    return new Promise(resolve => { finish = resolve })
  })
  const view = { button, keys, amount, win, message, paint, highlight, motion, ...options }
  const presentation = connectSpin(view, session, bet, request)

  /** Created by AA-053. */
  function tap(time: number, detail = 1) {
    const click = Object.assign(new Event('click'), { detail })
    Object.defineProperty(click, 'timeStamp', { value: time })
    button.dispatchEvent(click)
  }

  /** Created by AA-053. */
  function space({ repeat = false, ctrlKey = false, target = keys } = {}) {
    const key = new Event('keydown', { cancelable: true })
    Object.defineProperty(key, 'target', { value: target })
    keys.dispatchEvent(Object.assign(key, { code: 'Space', key: ' ', repeat, ctrlKey }))
    return key.defaultPrevented
  }

  /** Created by AA-053. */
  function sent(): SpinRequest {
    return JSON.parse(String(request.mock.lastCall![1]!.body))
  }

  /** Created by AA-053. */
  function answer(reply: unknown) {
    finish(Response.json(reply))
  }

  return { button, bet, changes, win, presentation, message, paint, highlight, request, tap, space, sent, answer }
}

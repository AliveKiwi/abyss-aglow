import { bindButton } from '../controls/button'
import type { InitReply } from '../../protocol/init'
import type { FreeSpinRequest, SpinReply, SpinRequest } from '../../protocol/spin'
import type { connectVisibility } from '../app/visibility'
import type { createBetControl } from '../controls/bet'
import type { createMenu } from '../controls/menu'
import type { createTurbo } from '../controls/turbo'
import timings from '../data/presentation.json' with { type: 'json' }
import strings from '../data/strings.en.json' with { type: 'json' }
import type { FreeTurn } from '../deep-dive/loop'
import type { createReelMotion } from '../reels/start'
import { postRound } from '../session/retry'
import { createPresentation, type Phase, type ResultView } from './present'

export type SpinView = ResultView & {
  replaying?: () => boolean
  visibility?: Pick<ReturnType<typeof connectVisibility>, 'hidden' | 'whenVisible'>
  menu?: ReturnType<typeof createMenu>
  button: EventTarget & Pick<HTMLButtonElement, 'disabled' | 'ariaLabel' | 'dataset'>
  keys: EventTarget
  turbo?: ReturnType<typeof createTurbo>
  motion?: ReturnType<typeof createReelMotion>
}

const doubleTapMs = 350

type Turn = { lineBet: number } | FreeTurn

/** Created by AA-053. Modified by AA-054, AA-081, AA-101. */
async function postSpin(sessionId: string, turn: Turn, request: typeof fetch): Promise<SpinReply> {
  const requestId = crypto.randomUUID()
  const free = 'roundId' in turn
  const body: FreeSpinRequest | SpinRequest = free
    ? { sessionId, requestId, roundId: turn.roundId }
    : { sessionId, requestId, lineBet: turn.lineBet }
  const reply = await postRound(request, free ? '/api/freespin' : '/api/spin', body)
  if ('error' in reply) return reply
  if (!('spin' in reply)) throw new Error('Invalid spin reply')
  const matchesTurn = free
    ? reply.spin?.type === 'free' && reply.round?.id === turn.roundId
      && reply.spin.index === turn.index && reply.round.freeSpins?.played === turn.index
      && Number.isSafeInteger(reply.round.totalWin) && reply.round.totalWin >= 0
    : reply.spin?.type === 'base'
  if (reply.requestId !== requestId || !matchesTurn
    || !Number.isSafeInteger(reply.spin.win) || reply.spin.win < 0
    || typeof reply.round?.complete !== 'boolean'
    || !Number.isSafeInteger(reply.balance) || reply.balance < 0) {
    throw new Error('Invalid spin reply')
  }
  return reply
}

/** Created by AA-053. Modified by AA-054, AA-059, AA-061, AA-066, AA-067, AA-068, AA-071, AA-081, AA-088, AA-090, AA-091, AA-096, AA-097, AA-102, AA-103, AA-107, AA-118, AA-144. */
export function connectSpin(
  view: SpinView,
  session: InitReply,
  bet: ReturnType<typeof createBetControl>,
  request: typeof fetch = fetch,
) {
  let lastTap = -Infinity
  let pressedSkip = false
  let controlPhase: Phase | undefined
  const { visibility } = view
  const canStop = !!view.motion && timings.reels.slamStop.enabled && session.settings.slamStopAllowed

  /** Created by AA-067. Modified by AA-071. */
  function setAction(action: 'spin' | 'stop' | 'skip', disabled: boolean) {
    view.button.ariaLabel = strings.ui[action]
    view.button.dataset.action = action
    view.button.disabled = disabled
  }

  /** Created by AA-053. Modified by AA-066, AA-067, AA-071, AA-091, AA-096, AA-118. */
  function lock(phase: Phase) {
    view.autoplay?.update(phase)
    const locked = phase !== 'idle' || !!view.autoplay?.active
    // Autoplay already locked these controls during the wait before the next stake.
    const next = phase === 'idle' && locked ? 'requesting' : phase
    if (next === controlPhase) return
    controlPhase = next
    if (phase === 'counting') setAction('skip', false)
    else setAction('spin', locked)
    view.menu?.update(next)
    bet.setLocked(locked)
    view.turbo?.setLocked(locked)
  }

  const presentation = createPresentation(view, session, lock, requestTurn, request, bet.restore)

  /** Created by AA-053. Modified by AA-054, AA-059, AA-061, AA-066, AA-067, AA-068, AA-071, AA-081, AA-091, AA-096, AA-107. */
  function spin(tap?: Event) {
    if (visibility?.hidden || view.menu?.open || view.autoplay?.open) return
    // A press on Skip can end after the button has already changed back to Spin.
    const heldSkip = pressedSkip && tap && (tap as MouseEvent).detail > 0
    if (tap) pressedSkip = false
    if (presentation.phase === 'counting' || heldSkip) {
      if (tap) lastTap = tap.timeStamp
      view.counter?.skip()
      return
    }
    if (presentation.phase === 'requesting') {
      if (canStop && !view.button.disabled) {
        if (tap) lastTap = tap.timeStamp
        view.button.disabled = true
        view.motion?.slam()
      }
      return
    }
    // Touch input can report two single clicks even when the server answers between taps.
    if (tap && ((tap as MouseEvent).detail > 1 || tap.timeStamp - lastTap < doubleTapMs)) return
    if (view.autoplay?.active) return
    if (pay() && tap) lastTap = tap.timeStamp
  }

  /** Created by AA-096. Modified by AA-107, AA-144. */
  function pay() {
    if (visibility?.hidden) return false
    const { lineBet, totalBet } = bet
    if (view.menu?.open || view.autoplay?.open || !presentation.begin(view.replaying?.() ? 0 : totalBet)) return false
    void requestTurn({ lineBet })
    return true
  }
  // Callback created by AA-097.
  view.autoplay?.connect(pay, () => {
    if (presentation.phase === 'idle') lock('idle')
    else view.autoplay?.update(presentation.phase)
  })

  /** Created by AA-081. Modified by AA-102, AA-103, AA-107, AA-118. */
  async function requestTurn(turn: Turn) {
    try {
      view.motion?.start({
        quick: session.settings.quickSpinAllowed && !!view.turbo?.active,
        minSpinTimeMs: session.settings.minSpinTimeMs,
      })
      if (canStop) setAction('stop', false)
      // Free spins and Autoplay start inside Pixi's update. Finish drawing before sending.
      if (('roundId' in turn || view.autoplay?.active) && typeof globalThis.scheduler?.yield === 'function') {
        await scheduler.yield()
      }
      const reply = await postSpin(session.sessionId, turn, request)
      // finish() can land a late reel immediately, even with the ticker stopped.
      if (visibility?.hidden && !await visibility.whenVisible()) return
      if (view.motion && !('error' in reply)) await view.motion.finish(reply.spin)
      view.motion?.cancel()
      await presentation.present(reply)
    } catch {
      if (visibility?.hidden && !await visibility.whenVisible()) return
      view.motion?.cancel()
      presentation.fail()
    }
  }

  // Callback created by AA-071.
  view.button.addEventListener('pointerdown', () => { pressedSkip = presentation.phase === 'counting' })
  bindButton(view.button, spin)
  // Callback created by AA-053. Modified by AA-081.
  view.keys.addEventListener('keydown', event => {
    const key = event as KeyboardEvent
    if (key.code !== 'Space' && key.key !== ' ') return
    if (key.target !== view.keys && key.target !== view.button) return
    if (key.defaultPrevented) return
    if (key.ctrlKey || key.metaKey || key.altKey || key.shiftKey) {
      // Otherwise the focused button generates a click on keyup.
      if (key.target === view.button) event.preventDefault()
      return
    }
    event.preventDefault()
    if (!key.repeat) spin()
  })
  return presentation
}

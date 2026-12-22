import type { InitReply } from '../../protocol/init'
import type { SpinReply, SpinRequest } from '../../protocol/spin'
import type { createBetControl } from '../controls/bet'
import strings from '../data/strings.en.json' with { type: 'json' }
import type { ReelWindow } from '../reels/window'
import { createMoneyFormatter } from '../session/money'

type SpinView = {
  button: EventTarget & Pick<HTMLButtonElement, 'disabled' | 'ariaLabel'>
  keys: EventTarget
  amount: Pick<HTMLElement, 'textContent'>
  message: Pick<HTMLElement, 'textContent'>
  paint: ReelWindow['paint']
}

const doubleTapMs = 350

/** Created by AA-053. */
async function postSpin(body: SpinRequest, request: typeof fetch): Promise<SpinReply> {
  const response = await request('/api/spin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) throw new Error('Spin request failed')
  const reply: SpinReply = await response.json()
  if ('error' in reply) return reply
  if (reply.requestId !== body.requestId || reply.spin?.type !== 'base'
    || typeof reply.round?.complete !== 'boolean'
    || !Number.isSafeInteger(reply.balance) || reply.balance < 0) {
    throw new Error('Invalid spin reply')
  }
  return reply
}

/** Created by AA-053. */
export function connectSpin(
  view: SpinView,
  session: InitReply,
  bet: ReturnType<typeof createBetControl>,
  request: typeof fetch = fetch,
) {
  const format = createMoneyFormatter(session.currency)
  let confirmedBalance = session.balance
  let pending: SpinRequest | undefined
  let lastTap = -Infinity
  view.button.ariaLabel = strings.ui.spin

  /** Created by AA-053. */
  function lock(locked: boolean) {
    view.button.disabled = locked
    bet.setLocked(locked)
  }

  /** Created by AA-053. */
  async function spin(tap?: Event) {
    if (pending || view.button.disabled) return
    // Touch input can report two single clicks even when the server answers between taps.
    if (tap && ((tap as MouseEvent).detail > 1 || tap.timeStamp - lastTap < doubleTapMs)) return
    const { lineBet, totalBet } = bet
    if (confirmedBalance < totalBet) {
      view.message.textContent = strings.errors.insufficientFunds
      return
    }
    if (tap) lastTap = tap.timeStamp
    pending = { sessionId: session.sessionId, requestId: crypto.randomUUID(), lineBet }
    lock(true)
    const preview = confirmedBalance - totalBet
    view.amount.textContent = format(preview)
    view.message.textContent = strings.messages.spinning
    try {
      const result = await postSpin(pending, request)
      if ('error' in result) {
        const { code } = result.error
        view.amount.textContent = format(confirmedBalance)
        if (code === 'INSUFFICIENT_FUNDS' || code === 'INVALID_BET') {
          view.message.textContent = code === 'INSUFFICIENT_FUNDS'
            ? strings.errors.insufficientFunds : strings.errors.generic
          lock(false)
        } else {
          view.message.textContent = code === 'SESSION_EXPIRED'
            ? strings.errors.sessionExpired : strings.errors.spinUnconfirmed
        }
        return
      }

      view.paint(result.spin.window)
      confirmedBalance = result.balance
      if (confirmedBalance !== preview) view.amount.textContent = format(confirmedBalance)
      view.message.textContent = ''
      lock(!result.round.complete)
    } catch {
      // A lost answer can still mean the server charged the bet. Keep Spin locked.
      view.amount.textContent = format(confirmedBalance)
      view.message.textContent = strings.errors.spinUnconfirmed
    } finally {
      pending = undefined
    }
  }

  lock(session.round !== null)
  view.button.addEventListener('click', spin)
  // Callback created by AA-053.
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
    if (!key.repeat) void spin()
  })
}

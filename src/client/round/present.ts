import type { InitReply } from '../../protocol/init'
import type { PaidSpin, Round } from '../../protocol/round'
import type { SpinReply } from '../../protocol/spin'
import presentation from '../data/presentation.json' with { type: 'json' }
import strings from '../data/strings.en.json' with { type: 'json' }
import type { ReelWindow } from '../reels/window'
import { createMoneyFormatter } from '../session/money'
import type { createWinCounter } from '../wins/counter'
import { startLineCycle, type CycleView } from '../wins/cycle'
import { winningCells } from '../wins/highlight'
import { winTier } from '../wins/tier'

export type ResultView = {
  amount: Pick<HTMLElement, 'textContent'>
  win: Pick<HTMLElement, 'textContent'>
  message: Pick<HTMLElement, 'textContent'>
  paint: ReelWindow['paint']
  highlight: ReelWindow['highlights']['show']
  showLines?: (lines: PaidSpin['lineWins'], winners: ReadonlySet<number>) => Promise<void>
  counter?: ReturnType<typeof createWinCounter>
  cycle?: CycleView
}

export type Phase = 'idle' | 'requesting' | 'presenting' | 'counting' | 'featurePending' | 'blocked'

/** Created by AA-054. Modified by AA-055, AA-068, AA-069, AA-070, AA-071. */
export function createPresentation(view: ResultView, session: InitReply, lock: (phase: Phase) => void) {
  const format = createMoneyFormatter(session.currency)
  let confirmedBalance = session.balance
  let confirmedWin = session.round?.totalWin ?? 0
  const latest = session.round?.spins.at(-1)
  let confirmedCells = latest ? winningCells(latest) : new Set<number>()
  let preview = confirmedBalance
  let phase: Phase
  let cancelCycle: (() => void) | undefined

  /** Created by AA-054. */
  function resultMessage(round: Round, win: number) {
    if (round.complete) return win ? strings.messages.totalWin.replace('{amount}', format(win)) : ''
    const remaining = round.freeSpins?.remaining
    if (remaining === undefined || !Number.isSafeInteger(remaining) || remaining < 1) {
      throw new Error('Invalid free spin count')
    }
    return remaining === 1 ? strings.messages.lastSpinPending
      : strings.messages.featurePending.replace('{count}', String(remaining))
  }

  /** Created by AA-054. Modified by AA-071. */
  function enter(next: Phase) {
    phase = next
    lock(phase)
  }

  /** Created by AA-054. Modified by AA-055, AA-069. */
  function begin(totalBet: number) {
    if (phase !== 'idle') return false
    cancelCycle?.()
    cancelCycle = undefined
    if (confirmedBalance < totalBet) {
      view.highlight(confirmedCells)
      view.message.textContent = strings.errors.insufficientFunds
      return false
    }
    enter('requesting')
    preview = confirmedBalance - totalBet
    view.amount.textContent = format(preview)
    view.win.textContent = format(0)
    view.highlight(new Set())
    view.message.textContent = strings.messages.spinning
    return true
  }

  /** Created by AA-054. Modified by AA-055. */
  function fail(message = strings.errors.spinUnconfirmed, next: 'idle' | 'blocked' = 'blocked') {
    // The server may have charged the stake even if its answer never arrived.
    view.amount.textContent = format(confirmedBalance)
    view.win.textContent = format(confirmedWin)
    view.highlight(confirmedCells)
    view.message.textContent = message
    enter(next)
  }

  /** Created by AA-054. Modified by AA-055, AA-068, AA-069, AA-070, AA-071. */
  async function present(result: SpinReply) {
    if (phase !== 'requesting') return
    if ('error' in result) {
      switch (result.error.code) {
        case 'INSUFFICIENT_FUNDS': return fail(strings.errors.insufficientFunds, 'idle')
        case 'INVALID_BET': return fail(strings.errors.generic, 'idle')
        case 'SESSION_EXPIRED': return fail(strings.errors.sessionExpired)
        default: return fail()
      }
    }

    enter('presenting')
    const { spin, balance, round } = result
    const tier = round.complete && spin.type === 'base' ? winTier(spin.win, round.totalBet) : undefined
    // Callback created by AA-070. Modified by AA-071.
    const ordinary = presentation.win.tiers.find(({ id }) => id === tier)
    const message = resultMessage(round, spin.win)
    const cells = winningCells(spin)
    view.paint(spin.window)
    view.highlight(cells)
    if (cells.size && view.showLines) {
      view.message.textContent = ''
      if (ordinary) view.counter?.announce(ordinary)
      await view.showLines(spin.lineWins, cells)
    }
    confirmedCells = cells
    confirmedBalance = balance
    confirmedWin = spin.win
    if (balance !== preview) view.amount.textContent = format(balance)
    view.message.textContent = message
    if (ordinary && view.counter) {
      enter('counting')
      // Callback created by AA-071.
      await view.counter.count(spin.win, ordinary, value => { view.win.textContent = format(value) })
    } else {
      view.win.textContent = format(spin.win)
    }
    enter(round.complete ? 'idle' : 'featurePending')
    if (view.cycle && ordinary) {
      cancelCycle = startLineCycle(view.cycle, spin, view.message, format)
    }
  }

  view.win.textContent = format(confirmedWin)
  if (latest) {
    view.paint(latest.window)
    view.highlight(confirmedCells)
  }
  if (session.round) view.message.textContent = resultMessage(session.round, confirmedWin)
  enter(session.round ? 'featurePending' : 'idle')
  return {
    /** Created by AA-054. */
    get phase() { return phase },
    begin, present, fail,
  }
}

import type { InitReply } from '../../protocol/init'
import type { PaidSpin, Round } from '../../protocol/round'
import type { SpinReply } from '../../protocol/spin'
import strings from '../data/strings.en.json' with { type: 'json' }
import { showIntro, type IntroView } from '../deep-dive/intro'
import { changeScene, playDive, type TransitionView } from '../deep-dive/transition'
import { playTrigger, type TriggerView } from '../deep-dive/trigger'
import type { ReelWindow } from '../reels/window'
import { createMoneyFormatter } from '../session/money'
import type { createBigWin } from '../wins/big-win'
import type { BigWinTitle } from '../wins/big-win-tiers'
import type { createWinCounter } from '../wins/counter'
import { startLineCycle, type CycleView } from '../wins/cycle'
import { winningCells } from '../wins/highlight'
import { planWin } from '../wins/present'

export type ResultView = {
  amount: Pick<HTMLElement, 'textContent'>
  win: Pick<HTMLElement, 'textContent'>
  message: Pick<HTMLElement, 'textContent'>
  paint: ReelWindow['paint']
  highlight: ReelWindow['highlights']['show']
  showLines?: (lines: PaidSpin['lineWins'], winners: ReadonlySet<number>) => Promise<void>
  counter?: ReturnType<typeof createWinCounter>
  bigWin?: ReturnType<typeof createBigWin>
  trigger?: TriggerView
  intro?: IntroView
  transition?: TransitionView
  cycle?: CycleView
}

export type Phase = 'idle' | 'requesting' | 'presenting' | 'counting' | 'featurePending' | 'blocked'

/** Created by AA-054. Modified by AA-055, AA-068, AA-069, AA-070, AA-071, AA-072, AA-073, AA-074, AA-077, AA-078, AA-079, AA-080. */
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

  /** Created by AA-054. Modified by AA-071, AA-080. */
  function enter(next: Phase) {
    phase = next
    lock(phase)
    view.transition?.hud?.betweenSpins(phase === 'featurePending')
  }

  /** Created by AA-071. Modified by AA-073, AA-074. */
  function showWin(value: number, title?: BigWinTitle) {
    if (title) {
      const label = strings.ui[`${title}Win`]
      if (view.message.textContent !== label) view.message.textContent = label
    }
    const text = format(value)
    view.win.textContent = text
    return text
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

  /** Created by AA-054. Modified by AA-055, AA-068, AA-069, AA-070, AA-071, AA-072, AA-073, AA-074, AA-077, AA-078, AA-079, AA-080. */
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
    const { quiet, cells, ordinary, big } = planWin(spin, round, session.settings)
    const message = quiet ? '' : resultMessage(round, spin.win)
    view.paint(spin.window)
    if (!quiet) view.highlight(cells)
    if (cells.size && view.showLines) {
      view.message.textContent = ''
      if (ordinary) view.counter?.announce(ordinary)
      await view.showLines(spin.lineWins, cells)
    }
    confirmedCells = cells
    confirmedBalance = balance
    confirmedWin = spin.win
    if (balance !== preview) view.amount.textContent = format(balance)
    if (big && view.bigWin) {
      view.message.textContent = ''
      await view.bigWin(spin.win, round.totalBet, showWin)
      view.message.textContent = message
    } else if (ordinary && view.counter) {
      view.message.textContent = message
      enter('counting')
      await view.counter.count(spin.win, ordinary, showWin)
    } else {
      showWin(spin.win)
      const startsDive = spin.type === 'base' && !round.complete && spin.freeSpinsAwarded > 0
      if (startsDive && spin.scatter && view.trigger) {
        const ready = view.transition?.prepare()
        view.message.textContent = strings.messages.scatterWin
          .replace('{count}', String(spin.scatter.count)).replace('{amount}', format(spin.scatter.amount))
        await playTrigger(view.trigger, spin.scatter)
        if (view.intro) {
          view.message.textContent = ''
          await showIntro(view.trigger.clock, view.intro, spin.freeSpinsAwarded)
        }
        if (view.transition && round.freeSpins && await ready) await playDive(view.transition, round.freeSpins)
      }
      view.message.textContent = message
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
  if (view.transition && session.round?.freeSpins && !session.round.complete) {
    changeScene(view.transition, session.round.freeSpins)
  }
  enter(session.round ? 'featurePending' : 'idle')
  return {
    /** Created by AA-054. */
    get phase() { return phase },
    begin, present, fail,
  }
}

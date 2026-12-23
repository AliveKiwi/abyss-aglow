import type { ReplayStep } from '../../protocol/history'
import type { InitReply } from '../../protocol/init'
import type { createAutoplay } from '../controls/autoplay'
import type { PaidSpin, Round } from '../../protocol/round'
import type { SpinReply } from '../../protocol/spin'
import strings from '../data/strings.en.json' with { type: 'json' }
import { playCollect, type CollectView } from '../deep-dive/collect'
import { hudValues, type Feature } from '../deep-dive/hud'
import { showIntro, type IntroView } from '../deep-dive/intro'
import { waitForFreeSpin, type FreeTurn } from '../deep-dive/loop'
import { showOutro, type OutroView } from '../deep-dive/outro'
import { waitForDismissal } from '../deep-dive/panel'
import { freeSpinPayout } from '../deep-dive/payout'
import { playRetrigger } from '../deep-dive/retrigger'
import { acknowledgeRound } from '../deep-dive/surface'
import { changeScene, playTransition, type TransitionView } from '../deep-dive/transition'
import { playTrigger, type TriggerView } from '../deep-dive/trigger'
import type { ReelWindow } from '../reels/window'
import { createMoneyFormatter } from '../session/money'
import type { createBigWin } from '../wins/big-win'
import type { BigWinTitle } from '../wins/big-win-tiers'
import type { createWinCounter } from '../wins/counter'
import { startLineCycle, type CycleView } from '../wins/cycle'
import { winningCells } from '../wins/highlight'
import { planWin } from '../wins/present'
import { refusedBet } from './errors'

export type ResultView = {
  autoplay?: ReturnType<typeof createAutoplay>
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
  outro?: OutroView
  transition?: TransitionView
  collect?: CollectView
  cycle?: CycleView
}

export type Phase = 'idle' | 'requesting' | 'presenting' | 'counting' | 'featurePending' | 'featureComplete' | 'blocked'

export type ResultDisplay = Pick<ResultView, 'paint' | 'highlight' | 'win' | 'message'>

/** Created by AA-100. */
export function createResultDisplay(view: ResultDisplay, { currency, settings }: Pick<InitReply, 'currency' | 'settings'>) {
  const format = createMoneyFormatter(currency)

  /** Created by AA-054. Modified by AA-084. */
  function resultMessage(round: Round, win: number) {
    if (round.capped) return strings.messages.maxWin
    if (round.complete) return win ? strings.messages.totalWin.replace('{amount}', format(win)) : ''
    const remaining = round.freeSpins?.remaining
    if (remaining === undefined || !Number.isSafeInteger(remaining) || remaining < 1) {
      throw new Error('Invalid free spin count')
    }
    return remaining === 1 ? strings.messages.lastSpinPending
      : strings.messages.featurePending.replace('{count}', String(remaining))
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

  /** Created by AA-100. */
  function open({ spin, round }: ReplayStep) {
    const plan = planWin(spin, round, settings)
    const message = plan.quiet ? '' : resultMessage(round, spin.type === 'free' ? round.totalWin : spin.win)
    view.paint(spin.window)
    return { ...plan, message }
  }

  return { open, resultMessage, showWin, format }
}

/** Created by AA-054. Modified by AA-055, AA-068, AA-069, AA-070, AA-071, AA-072, AA-073, AA-074, AA-077, AA-078, AA-079, AA-080, AA-081, AA-082, AA-083, AA-084, AA-085, AA-086, AA-087, AA-088, AA-096, AA-097, AA-098, AA-100, AA-102. */
export function createPresentation(
  view: ResultView, session: InitReply, lock: (phase: Phase) => void, requestFree?: (turn: FreeTurn) => void,
  request: typeof fetch = fetch,
) {
  const { open, resultMessage, showWin, format } = createResultDisplay(view, session)
  const latest = session.round?.spins.at(-1)
  // The settled sprites keep the window while the moving strips cover it.
  let confirmed = {
    balance: session.balance,
    win: session.round?.totalWin ?? 0,
    cells: latest ? winningCells(latest) : new Set<number>(),
  }
  let preview = confirmed.balance
  let beforeFreeSpin: Feature | null = null
  let phase: Phase
  let cancelCycle: (() => void) | undefined

  /** Created by AA-054. Modified by AA-071, AA-080. */
  function enter(next: Phase) {
    phase = next
    lock(phase)
    view.transition?.hud?.betweenSpins(phase === 'featurePending')
  }

  /** Created by AA-054. Modified by AA-055, AA-069, AA-102. */
  function begin(totalBet: number) {
    if (phase !== 'idle') return false
    cancelCycle?.()
    cancelCycle = undefined
    if (confirmed.balance < totalBet) {
      view.highlight(confirmed.cells)
      view.message.textContent = strings.errors.insufficientFunds
      return false
    }
    enter('requesting')
    preview = confirmed.balance - totalBet
    view.amount.textContent = format(preview)
    view.win.textContent = format(0)
    view.highlight(new Set())
    view.message.textContent = strings.messages.spinning
    return true
  }

  /** Created by AA-054. Modified by AA-055, AA-081, AA-097, AA-102. */
  function fail(message = strings.errors.spinUnconfirmed, next: 'idle' | 'blocked' = 'blocked') {
    view.autoplay?.stop()
    view.amount.textContent = format(confirmed.balance)
    view.win.textContent = format(confirmed.win)
    view.highlight(confirmed.cells)
    if (beforeFreeSpin) view.transition?.hud?.show(hudValues(beforeFreeSpin))
    view.message.textContent = message
    enter(next)
  }

  /** Created by AA-088. Modified by AA-096, AA-098, AA-102. */
  async function finishFeature(round: Round, outro: OutroView) {
    try {
      const stopTotal = await showOutro(outro, round, format, view.bigWin)
      if (!outro.button || !view.transition || !round.freeSpins) return
      await waitForDismissal(view.transition.clock, outro.button, 'outro')
      stopTotal?.()
      outro.musicLevel(1)
      const balance = await acknowledgeRound(request, session.sessionId, round.id)
      await playTransition(view.transition, 'base')
      confirmed = { balance, win: confirmed.win, cells: new Set() }
      const amount = format(balance)
      if (view.amount.textContent !== amount) view.amount.textContent = amount
      view.highlight(confirmed.cells)
      view.autoplay?.settled(round.totalWin, balance)
      enter('idle')
    } catch {
      fail()
    }
  }

  /** Created by AA-081. Modified by AA-086, AA-088. */
  function readyForNextSpin(round: Round, message: string) {
    view.message.textContent = message
    // A finished feature still owns the controls until the result is acknowledged.
    if (round.complete) {
      enter('featureComplete')
      if (view.outro) return finishFeature(round, view.outro)
      return
    }
    enter('featurePending')
    if (!view.transition || !requestFree) return
    // Callback created by AA-081.
    waitForFreeSpin(view.transition, round, view.message, turn => {
      beforeFreeSpin = round.freeSpins
      enter('requesting')
      view.highlight(new Set())
      requestFree(turn)
    })
  }

  /** Created by AA-054. Modified by AA-055, AA-068, AA-069, AA-070, AA-071, AA-072, AA-073, AA-074, AA-077, AA-078, AA-079, AA-080, AA-081, AA-082, AA-083, AA-084, AA-085, AA-087, AA-088, AA-096, AA-097, AA-098, AA-100, AA-102. */
  async function present(result: SpinReply, resetBet?: () => void) {
    if (phase !== 'requesting') return
    if ('error' in result) {
      if (result.error.code === 'SESSION_EXPIRED') return fail(strings.errors.sessionExpired)
      if (beforeFreeSpin) return fail()
      const refusal = refusedBet(result, confirmed.balance)
      if (!refusal) return fail()
      confirmed.balance = refusal.balance
      if (refusal.resetBet) resetBet?.()
      return fail(refusal.message, 'idle')
    }

    enter('presenting')
    const { spin, balance, round } = result
    const { quiet, cells, ordinary, big, message } = open(result)
    if (spin.type === 'free' && round.freeSpins) {
      const feature = round.freeSpins
      const hud = view.transition?.hud
      const collect = spin.wildPositions.length ? view.collect : undefined
      // The player sees the new total only after WIN finishes counting.
      const awarded = beforeFreeSpin?.awarded ?? feature.awarded
      if (collect) {
        // Callback created by AA-083.
        await playCollect(collect, spin, multiplier => {
          hud?.show(hudValues({ ...feature, multiplier, awarded }))
        })
      } else if (feature.multiplier !== beforeFreeSpin?.multiplier) {
        hud?.show(hudValues({ ...feature, awarded }))
      }
    }
    const payout = spin.type === 'free' && !quiet && spin.win > 0 ? freeSpinPayout(spin, round, format) : undefined
    if (payout) view.message.textContent = payout.message
    if (!quiet) view.highlight(cells)
    if (cells.size && view.showLines) {
      if (!payout) view.message.textContent = ''
      if (ordinary) view.counter?.announce(ordinary)
      await view.showLines(spin.lineWins, cells)
    }
    confirmed = { balance, cells, win: spin.type === 'free' ? round.totalWin : spin.win }
    if (spin.type === 'free') {
      beforeFreeSpin = null
      if (payout && ordinary && view.counter) {
        enter('counting')
        await view.counter.count(payout.target, ordinary, showWin, payout.start)
      } else showWin(confirmed.win)
      // A capped round ends here even when all five Scatters are visible.
      if (!round.capped && spin.freeSpinsAwarded > 0 && round.freeSpins) {
        view.transition?.hud?.show(hudValues(round.freeSpins))
        if (view.trigger && spin.scatter) {
          enter('presenting')
          await playRetrigger(view.trigger, view.message, spin.scatter, spin.freeSpinsAwarded)
        }
      }
      return readyForNextSpin(round, message)
    }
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
      const startsDive = !round.complete && spin.freeSpinsAwarded > 0
      if (startsDive && spin.scatter && view.trigger) {
        const ready = view.transition?.prepare()
        view.message.textContent = strings.messages.scatterWin
          .replace('{count}', String(spin.scatter.count)).replace('{amount}', format(spin.scatter.amount))
        await playTrigger(view.trigger, spin.scatter)
        if (view.intro) {
          view.message.textContent = ''
          await showIntro(view.trigger.clock, view.intro, spin.freeSpinsAwarded)
        }
        if (view.transition && round.freeSpins && await ready) {
          await playTransition(view.transition, round.freeSpins)
          return readyForNextSpin(round, message)
        }
      }
      view.message.textContent = message
    }
    // If the dive could not load, keep the award pending on its original screen.
    if (!round.complete) {
      view.autoplay?.stop()
      return enter('featurePending')
    }
    const automatic = view.autoplay?.active
    view.autoplay?.settled(round.totalWin, balance)
    enter('idle')
    if (view.cycle && ordinary && !automatic) {
      cancelCycle = startLineCycle(view.cycle, spin, view.message, format)
    }
  }

  view.win.textContent = format(confirmed.win)
  if (latest) {
    view.paint(latest.window)
    view.highlight(confirmed.cells)
  }
  if (session.round) {
    if (view.transition && session.round.freeSpins) {
      changeScene(view.transition, session.round.freeSpins)
    }
    readyForNextSpin(session.round, resultMessage(session.round, confirmed.win))
  } else enter('idle')
  return {
    /** Created by AA-054. */
    get phase() { return phase },
    begin, present, fail,
  }
}

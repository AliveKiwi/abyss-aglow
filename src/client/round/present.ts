import type { ReplayStep } from '../../protocol/history'
import type { InitReply } from '../../protocol/init'
import type { createAutoplay } from '../controls/autoplay'
import type { PaidSpin, Round } from '../../protocol/round'
import type { SpinFailure, SpinReply } from '../../protocol/spin'
import strings from '../data/strings.en.json' with { type: 'json' }
import { playCollect, type CollectView } from '../deep-dive/collect'
import { hudValues } from '../deep-dive/hud'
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
import { updateBalance } from '../session/balance'
import { canRestore, sessionAction } from '../session/errors'
import { loadSession, practiceSession } from '../session/load'
import { createMoneyFormatter } from '../session/money'
import { resumeRoute, savedScreen } from '../session/resume'
import type { createBigWin } from '../wins/big-win'
import type { BigWinTitle } from '../wins/big-win-tiers'
import type { createWinCounter } from '../wins/counter'
import { startLineCycle, type CycleView } from '../wins/cycle'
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
  welcome?: () => Promise<void>
  intro?: IntroView
  outro?: OutroView
  transition?: TransitionView
  collect?: CollectView
  cycle?: CycleView
}

export type Phase = 'idle' | 'requesting' | 'presenting' | 'counting' | 'featurePending' | 'featureComplete' | 'blocked'

export type ResultDisplay = Pick<ResultView, 'paint' | 'highlight' | 'win' | 'message'>

/** Created by AA-100. Modified by AA-118. */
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

  /** Created by AA-071. Modified by AA-073, AA-074, AA-118. */
  function showWin(value: number, title?: BigWinTitle) {
    if (title) {
      const label = strings.ui[`${title}Win`]
      if (view.message.textContent !== label) view.message.textContent = label
    }
    const text = format(value)
    if (view.win.textContent !== text) view.win.textContent = text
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

/** Created by AA-054. Modified by AA-055, AA-068, AA-069, AA-070, AA-071, AA-072, AA-073, AA-074, AA-077, AA-078, AA-079, AA-080, AA-081, AA-082, AA-083, AA-084, AA-085, AA-086, AA-087, AA-088, AA-096, AA-097, AA-098, AA-100, AA-102, AA-103, AA-104, AA-105, AA-106, AA-118. */
export function createPresentation(
  view: ResultView, session: InitReply, lock: (phase: Phase) => void, requestFree?: (turn: FreeTurn) => void,
  request: typeof fetch = fetch, restoreBet?: (lineBet?: number) => void,
) {
  const { open, resultMessage, showWin, format } = createResultDisplay(view, session)
  // The settled sprites keep the window while the moving strips cover it.
  let confirmed: { balance: number, win: number, cells: ReadonlySet<number> }
  let preview = session.balance
  let beforeFreeSpin: Round | null = null
  const refreshed = new Set<'freespin' | 'ack'>()
  let phase: Phase
  let cancelCycle: (() => void) | undefined

  /** Created by AA-054. Modified by AA-071, AA-080. */
  function enter(next: Phase) {
    phase = next
    lock(phase)
    view.transition?.hud?.betweenSpins(phase === 'featurePending')
  }

  /** Created by AA-054. Modified by AA-055, AA-069, AA-102, AA-118. */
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
    showWin(0)
    view.highlight(new Set())
    view.message.textContent = strings.messages.spinning
    return true
  }

  /** Created by AA-054. Modified by AA-055, AA-081, AA-097, AA-102, AA-103. */
  function fail(message = strings.errors.spinUnconfirmed, next: 'idle' | 'blocked' = 'blocked') {
    cancelCycle?.()
    cancelCycle = undefined
    view.autoplay?.stop()
    view.amount.textContent = format(confirmed.balance)
    view.win.textContent = format(confirmed.win)
    view.highlight(confirmed.cells)
    if (beforeFreeSpin?.freeSpins) view.transition?.hud?.show(hudValues(beforeFreeSpin.freeSpins))
    view.message.textContent = message
    enter(next)
  }

  /** Created by AA-088. Modified by AA-096, AA-098, AA-102, AA-103, AA-106. */
  async function finishFeature(round: Round, outro: OutroView, settledBalance: number) {
    try {
      const stopTotal = await showOutro(outro, round, format, view.bigWin)
      if (!outro.button || !view.transition || !round.freeSpins) return
      await waitForDismissal(view.transition.clock, outro.button, 'outro')
      stopTotal?.()
      outro.musicLevel(1)
      const reply = await acknowledgeRound(request, session.sessionId, round.id)
      if ('error' in reply) return await handleFailure(reply, round)
      // The final spin already paid. Acknowledgement only closes the saved round.
      if (reply.balance !== settledBalance) return fail()
      await playTransition(view.transition, 'base')
      confirmed = { balance: settledBalance, win: round.totalWin, cells: new Set() }
      updateBalance(view.amount, format(settledBalance))
      view.highlight(confirmed.cells)
      view.autoplay?.settled(round.totalWin, settledBalance)
      enter('idle')
    } catch {
      fail()
    }
  }

  /** Created by AA-081. Modified by AA-086, AA-088, AA-103, AA-106. */
  function readyForNextSpin(round: Round, message: string) {
    view.message.textContent = message
    // A finished feature still owns the controls until the result is acknowledged.
    if (round.complete) {
      enter('featureComplete')
      if (view.outro) return finishFeature(round, view.outro, confirmed.balance)
      return
    }
    enter('featurePending')
    if (!view.transition || !requestFree) return
    // Callback created by AA-081. Modified by AA-103.
    waitForFreeSpin(view.transition, round, view.message, turn => {
      beforeFreeSpin = round
      enter('requesting')
      view.highlight(new Set())
      requestFree(turn)
    })
  }

  /** Created by AA-104. Modified by AA-105. */
  async function resumeFeature(round: Round, stage: 'trigger' | 'freeSpins') {
    const { welcome, intro, transition } = view
    if (!welcome || !transition || !round.freeSpins) {
      view.message.textContent = strings.errors.artwork
      return enter('blocked')
    }
    enter('presenting')
    try {
      await welcome()
      if (stage === 'trigger') {
        if (!intro) return fail(strings.errors.artwork)
        const ready = transition.prepare()
        await showIntro(transition.clock, intro, round.freeSpins.awarded)
        if (!await ready) return fail(strings.errors.artwork)
        await playTransition(transition, round.freeSpins)
      }
      readyForNextSpin(round, resultMessage(round, confirmed.win))
    } catch {
      fail(strings.errors.artwork)
    }
  }

  /** Created by AA-103. Modified by AA-104, AA-105, AA-106. */
  function restore(saved: InitReply) {
    const { window, balance, cells, win } = savedScreen(saved)
    confirmed = { balance, win, cells }
    beforeFreeSpin = null
    view.win.textContent = format(win)
    if (window) {
      view.paint(window)
      view.highlight(cells)
    }
    const route = resumeRoute(saved.round)
    if (route.stage === 'idle') return enter('idle')
    const { round } = route
    if (view.transition && round.freeSpins) {
      changeScene(view.transition, route.scene === 'base' ? 'base' : round.freeSpins)
    }
    if (route.stage === 'outro') {
      updateBalance(view.amount, format(balance))
      return readyForNextSpin(round, resultMessage(round, win))
    }
    void resumeFeature(round, route.stage)
  }

  /** Created by AA-103. */
  function expire() {
    fail(strings.errors.sessionExpired)
  }

  /** Created by AA-103. Modified by AA-104, AA-106. */
  async function refresh(rejected: Round | null) {
    // A saved free spin can advance to a summary. Neither step can refresh itself indefinitely.
    if (rejected) {
      const step = rejected.complete ? 'ack' : 'freespin'
      if (refreshed.has(step)) return fail()
      refreshed.add(step)
    } else refreshed.clear()
    fail(strings.messages.checkingRound)
    const loaded = await loadSession(practiceSession, request, strings.errors.spinUnconfirmed)
    if (loaded.status === 'error') return fail(loaded.message)
    const saved = loaded.session
    if (!canRestore(session.sessionId, saved, rejected)) return fail()
    if (resumeRoute(saved.round).scene === 'freeSpins' && view.transition && !await view.transition.prepare()) {
      return fail(strings.errors.artwork)
    }
    restoreBet?.(saved.round?.lineBet)
    updateBalance(view.amount, format(saved.balance))
    view.message.textContent = ''
    if (!saved.round) {
      if (view.transition) changeScene(view.transition, 'base')
      view.highlight(new Set())
    }
    restore(saved)
  }

  /** Created by AA-103. */
  function handleFailure(result: SpinFailure, rejected: Round | null) {
    const action = sessionAction(result.error.code)
    if (action === 'expired') return expire()
    if (action === 'refresh') return refresh(rejected)
    if (rejected) return fail()
    const refusal = refusedBet(result, confirmed.balance)
    if (!refusal) return fail()
    confirmed.balance = refusal.balance
    if (refusal.resetBet) restoreBet?.()
    return fail(refusal.message, 'idle')
  }

  /** Created by AA-054. Modified by AA-055, AA-068, AA-069, AA-070, AA-071, AA-072, AA-073, AA-074, AA-077, AA-078, AA-079, AA-080, AA-081, AA-082, AA-083, AA-084, AA-085, AA-087, AA-088, AA-096, AA-097, AA-098, AA-100, AA-102, AA-103. */
  async function present(result: SpinReply) {
    if (phase !== 'requesting') return
    if ('error' in result) return handleFailure(result, beforeFreeSpin)

    refreshed.clear()
    enter('presenting')
    const { spin, balance, round } = result
    const { quiet, cells, ordinary, big, message } = open(result)
    if (spin.type === 'free' && round.freeSpins) {
      const feature = round.freeSpins
      const hud = view.transition?.hud
      const collect = spin.wildPositions.length ? view.collect : undefined
      // The player sees the new total only after WIN finishes counting.
      const awarded = beforeFreeSpin?.freeSpins?.awarded ?? feature.awarded
      if (collect) {
        // Callback created by AA-083.
        await playCollect(collect, spin, multiplier => {
          hud?.show(hudValues({ ...feature, multiplier, awarded }))
        })
      } else if (feature.multiplier !== beforeFreeSpin?.freeSpins?.multiplier) {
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

  restore(session)
  return {
    /** Created by AA-054. */
    get phase() { return phase },
    begin, present, fail, expire,
  }
}

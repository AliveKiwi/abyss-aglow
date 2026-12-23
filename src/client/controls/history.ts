import type { HistoryRequest, HistoryResult, ReplayStep } from '../../protocol/history'
import type { InitReply } from '../../protocol/init'
import type { Play, Stop } from '../audio/mixer'
import timings from '../data/presentation.json' with { type: 'json' }
import strings from '../data/strings.en.json' with { type: 'json' }
import type { createMotionClock } from '../motion/clock'
import { createResultDisplay, type ResultDisplay } from '../round/present'
import { sessionAction } from '../session/errors'

/** Created by AA-100. Modified by AA-103. */
export async function loadHistory(body: HistoryRequest, request: typeof fetch = fetch): Promise<HistoryResult | { expired: true }> {
  const response = await request('/api/history', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  if (!response.ok) throw new Error('History unavailable')
  const result = await response.json()
  if (sessionAction(result?.error?.code) === 'expired') return { expired: true }
  if (body.roundId) {
    const steps: ReplayStep[] = result.steps
    if (!Array.isArray(steps) || !steps.at(-1)?.round.complete) throw new Error('Missing completed round')
    for (const [index, { spin, round }] of steps.entries()) {
      if (round.id !== body.roundId || (index === 0 ? spin.type !== 'base' : spin.type !== 'free' || spin.index !== index)) {
        throw new Error('Invalid replay sequence')
      }
    }
  } else if (!Array.isArray(result.rounds)) throw new Error('Missing history')
  return result
}

type ReplayView = ResultDisplay & {
  describe: (step: ReplayStep, multiplier: number, awarded?: number) => void
  done: () => void
}

const holdMs = 1000
const stagger = timings.freeSpins.wildCollect.staggerBetweenWilds

/** Created by AA-100. */
export function playReplay(
  clock: ReturnType<typeof createMotionClock>, steps: ReplayStep[],
  options: Pick<InitReply, 'currency' | 'settings'>, view: ReplayView, play: Play,
) {
  const display = createResultDisplay(view, options)
  let index = 0
  let elapsed = 0
  let pending = 0
  let paused = false
  let stopCue: Stop | undefined
  let plan: ReturnType<typeof display.open>
  let retrigger = false

  /** Created by AA-100. */
  function pay() {
    const { spin, round } = steps[index]
    view.highlight(plan.cells)
    display.showWin(round.totalWin)
    view.message.textContent = plan.message
    if (round.capped) stopCue = play('max_win')
    else if (spin.type === 'base' && spin.freeSpinsAwarded) stopCue = play('fs_trigger')
    else if (spin.type === 'free' && spin.freeSpinsAwarded && spin.scatter) {
      retrigger = true
      view.message.textContent = strings.messages.scatterWin
        .replace('{count}', String(spin.scatter.count)).replace('{amount}', display.format(spin.scatter.amount))
    }
    if (index === steps.length - 1) {
      detach()
      view.done()
    }
  }

  /** Created by AA-100. */
  function show() {
    const step = steps[index]
    const { spin } = step
    plan = display.open(step)
    view.highlight(new Set())
    view.message.textContent = ''
    pending = spin.type === 'free' ? spin.wildPositions.length : 0
    view.describe(step, spin.type === 'free' ? spin.multiplierBefore : spin.multiplier,
      steps[index - 1]?.round.freeSpins?.awarded)
    if (!pending) pay()
  }

  // A recorded spin has no live turn to request. Advance only through saved entries.
  // Callback created by AA-100.
  const detach = clock.onFrame(delta => {
    if (paused) return
    elapsed += delta
    const step = steps[index]
    const { spin } = step
    if (pending && spin.type === 'free') {
      if (elapsed < stagger) return
      elapsed = 0
      pending--
      view.describe(step, spin.multiplier - pending, steps[index - 1].round.freeSpins?.awarded)
      if (!pending) pay()
      return
    }
    if (retrigger && elapsed >= holdMs / 2) {
      retrigger = false
      view.describe(step, spin.multiplier)
      view.message.textContent = strings.messages.retrigger.replace('{count}', String(spin.freeSpinsAwarded))
      stopCue = play('fs_retrigger')
      elapsed = 0
      return
    }
    if (elapsed < holdMs) return
    elapsed = 0
    index++
    show()
  })
  show()
  return {
    /** Created by AA-100. */
    togglePause() {
      paused = !paused
      return paused
    },
    /** Created by AA-100. */
    close() {
      detach()
      stopCue?.()
    },
  }
}

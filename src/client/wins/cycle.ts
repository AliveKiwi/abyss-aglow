import type { PaidSpin } from '../../protocol/round'
import type { Play, Stop } from '../audio/mixer'
import presentation from '../data/presentation.json' with { type: 'json' }
import strings from '../data/strings.en.json' with { type: 'json' }
import type { createMotionClock } from '../motion/clock'
import type { ReelWindow } from '../reels/window'
import { winningCells } from './highlight'

export type CycleView = {
  clock: ReturnType<typeof createMotionClock>
  reels: Pick<ReelWindow, 'lines' | 'highlights'>
  play: Play
}

const { startAfter, perLine } = presentation.win.lineCycle

/** Created by AA-069. */
export function startLineCycle(
  { clock, reels, play }: CycleView,
  spin: Pick<PaidSpin, 'lineWins' | 'scatter'>,
  message: Pick<HTMLElement, 'textContent'>,
  format: (amount: number) => string,
) {
  const awards = spin.scatter ? [...spin.lineWins, spin.scatter] : spin.lineWins
  if (!awards.length) return
  // Callback created by AA-069.
  const steps = awards.map(award => {
    const isLine = 'line' in award
    const lineWins = isLine ? [award] : []
    const cells = winningCells({ lineWins, scatter: isLine ? null : award })
    const text = isLine
      ? strings.messages.lineWin.replace('{line}', String(award.line))
      : strings.messages.scatterWin.replace('{count}', String(award.count))
    return { lineWins, cells, message: text.replace('{amount}', format(award.amount)) }
  })

  let elapsed = -startAfter
  let turn = -1
  let stopTick: Stop | undefined

  // Callback created by AA-069.
  const detach = clock.onFrame(delta => {
    elapsed += delta
    if (elapsed < 0) return
    const next = Math.floor(elapsed / perLine)
    if (next !== turn) {
      turn = next
      const step = steps[turn % steps.length]
      reels.lines.focus(step.lineWins, step.cells)
      reels.highlights.show(step.cells)
      message.textContent = step.message
      stopTick?.()
      stopTick = play('payline_tick')
    }
    reels.highlights.pulse(elapsed % perLine)
  })

  /** Created by AA-069. */
  return function cancel() {
    detach()
    stopTick?.()
    reels.lines.clear()
  }
}

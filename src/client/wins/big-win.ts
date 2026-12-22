import type { Play, Stop } from '../audio/mixer'
import presentation from '../data/presentation.json' with { type: 'json' }
import type { createMotionClock } from '../motion/clock'
import { amountAt, bigWinSequence, type BigWinTitle } from './big-win-tiers'

type BigWinView = {
  setTitle: (title: BigWinTitle, start: number) => void
  draw: (text: string, elapsed: number, opacity: number) => void
  close: () => void
}

/** Created by AA-073. Modified by AA-074. */
export function createBigWin(clock: ReturnType<typeof createMotionClock>, play: Play, view: BigWinView) {
  /** Created by AA-073. Modified by AA-074. */
  return function showBigWin(
    amount: number, totalBet: number, show: (value: number, title?: BigWinTitle) => string,
  ) {
    const { steps, final, exit, fade, end } = bigWinSequence(amount, totalBet)
    let elapsed = 0
    let value = 0
    let current = steps[0]
    view.setTitle(current.title, current.start)
    let text = show(value, current.title)
    view.draw(text, elapsed, 0)
    const stopMusic = play('mus_bigwin_loop', presentation.audio.musicFade)
    const cues: (Stop | undefined)[] = []

    // Callback created by AA-073. Modified by AA-074.
    return new Promise<void>(resolve => {
      // Callback created by AA-073. Modified by AA-074.
      const detach = clock.onFrame(delta => {
        const previous = elapsed
        elapsed += delta
        for (const step of steps) {
          if (previous < step.start && elapsed >= step.start) {
            current = step
            view.setTitle(step.title, step.start)
          }
          if (previous < step.cueAt && elapsed >= step.cueAt) {
            cues.push(play(step.title === 'big' ? 'bigwin_start' : 'bigwin_tier_up'))
          }
        }
        const next = amountAt(current, elapsed)
        if (value !== next || previous < current.start) {
          value = next
          text = show(value, current.title)
        }
        if (previous < final.finish && elapsed >= final.finish) cues.push(play('bigwin_end'))
        // A late frame shortens both fades by the same amount.
        const remaining = Math.max(0, end - elapsed)
        if (previous < exit && elapsed >= exit) stopMusic?.(remaining)
        if (remaining > 0) {
          const opacity = Math.min(1, elapsed / steps[0].cueAt, remaining / fade)
          return view.draw(text, elapsed, opacity)
        }
        detach()
        for (const stop of cues) stop?.()
        view.close()
        resolve()
      })
    })
  }
}

import type { Play, Stop } from '../audio/mixer'
import presentation from '../data/presentation.json' with { type: 'json' }
import strings from '../data/strings.en.json' with { type: 'json' }
import type { createMotionClock } from '../motion/clock'
import { amountAt, bigWinSequence, type BigWinTitle } from './big-win-tiers'
import { startCoinShower, type CoinField } from './coins'

export type BigWinView = {
  coins?: CoinField
  button: EventTarget & Pick<HTMLButtonElement, 'hidden' | 'ariaLabel'>
  setTitle: (title: BigWinTitle, start: number) => void
  draw: (text: string, elapsed: number, opacity: number) => void
  close: () => void
}

/** Created by AA-073. Modified by AA-074, AA-075, AA-076, AA-108. */
export function createBigWin(clock: ReturnType<typeof createMotionClock>, play: Play, view: BigWinView) {
  const { button } = view

  /** Created by AA-073. Modified by AA-074, AA-075, AA-076, AA-108. */
  return function showBigWin(
    amount: number, totalBet: number, show: (value: number, title?: BigWinTitle) => string,
  ) {
    const { steps, final, exit, fade, end } = bigWinSequence(amount, totalBet)
    let elapsed = 0
    let value = 0
    let current = steps[0]
    let pendingSteps = steps
    view.setTitle(current.title, current.start)
    let text = show(value, current.title)
    view.draw(text, elapsed, 0)
    let stopMusic = play('mus_bigwin_loop', presentation.audio.musicFade)
    const { coins } = view
    const shower = coins && startCoinShower(coins, play)
    const cues: (Stop | undefined)[] = []

    // Callback created by AA-073. Modified by AA-074, AA-075, AA-076, AA-108.
    return new Promise<void>(resolve => {
      button.ariaLabel = strings.ui.skip
      button.hidden = false
      button.addEventListener('click', tap)
      // Callback created by AA-075. Modified by AA-108.
      const detach = clock.onFrame(delta => drawAt(elapsed + delta), shower?.reproject)

      /** Created by AA-075. Modified by AA-076. */
      function tap() {
        if (elapsed >= final.finish) return dismiss()
        shower?.stop()
        // A jump skips every title cue, even one due during a 50× or 100× hold.
        pendingSteps = []
        if (current !== final) {
          current = final
          view.setTitle(final.title, final.start)
        }
        drawAt(final.finish)
      }

      /** Created by AA-073. Modified by AA-074, AA-075, AA-076. */
      function drawAt(time: number) {
        const previous = elapsed
        elapsed = time
        for (const step of pendingSteps) {
          if (previous < step.start && elapsed >= step.start) {
            shower?.advanceTo(step.start, current.title)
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
        if (previous < final.finish && elapsed >= final.finish) {
          button.ariaLabel = strings.ui.close
          cues.push(play('bigwin_end'))
        }
        // A late frame shortens both fades by the same amount.
        const remaining = end - elapsed
        if (remaining <= 0) return dismiss()
        shower?.advanceTo(elapsed, current.title)
        if (previous < exit && elapsed >= exit) {
          stopMusic?.(remaining)
          stopMusic = undefined
        }
        const opacity = Math.min(1, elapsed / steps[0].cueAt, remaining / fade)
        view.draw(text, elapsed, opacity)
      }

      /** Created by AA-075. Modified by AA-076. */
      function dismiss() {
        detach()
        button.removeEventListener('click', tap)
        button.hidden = true
        shower?.stop()
        stopMusic?.(0)
        for (const stop of cues) stop?.()
        view.close()
        resolve()
      }
    })
  }
}

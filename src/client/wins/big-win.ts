import type { Play, Stop } from '../audio/mixer'
import motion from '../data/motion.json' with { type: 'json' }
import presentation from '../data/presentation.json' with { type: 'json' }
import type { createMotionClock } from '../motion/clock'

type BigWinView = {
  draw: (text: string, elapsed: number, opacity: number) => void
  close: () => void
}

/** Created by AA-073. */
export function createBigWin(clock: ReturnType<typeof createMotionClock>, play: Play, view: BigWinView) {
  const { tiers, holdAtEnd } = presentation.bigWin
  const { countUp } = tiers[0]
  const { big_in, big_out } = motion.bigwin
  const exit = countUp + holdAtEnd
  const end = exit + big_out.durationMs

  /** Created by AA-073. */
  return function showBigWin(amount: number, show: (value: number) => string) {
    let elapsed = 0
    let value = 0
    let text = show(value)
    view.draw(text, elapsed, 0)
    const stopMusic = play('mus_bigwin_loop', presentation.audio.musicFade)
    let stopHit: Stop | undefined
    let stopEnd: Stop | undefined
    // Callback created by AA-073.
    const entrance = clock.play('bigwin', 'big_in', cue => {
      if (cue === 'title_hit') stopHit = play('bigwin_start')
    })

    // Callback created by AA-073.
    return new Promise<void>(resolve => {
      // Callback created by AA-073.
      const detach = clock.onFrame(delta => {
        const previous = elapsed
        elapsed += delta
        const next = elapsed >= countUp ? amount : Math.floor(amount * elapsed / countUp)
        if (value !== next) {
          value = next
          text = show(value)
        }
        if (previous < countUp && elapsed >= countUp) stopEnd = play('bigwin_end')
        // A late frame shortens both fades by the same amount.
        const remaining = Math.max(0, end - elapsed)
        if (previous < exit && elapsed >= exit) stopMusic?.(remaining)
        if (remaining > 0) {
          const opacity = Math.min(1, elapsed / big_in.cues.title_hit, remaining / big_out.durationMs)
          return view.draw(text, elapsed, opacity)
        }
        detach()
        entrance.cancel()
        stopHit?.()
        stopEnd?.()
        view.close()
        resolve()
      })
    })
  }
}

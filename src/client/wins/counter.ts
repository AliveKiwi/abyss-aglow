import type { Play, Sound, Stop } from '../audio/mixer'
import type presentation from '../data/presentation.json'
import type { createMotionClock } from '../motion/clock'

type WinTier = typeof presentation.win.tiers[number]

/** Created by AA-071. */
export function createWinCounter(clock: ReturnType<typeof createMotionClock>, play: Play) {
  let finishActive: (() => void) | undefined
  let stopCue: Stop | undefined

  /** Created by AA-071. */
  function announce(tier: WinTier) {
    stopCue?.()
    stopCue = play(tier.sound as Sound)
  }

  /** Created by AA-071. */
  function skip() {
    finishActive?.()
  }

  /** Created by AA-071. */
  function count(amount: number, tier: WinTier, show: (value: number) => void) {
    skip()
    let elapsed = 0
    let displayed = 0
    show(displayed)
    const stopLoop = play('countup_loop')
    // Callback created by AA-071.
    return new Promise<void>(resolve => {
      // Callback created by AA-071.
      const detach = clock.onFrame(delta => {
        elapsed += delta
        if (elapsed >= tier.countUp) return finish()
        const value = Math.floor(amount * elapsed / tier.countUp)
        if (value === displayed) return
        displayed = value
        show(value)
      })

      /** Created by AA-071. */
      function finish() {
        finishActive = undefined
        detach()
        stopLoop?.()
        // The server's amount is exact even if the last animation frame was early or late.
        show(amount)
        stopCue?.()
        stopCue = play('countup_end')
        resolve()
      }

      finishActive = finish
    })
  }

  return { announce, count, skip }
}

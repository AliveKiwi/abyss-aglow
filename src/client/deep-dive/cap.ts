import type { Play, Sound } from '../audio/mixer'
import presentation from '../data/presentation.json' with { type: 'json' }
import type { createMotionClock } from '../motion/clock'
import type { BigWinView } from '../wins/big-win'

export type MaximumView = {
  clock: ReturnType<typeof createMotionClock>
  load: () => Promise<Pick<BigWinView, 'setTitle' | 'draw' | 'close'> | undefined>
}

/** Created by AA-087. Modified by AA-114. */
export async function showMaximum(view: MaximumView, play: Play, amount: string) {
  const layer = await view.load()
  const { sound, hold } = presentation.freeSpins.maxWin
  const stop = play(sound as Sound)
  layer?.setTitle('epic', 0)
  layer?.draw(amount, 0, 1)
  let elapsed = 0
  // Callback created by AA-087.
  return new Promise<void>(resolve => {
    // Callback created by AA-087.
    const detach = view.clock.onFrame(delta => {
      elapsed += delta
      if (elapsed < hold) return layer?.draw(amount, elapsed, 1)
      detach()
      stop?.()
      layer?.close()
      resolve()
    })
  })
}

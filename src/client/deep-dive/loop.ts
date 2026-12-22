import type { Round } from '../../protocol/round'
import presentation from '../data/presentation.json' with { type: 'json' }
import strings from '../data/strings.en.json' with { type: 'json' }
import { hudValues } from './hud'
import type { TransitionView } from './transition'

export type FreeTurn = { roundId: string, index: number }

/** Created by AA-081. */
export function waitForFreeSpin(
  { clock, hud, play }: TransitionView,
  round: Round,
  message: Pick<HTMLElement, 'textContent'>,
  start: (turn: FreeTurn) => void,
) {
  const feature = round.freeSpins
  if (round.complete || !feature || feature.remaining <= 0) return
  let elapsed = 0
  // Callback created by AA-081.
  const detach = clock.onFrame(delta => {
    if (hud?.infoOpen?.()) return
    elapsed += delta
    if (elapsed < presentation.freeSpins.spinStartDelay) return
    // Spend this delay before starting the request. A late reply cannot start a second spin.
    detach()
    const index = feature.played + 1
    hud?.show(hudValues({ ...feature, played: index }))
    play('payline_tick')
    message.textContent = feature.remaining === 1 ? strings.messages.lastFreeSpin
      : strings.messages.freeSpinNumber.replace('{current}', String(index)).replace('{total}', String(feature.awarded))
    start({ roundId: round.id, index })
  })
}

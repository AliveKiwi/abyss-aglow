import type { Round } from '../../protocol/round'
import type { Play } from '../audio/mixer'
import presentation from '../data/presentation.json' with { type: 'json' }
import strings from '../data/strings.en.json' with { type: 'json' }
import type { createMoneyFormatter } from '../session/money'
import type { createBigWin } from '../wins/big-win'
import { showMaximum, type MaximumView } from './cap'
import type { PanelButton } from './panel'

export type OutroView = {
  button?: PanelButton
  maximum?: MaximumView
  open: (title: string, amount: string, caption: string) => void
  play: Play
  musicLevel: (level: number) => void
}

/** Created by AA-086. Modified by AA-087, AA-088. */
export async function showOutro(
  view: OutroView, round: Round, format: ReturnType<typeof createMoneyFormatter>, bigWin?: ReturnType<typeof createBigWin>,
) {
  const { freeSpins, totalWin, totalBet } = round
  if (!freeSpins || !round.complete) return
  if (round.capped) {
    if (view.maximum) await showMaximum(view.maximum, view.play, format(totalWin))
  } else if (totalWin >= presentation.bigWin.tiers[0].minBet * totalBet && bigWin) {
    // Only the title counts up again. Keep WIN at the credited total.
    await bigWin(totalWin, totalBet, format)
  }
  const caption = strings.panels.featureOutroCaption.replace('{count}', String(freeSpins.played))
  view.open(strings.panels.featureOutroTitle, format(totalWin), caption)
  view.musicLevel(presentation.audio.duckMusicDuringFeatureIntro)
  return view.play('fs_total_win')
}

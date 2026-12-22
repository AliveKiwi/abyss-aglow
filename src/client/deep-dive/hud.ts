import type { Round } from '../../protocol/round'
import strings from '../data/strings.en.json' with { type: 'json' }

export type Feature = NonNullable<Round['freeSpins']>
export type HudView = {
  show: (values: ReturnType<typeof hudValues>) => void
  hide: () => void
  betweenSpins: (available: boolean) => void
  infoOpen?: () => boolean
}

/** Created by AA-080. */
export function hudValues({ multiplier, played, awarded }: Feature) {
  const { multiplierValue, freeSpinsCount } = strings.ui
  return {
    multiplier: multiplierValue.replace('{value}', String(multiplier)),
    count: freeSpinsCount.replace('{played}', String(played)).replace('{total}', String(awarded)),
  }
}

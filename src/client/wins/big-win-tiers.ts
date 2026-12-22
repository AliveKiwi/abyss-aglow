import motion from '../data/motion.json' with { type: 'json' }
import presentation from '../data/presentation.json' with { type: 'json' }

export type BigWinTitle = 'big' | 'mega' | 'epic'

type Step = {
  title: BigWinTitle
  start: number
  finish: number
  from: number
  to: number
  cueAt: number
}

/** Amounts are in minor units. All times start at the opening of BIG.
 * Created by AA-074.
 */
export function bigWinSequence(amount: number, totalBet: number) {
  const { tiers, holdAtEnd } = presentation.bigWin
  const steps: Step[] = []
  let from = 0
  let start = 0
  for (const [index, tier] of tiers.entries()) {
    if (amount < tier.minBet * totalBet) break
    const title = tier.title as BigWinTitle
    const next = tiers[index + 1]
    const to = next ? Math.min(amount, next.minBet * totalBet) : amount
    // Exactly 50× or 100× earns the new title with no more cents to count.
    const finish = start + (to === from ? 0 : tier.countUp)
    const cue = title === 'big' ? motion.bigwin.big_in.cues.title_hit
      : motion.bigwin[`${title}_in`].cues.tier_up
    steps.push({ title, start, finish, from, to, cueAt: start + cue })
    from = to
    start = finish
  }
  const final = steps.at(-1)
  if (!final) throw new RangeError('Payout does not qualify for a Big Win')
  const exit = final.finish + holdAtEnd
  const fade = motion.bigwin[`${final.title}_out`].durationMs
  return { steps, final, exit, fade, end: exit + fade }
}

/** Created by AA-074. */
export function amountAt({ from, to, start, finish }: Step, elapsed: number) {
  if (elapsed >= finish) return to
  return from + Math.floor((to - from) * (elapsed - start) / (finish - start))
}

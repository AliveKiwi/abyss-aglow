type RoundTotals = { totalWin: number, featureWin: number }

/**
 * Both totals are in credits. Only totalWin already includes the paid trigger.
 * Created by AA-036.
 */
export function creditFreeSpin(totals: RoundTotals, creditedWin: number) {
  return {
    totalWin: totals.totalWin + creditedWin,
    featureWin: totals.featureWin + creditedWin,
  }
}

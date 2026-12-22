import math from '../../game-data/abyss-aglow.math.json' with { type: 'json' }

/** Created by AA-092. */
export function displayPays(bet: { lineBet: number, totalBet: number }): Record<string, Record<number, number>> {
  const pays: Record<string, Record<number, number>> = {}
  for (const [symbol, rates] of Object.entries({ ...math.paytable, [math.scatter.symbol]: math.scatter.pays })) {
    const unit = symbol === math.scatter.symbol ? bet.totalBet : bet.lineBet
    pays[symbol] = {}
    for (const [count, rate] of Object.entries(rates)) pays[symbol][Number(count)] = rate * unit
  }
  return pays
}

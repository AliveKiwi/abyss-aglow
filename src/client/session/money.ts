import type { InitReply } from '../../protocol/init'

const wholeUnits = new Intl.NumberFormat('en-US')

/** Created by AA-011. */
export function createMoneyFormatter(currency: InitReply['currency']) {
  const { symbol, minorUnits, symbolBefore } = currency
  const scale = 10n ** BigInt(minorUnits)

  /** Created by AA-011. */
  return function formatMoney(amount: number) {
    if (!Number.isSafeInteger(amount)) throw new RangeError('Expected a safe integer in minor units')

    // Integer division keeps the last digit exact even at Number.MAX_SAFE_INTEGER.
    const units = BigInt(Math.abs(amount))
    let value = wholeUnits.format(units / scale)
    if (minorUnits > 0) {
      const fraction = (units % scale).toString().padStart(minorUnits, '0')
      value += '.' + fraction
    }

    const money = symbolBefore ? symbol + value : value + symbol
    return amount < 0 ? '-' + money : money
  }
}

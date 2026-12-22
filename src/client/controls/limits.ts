import type { InitReply } from '../../protocol/init'
import strings from '../data/strings.en.json' with { type: 'json' }

export type Limits = { feature?: boolean, winAbove?: number, balanceBelow?: number }

/** Created by AA-098. */
export function reachedLimit(limits: Limits, totalWin: number, balance: number) {
  return (limits.winAbove !== undefined && totalWin > limits.winAbove)
    || (limits.balanceBelow !== undefined && balance < limits.balanceBelow)
}

/** Created by AA-098. */
export function limitAmount(text: string, digits: number) {
  const value = text.trim()
  if (!value) return undefined
  const [units, fraction = ''] = value.split('.')
  if (!/^\d+(\.\d+)?$/.test(value) || fraction.length > digits) return null
  const amount = Number(units + fraction.padEnd(digits, '0'))
  return Number.isSafeInteger(amount) ? amount : null
}

/** Created by AA-098. */
export function connectLimits(panel: HTMLDialogElement, currency: InitReply['currency']) {
  const feature = panel.querySelector<HTMLInputElement>('#limit-feature')!
  const win = panel.querySelector<HTMLInputElement>('#limit-win')!
  const balance = panel.querySelector<HTMLInputElement>('#limit-balance')!
  feature.labels![0].append(strings.panels.autoplayStopOnFeature)
  for (const [field, label] of [
    [win, strings.panels.autoplayStopOnWin], [balance, strings.panels.autoplayStopOnBalance],
  ] as const) {
    field.labels![0].prepend(`${label} (${currency.code})`)
    field.placeholder = strings.ui.off
  }

  /** Created by AA-098. */
  return function readLimits(): Limits | undefined {
    const limits: Limits = { feature: feature.checked }
    for (const [key, field] of [['winAbove', win], ['balanceBelow', balance]] as const) {
      const amount = limitAmount(field.value, currency.minorUnits)
      field.setCustomValidity(amount === null ? strings.errors.limit : '')
      if (amount === null) {
        field.reportValidity()
        return
      }
      if (amount !== undefined) limits[key] = amount
    }
    return limits
  }
}

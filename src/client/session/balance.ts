import strings from '../data/strings.en.json' with { type: 'json' }
import type { LoadResult } from './load'
import { createMoneyFormatter } from './money'

type BalanceView = {
  label: Pick<HTMLElement, 'textContent'>
  amount: Pick<HTMLElement, 'textContent'>
  progress: Pick<HTMLProgressElement, 'value' | 'hidden'>
}

/** Created by AA-106. */
export function updateBalance(amount: BalanceView['amount'], text: string) {
  // Recovery may have displayed the settled balance before the loader returns.
  if (amount.textContent !== text) amount.textContent = text
}

/** Created by AA-012. Modified by AA-049, AA-106. */
export async function showBalance(
  view: BalanceView,
  load: (report: (percent: number) => void) => Promise<LoadResult>,
) {
  /** Created by AA-049. */
  function report(percent: number) {
    view.progress.value = percent
    view.progress.hidden = percent === 100
    view.label.textContent = percent === 100
      ? strings.ui.starting
      : strings.ui.loading.replace('{percent}', String(percent))
  }

  report(0)
  view.amount.textContent = ''

  let amount: string
  try {
    const result = await load(report)
    if (result.status === 'error') {
      view.label.textContent = result.message
      return
    }

    const formatMoney = createMoneyFormatter(result.session.currency)
    amount = formatMoney(result.session.balance)
  } catch {
    view.label.textContent = strings.errors.generic
    return
  } finally {
    view.progress.hidden = true
  }

  view.label.textContent = strings.ui.balance
  updateBalance(view.amount, amount)
}

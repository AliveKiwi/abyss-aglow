import strings from '../data/strings.en.json' with { type: 'json' }
import type { LoadResult } from './load'
import { createMoneyFormatter } from './money'

type BalanceView = {
  label: Pick<HTMLElement, 'textContent'>
  amount: Pick<HTMLElement, 'textContent'>
}

/** Created by AA-012. */
export async function showBalance(view: BalanceView, load: () => Promise<LoadResult>) {
  view.label.textContent = strings.ui.loading.replace('{percent}', '0')
  view.amount.textContent = ''

  let amount: string
  try {
    const result = await load()
    if (result.status === 'error') {
      view.label.textContent = result.message
      return
    }

    const formatMoney = createMoneyFormatter(result.session.currency)
    amount = formatMoney(result.session.balance)
  } catch {
    view.label.textContent = strings.errors.generic
    return
  }

  view.label.textContent = strings.ui.balance
  view.amount.textContent = amount
}

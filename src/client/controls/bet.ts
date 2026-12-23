import { bindButton } from './button'
import type { InitReply } from '../../protocol/init'
import strings from '../data/strings.en.json' with { type: 'json' }
import { createMoneyFormatter } from '../session/money'

type BetButton = EventTarget & Pick<HTMLButtonElement, 'disabled' | 'ariaLabel'>
type BetView = {
  label: Pick<HTMLElement, 'textContent'>
  amount: Pick<HTMLElement, 'textContent'>
  minus: BetButton
  plus: BetButton
}

/** Created by AA-052. Modified by AA-090, AA-102. */
export function createBetControl(view: BetView, { bet, currency, round }: InitReply) {
  const { lineBetLevels, defaultLineBetIndex, lines } = bet
  let index = round ? lineBetLevels.indexOf(round.lineBet) : defaultLineBetIndex
  let locked = round !== null
  const formatMoney = createMoneyFormatter(currency)
  view.label.textContent = strings.ui.totalBet
  view.minus.ariaLabel = strings.ui.decreaseBet
  view.plus.ariaLabel = strings.ui.increaseBet

  const control = {
    /** Created by AA-052. */
    get lineBet() { return lineBetLevels[index] },
    /** Created by AA-052. */
    get totalBet() { return this.lineBet * lines },
    /** Created by AA-052. Modified by AA-102. */
    setLocked(value: boolean) {
      locked = value
      view.minus.disabled = locked || index === 0
      view.plus.disabled = locked || index === lineBetLevels.length - 1
    },
    /** Created by AA-102. */
    resetToDefault() {
      index = defaultLineBetIndex
      showSelection()
    },
  }

  /** Created by AA-052. Modified by AA-102. */
  function showSelection() {
    view.amount.textContent = formatMoney(control.totalBet)
    control.setLocked(locked)
  }

  /** Created by AA-052. Modified by AA-090, AA-102. */
  function bindStep(button: BetButton, direction: -1 | 1) {
    // Callback created by AA-052. Modified by AA-090, AA-102.
    bindButton(button, () => {
      index += direction
      showSelection()
    })
  }

  showSelection()
  bindStep(view.minus, -1)
  bindStep(view.plus, 1)
  return control
}

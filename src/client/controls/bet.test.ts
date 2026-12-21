import { expect, test } from 'vitest'
import { initReply } from '../../../tests/fixtures/init'
import { hasPublicFile } from '../../../tests/fixtures/public-file'
import { createBetControl } from './bet'

/** Created by AA-052. */
function button() {
  return Object.assign(new EventTarget(), { disabled: false, ariaLabel: '' })
}

/** Created by AA-052. */
function setup(session = initReply) {
  const label = { textContent: '' }
  const amount = { textContent: '' }
  const minus = button()
  const plus = button()
  const bet = createBetControl({ label, amount, minus, plus }, session)
  return { label, amount, minus, plus, bet }
}

// Dispatch even when disabled to exercise the guard inside the control.
/** Created by AA-052. */
function press(button: EventTarget) {
  button.dispatchEvent(new Event('click'))
}

// Created by AA-052.
test('the default costs $1.00 and one step takes all 20 lines from 5 to 10 cents each', () => {
  const { label, amount, minus, plus, bet } = setup()
  expect(label.textContent).toBe('TOTAL BET')
  expect(minus.ariaLabel).toBe('Decrease bet')
  expect(plus.ariaLabel).toBe('Increase bet')
  expect(bet.lineBet).toBe(5)
  expect(bet.totalBet).toBe(100)
  expect(amount.textContent).toBe('$1.00')

  press(plus)
  expect(bet.lineBet).toBe(10)
  expect(bet.totalBet).toBe(200)
  expect(amount.textContent).toBe('$2.00')
  press(minus)
  expect(amount.textContent).toBe('$1.00')
})

// Created by AA-052.
test('minus stops at the first level and plus can move away', () => {
  const { amount, minus, plus, bet } = setup()
  for (let i = 0; i < 4; i++) press(minus)
  expect(minus.disabled).toBe(true)
  expect(plus.disabled).toBe(false)
  press(minus)
  expect(bet.lineBet).toBe(1)
  expect(amount.textContent).toBe('$0.20')
  press(plus)
  expect(amount.textContent).toBe('$0.40')
  expect(minus.disabled).toBe(false)
})

// Created by AA-052.
test('plus stops at the last level and minus can move away', () => {
  const { amount, minus, plus, bet } = setup()
  for (let i = 0; i < 10; i++) press(plus)
  expect(plus.disabled).toBe(true)
  expect(minus.disabled).toBe(false)
  press(plus)
  expect(bet.lineBet).toBe(500)
  expect(amount.textContent).toBe('$100.00')
  press(minus)
  expect(amount.textContent).toBe('$50.00')
  expect(plus.disabled).toBe(false)
})

// Created by AA-052.
test('a pending spin freezes both directions at the selected stake until the reply', () => {
  const { amount, minus, plus, bet } = setup()
  press(plus)
  bet.setLocked(true)
  expect(minus.disabled).toBe(true)
  expect(plus.disabled).toBe(true)
  for (const button of [minus, plus]) {
    press(button)
    expect(bet.lineBet).toBe(10)
    expect(amount.textContent).toBe('$2.00')
  }
  bet.setLocked(false)
  press(minus)
  expect(amount.textContent).toBe('$1.00')
})

// Created by AA-052.
test('unlocking restores the limit even when the first level is also the last', () => {
  const { amount, minus, plus, bet } = setup({
    ...initReply,
    bet: { lines: 20, lineBetLevels: [5], defaultLineBetIndex: 0 },
  })
  bet.setLocked(true)
  bet.setLocked(false)
  expect(minus.disabled).toBe(true)
  expect(plus.disabled).toBe(true)
  press(minus)
  press(plus)
  expect(amount.textContent).toBe('$1.00')
})

// Created by AA-052.
test('a resumed feature keeps the original stake locked even when the default differs', () => {
  const { amount, minus, plus, bet } = setup({
    ...initReply,
    round: {
      id: 'r-1', lineBet: 10, totalBet: 200, complete: false, acknowledged: false,
      totalWin: 400, capped: false, spins: [],
      freeSpins: { awarded: 10, played: 0, remaining: 10, multiplier: 1, featureWin: 0 },
    },
  })
  expect(amount.textContent).toBe('$2.00')
  expect(minus.disabled).toBe(true)
  expect(plus.disabled).toBe(true)
  press(plus)
  expect(bet.lineBet).toBe(10)
})

// Created by AA-052.
test('the session supplies the levels, default, line count and currency', () => {
  const { amount, plus } = setup({
    ...initReply,
    bet: { lines: 3, lineBetLevels: [4, 11], defaultLineBetIndex: 0 },
    currency: { code: 'VND', symbol: '₫', minorUnits: 0, symbolBefore: false },
  })
  expect(amount.textContent).toBe('12₫')
  press(plus)
  expect(amount.textContent).toBe('33₫')
  expect(plus.disabled).toBe(true)
})

// Created by AA-052.
test('the site includes both bet icons and all three round button states', () => {
  for (const file of [
    'icons/icon_minus', 'icons/icon_plus', 'buttons/btn_round',
    'buttons/btn_round_pressed', 'buttons/btn_round_disabled',
  ]) {
    expect(hasPublicFile(`/assets/art/ui/${file}.png`), file).toBe(true)
  }
})

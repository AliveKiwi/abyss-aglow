import { expect, test } from 'vitest'
import { initReply as session } from '../../../tests/fixtures/init'
import strings from '../data/strings.en.json' with { type: 'json' }
import { showBalance } from './balance'

/** Created by AA-012. */
function createView() {
  return { label: { textContent: '' }, amount: { textContent: '' } }
}

// Created by AA-012.
test('shows loading first, then the formatted balance from the session', async () => {
  const view = createView()
  // Callback created by AA-012.
  const pending = showBalance(view, async () => ({ status: 'ready', session }))

  expect(view.label.textContent).toBe('LOADING 0%')
  expect(view.amount.textContent).toBe('')

  await pending
  expect(view.label.textContent).toBe('BALANCE')
  expect(view.amount.textContent).toBe('$1,250.00')
})

// Created by AA-012.
test('a real zero balance is displayed', async () => {
  const view = createView()
  // Callback created by AA-012.
  await showBalance(view, async () => ({ status: 'ready', session: { ...session, balance: 0 } }))
  expect(view.amount.textContent).toBe('$0.00')
})

// Created by AA-012.
test('uses the currency and amount supplied by the session', async () => {
  const view = createView()
  const currency = { code: 'VND', symbol: '₫', minorUnits: 0, symbolBefore: false }
  // Callback created by AA-012.
  await showBalance(view, async () => ({
    status: 'ready',
    session: { ...session, currency, balance: 3_456 },
  }))
  expect(view.amount.textContent).toBe('3,456₫')
})

// Created by AA-012.
test('a failed session replaces the old balance with only the error message', async () => {
  const view = createView()
  view.amount.textContent = '$10.00'
  const message = strings.errors.sessionExpired

  // Callback created by AA-012.
  const pending = showBalance(view, async () => ({ status: 'error', message }))
  expect(view.amount.textContent).toBe('')

  await pending
  expect(view.label.textContent).toBe(message)
  expect(view.amount.textContent).toBe('')
})

// Created by AA-012.
test('a rejected request leaves no amount or loading percentage', async () => {
  const view = createView()
  // Callback created by AA-012.
  await showBalance(view, async () => { throw new Error('offline') })

  expect(view.label.textContent).toBe(strings.errors.generic)
  expect(view.amount.textContent).toBe('')
})

// Created by AA-012.
test('an invalid balance never becomes a displayed number', async () => {
  const view = createView()
  // Callback created by AA-012.
  await showBalance(view, async () => ({
    status: 'ready',
    session: { ...session, balance: 1.5 },
  }))

  expect(view.label.textContent).toBe(strings.errors.generic)
  expect(view.amount.textContent).toBe('')
})

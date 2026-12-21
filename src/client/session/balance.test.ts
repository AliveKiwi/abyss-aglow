import { expect, test } from 'vitest'
import { initReply as session } from '../../../tests/fixtures/init'
import strings from '../data/strings.en.json' with { type: 'json' }
import { showBalance } from './balance'

/** Created by AA-012. Modified by AA-049. */
function createView() {
  return {
    label: { textContent: '' },
    amount: { textContent: '' },
    progress: { value: 0, hidden: true },
  }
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

// Created by AA-049.
test('finishing the artwork still leaves the balance hidden until the session arrives', async () => {
  const view = createView()
  let update!: (percent: number) => void
  // Callback created by AA-049.
  const pending = showBalance(view, async report => {
    update = report
    return { status: 'ready', session }
  })

  expect(view.progress).toEqual({ value: 0, hidden: false })
  update(94)
  expect(view.label.textContent).toBe('LOADING 94%')
  expect(view.progress).toEqual({ value: 94, hidden: false })
  update(100)
  expect(view.label.textContent).toBe('STARTING GAME…')
  expect(view.progress.hidden).toBe(true)
  expect(view.amount.textContent).toBe('')

  await pending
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

// Created by AA-012. Modified by AA-049.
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
  expect(view.progress.hidden).toBe(true)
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

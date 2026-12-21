import { expect, test } from 'vitest'
import type { InitReply } from '../../protocol/init'
import { createMoneyFormatter } from './money'

const usd: InitReply['currency'] = {
  code: 'USD', symbol: '$', minorUnits: 2, symbolBefore: true,
}

// Created by AA-011.
test.each([
  [0, '$0.00'],
  [5, '$0.05'],
  [-5, '-$0.05'],
  [125_000, '$1,250.00'],
  [Number.MAX_SAFE_INTEGER, '$90,071,992,547,409.91'],
])('formats %i minor units as %s', (amount, expected) => {
  const formatMoney = createMoneyFormatter(usd)
  expect(formatMoney(amount)).toBe(expected)
})

// Created by AA-011.
test('a zero-decimal currency can put its symbol after the amount', () => {
  const formatMoney = createMoneyFormatter({
    code: 'VND', symbol: '₫', minorUnits: 0, symbolBefore: false,
  })

  expect(formatMoney(1_250)).toBe('1,250₫')
})

// Created by AA-011.
test.each([1.5, Number.MAX_SAFE_INTEGER + 1])('rejects %s as an invalid amount', amount => {
  const formatMoney = createMoneyFormatter(usd)
  // Callback created by AA-011.
  expect(() => formatMoney(amount)).toThrow(RangeError)
})

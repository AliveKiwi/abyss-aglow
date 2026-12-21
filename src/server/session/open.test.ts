import { expect, test } from 'vitest'
import { createSessionStore } from './open'

// Created by AA-008. Modified by AA-028.
test('a new practice session starts with 125,000 minor units, no round and no replies', () => {
  const sessions = createSessionStore()

  expect(sessions.open('token-a')).toEqual({
    sessionId: expect.any(String),
    balance: 125_000,
    round: null,
    replies: new Map(),
  })
})

// Created by AA-008.
test('reopening the same token keeps its session ID and updated balance', () => {
  const sessions = createSessionStore()
  const first = sessions.open('token-a')
  const originalId = first.sessionId
  first.balance = 124_900

  const reopened = sessions.open('token-a')
  expect(reopened.balance).toBe(124_900)
  expect(reopened.sessionId).toBe(originalId)
})

// Created by AA-008.
test('different tokens have separate sessions and balances', () => {
  const sessions = createSessionStore()
  const first = sessions.open('token-a')
  first.balance = 124_900

  const second = sessions.open('token-b')
  expect(second.balance).toBe(125_000)
  expect(second.sessionId).not.toBe(first.sessionId)

  second.balance = 50_000
  expect(sessions.open('token-a').balance).toBe(124_900)
})

// Created by AA-008.
test('only a new token needs a new session ID', () => {
  let nextId = 1
  // Callback created by AA-008.
  const sessions = createSessionStore(() => `s-${nextId++}`)

  expect(sessions.open('token-a').sessionId).toBe('s-1')
  expect(sessions.open('token-a').sessionId).toBe('s-1')
  expect(sessions.open('token-b').sessionId).toBe('s-2')
})

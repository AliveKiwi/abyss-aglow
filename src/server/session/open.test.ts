import { DatabaseSync } from 'node:sqlite'
import { describe, expect, onTestFinished, test } from 'vitest'
import { createSqliteSessionStore } from '../storage/sqlite'
import { createSessionStore } from './open'

/** Created by AA-043. */
function isolatedSqliteStore(createId?: () => string) {
  const db = new DatabaseSync(':memory:')
  // Callback created by AA-043.
  onTestFinished(() => db.close())
  return createSqliteSessionStore(db, createId)
}

// Callback created by AA-043.
describe.each([
  { name: 'memory', create: createSessionStore },
  { name: 'SQLite', create: isolatedSqliteStore },
])('$name session store', ({ create }) => {
  // Created by AA-008. Modified by AA-028, AA-043.
  test('a new practice session starts with 125,000 minor units, no round and no replies', () => {
    const sessions = create()

    expect(sessions.open('token-a')).toEqual({
      sessionId: expect.any(String),
      balance: 125_000,
      round: null,
      replies: new Map(),
    })
  })

  // Created by AA-008. Modified by AA-043.
  test('reopening the same token keeps its session ID and updated balance', () => {
    const sessions = create()
    const first = sessions.open('token-a')
    const originalId = first.sessionId
    first.balance = 124_900

    const reopened = sessions.open('token-a')
    expect(reopened.balance).toBe(124_900)
    expect(reopened.sessionId).toBe(originalId)
  })

  // Created by AA-008. Modified by AA-043.
  test('different tokens have separate sessions and balances', () => {
    const sessions = create()
    const first = sessions.open('token-a')
    first.balance = 124_900

    const second = sessions.open('token-b')
    expect(second.balance).toBe(125_000)
    expect(second.sessionId).not.toBe(first.sessionId)

    second.balance = 50_000
    expect(sessions.open('token-a').balance).toBe(124_900)
  })

  // Created by AA-008. Modified by AA-043.
  test('only a new token needs a new session ID', () => {
    let nextId = 1
    // Callback created by AA-008.
    const sessions = create(() => `s-${nextId++}`)

    expect(sessions.open('token-a').sessionId).toBe('s-1')
    expect(sessions.open('token-a').sessionId).toBe('s-1')
    expect(sessions.open('token-b').sessionId).toBe('s-2')
  })

  // Created by AA-043.
  test('both lookups share one live session and an unknown ID opens nothing', () => {
    const sessions = create()
    const player = sessions.open('token-a')
    expect(sessions.findById(player.sessionId)).toBe(player)
    expect(sessions.open('token-a')).toBe(player)
    expect(sessions.findById('missing')).toBeUndefined()
  })
})

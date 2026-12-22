import { ack } from '../../src/server/http/ack'
import { freeSpin } from '../../src/server/http/free-spin'
import { history } from '../../src/server/http/history'
import { spin } from '../../src/server/http/spin'
import { createSessionStore, type SessionStore } from '../../src/server/session/open'
import { completeDive } from './deep-dive'
import { freeDraw } from './free-spin'
import { scriptedDraw } from './paid-spin'

/** Created by AA-099. */
export async function recordDive(store: SessionStore, sessionId: string) {
  const paid = await spin({ sessionId, requestId: 'paid', lineBet: 5 }, store, scriptedDraw(completeDive[0]))
  if (!paid || !('spin' in paid)) throw new Error('Expected trigger')
  const roundId = paid.round.id
  for (const [i, scenario] of completeDive.slice(1, -1).entries()) {
    const turn = await freeSpin({ sessionId, requestId: `step-${i}`, roundId }, store, freeDraw(scenario))
    if (!turn || !('spin' in turn)) throw new Error('Expected free spin')
  }
  const seen = await ack({ sessionId, requestId: 'seen', roundId }, store)
  if (!seen || 'error' in seen) throw new Error('Expected completed round')
  return { sessionId, roundId }
}

/** Created by AA-100. */
export async function recordedHistory() {
  const store = createSessionStore()
  const session = store.open('diver')
  const selection = await recordDive(store, session.sessionId)
  // Callback created by AA-100.
  return { session, selection, read: (body: unknown) => history(body, store) }
}

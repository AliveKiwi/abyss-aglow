import { ack } from '../../src/server/http/ack'
import { freeSpin } from '../../src/server/http/free-spin'
import { spin } from '../../src/server/http/spin'
import { serverError } from '../../src/server/http/spin-request'
import { createSessionStore } from '../../src/server/session/open'
import { freeDraw } from './free-spin'
import { initReply } from './init'
import { scriptedDraw } from './paid-spin'
import { trackBalance } from './track-balance'

/** Created by AA-101. */
export function temporaryFailure() {
  return Response.json(serverError)
}

/** Created by AA-101. */
export function dropFirstReply(initial = initReply) {
  // Callback created by AA-101.
  const sessions = createSessionStore(() => initial.sessionId)
  const session = sessions.open('practice')
  session.round = structuredClone(initial.round)
  session.balance = initial.balance
  const writes = trackBalance(session)
  const draw = scriptedDraw('base_no_win')
  const drawFree = freeDraw('free_no_win_no_wild')
  const bodies: string[] = []
  const dropped = new Set<string>()

  /** Created by AA-101. */
  const request: typeof fetch = async (url, init) => {
    const body = String(init?.body)
    bodies.push(body)
    const payload = JSON.parse(body)
    let reply
    switch (url) {
      case '/api/spin': reply = await spin(payload, sessions, draw); break
      case '/api/freespin': reply = await freeSpin(payload, sessions, drawFree); break
      case '/api/ack': reply = await ack(payload, sessions); break
      default: throw new Error('Unexpected request')
    }
    // Lose the first answer for each action only after its handler has saved it.
    if (!dropped.has(payload.requestId)) {
      dropped.add(payload.requestId)
      throw new TypeError('Failed to fetch')
    }
    return Response.json(reply)
  }

  return { request, bodies, session, writes, draw }
}

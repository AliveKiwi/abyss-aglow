import type { RoundReply } from '../../protocol/spin'
import type { RequestStorage, Session, SessionSnapshot } from '../session/open'
import { acknowledge } from './acknowledge'
import { playFreeSpin } from './free'
import { playPaidSpin } from './paid'
import type { IntegerDraw } from './stops'

const lastRequest = new WeakMap<Session, Promise<RoundReply>>()

/** Created by AA-028. Modified by AA-040, AA-042, AA-043, AA-044. */
export function requestPaidSpin(
  session: Session,
  requestId: string,
  lineBet: number,
  draw?: IntegerDraw,
  storage?: RequestStorage,
): Promise<RoundReply> {
  // Callback created by AA-040. Modified by AA-043, AA-044.
  return requestOnce(session, requestId, draft => playPaidSpin(draft, lineBet, draw), storage)
}

/** Created by AA-040. Modified by AA-042, AA-043, AA-044. */
export function requestFreeSpin(
  session: Session,
  requestId: string,
  roundId: string,
  draw?: IntegerDraw,
  storage?: RequestStorage,
): Promise<RoundReply> {
  // Callback created by AA-040. Modified by AA-043, AA-044.
  return requestOnce(session, requestId, draft => playFreeSpin(draft, roundId, draw), storage)
}

/** Created by AA-042. Modified by AA-043, AA-044. */
export function requestAck(
  session: Session,
  requestId: string,
  roundId: string,
  storage?: RequestStorage,
): Promise<RoundReply> {
  // Callback created by AA-042. Modified by AA-043, AA-044.
  return requestOnce(session, requestId, draft => acknowledge(draft, roundId), storage)
}

/** Created by AA-040. Modified by AA-042, AA-043, AA-044. */
async function requestOnce(
  session: Session,
  requestId: string,
  perform: (draft: SessionSnapshot) => ReturnType<typeof playPaidSpin | typeof playFreeSpin | typeof acknowledge>,
  storage?: RequestStorage,
): Promise<RoundReply> {
  /** Created by AA-028. Modified by AA-040, AA-042, AA-043, AA-044. */
  function run(): RoundReply {
    // Check inside the queue, before drawing stops or opening a write transaction.
    const { sessionId, balance, round } = session
    const saved = storage
      ? storage.findReply(sessionId, requestId)
      : session.replies.get(requestId)
    if (saved) return saved

    const draft = { sessionId, balance, round }
    const result = perform(draft)
    const reply = 'error' in result ? result : { requestId, ...result }
    if (storage) storage.save(draft, requestId, reply)
    else session.replies.set(requestId, reply)

    // Each action replaces the round. Publish changes only after the save succeeds.
    if (!('error' in result)) {
      if (session.balance !== draft.balance) session.balance = draft.balance
      session.round = draft.round
    }
    return reply
  }

  // A failed draw or save rejects its own request but still releases the next one.
  const previous = lastRequest.get(session) ?? Promise.resolve()
  const next = previous.then(run, run)
  lastRequest.set(session, next)
  return structuredClone(await next)
}

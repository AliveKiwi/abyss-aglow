import type { RoundReply } from '../../protocol/spin'
import type { SaveSession, Session, SessionSnapshot } from '../session/open'
import { acknowledge } from './acknowledge'
import { playFreeSpin } from './free'
import { playPaidSpin } from './paid'
import type { IntegerDraw } from './stops'

const lastRequest = new WeakMap<Session, Promise<RoundReply>>()

/** Created by AA-028. Modified by AA-040, AA-042, AA-043. */
export function requestPaidSpin(
  session: Session,
  requestId: string,
  lineBet: number,
  draw?: IntegerDraw,
  save?: SaveSession,
): Promise<RoundReply> {
  // Callback created by AA-040. Modified by AA-043.
  return requestOnce(session, requestId, draft => playPaidSpin(draft, lineBet, draw), save)
}

/** Created by AA-040. Modified by AA-042, AA-043. */
export function requestFreeSpin(
  session: Session,
  requestId: string,
  roundId: string,
  draw?: IntegerDraw,
  save?: SaveSession,
): Promise<RoundReply> {
  // Callback created by AA-040. Modified by AA-043.
  return requestOnce(session, requestId, draft => playFreeSpin(draft, roundId, draw), save)
}

/** Created by AA-042. Modified by AA-043. */
export function requestAck(
  session: Session,
  requestId: string,
  roundId: string,
  save?: SaveSession,
): Promise<RoundReply> {
  // Callback created by AA-042. Modified by AA-043.
  return requestOnce(session, requestId, draft => acknowledge(draft, roundId), save)
}

/** Created by AA-040. Modified by AA-042, AA-043. */
async function requestOnce(
  session: Session,
  requestId: string,
  perform: (draft: SessionSnapshot) => ReturnType<typeof playPaidSpin | typeof playFreeSpin | typeof acknowledge>,
  save?: SaveSession,
): Promise<RoundReply> {
  /** Created by AA-028. Modified by AA-040, AA-042, AA-043. */
  function run(): RoundReply {
    // Check inside the queue, after any earlier copy has saved its result.
    const saved = session.replies.get(requestId)
    if (saved) return saved

    // Each action replaces the round. Publish it only after the snapshot succeeds.
    const { sessionId, balance, round } = session
    const draft = { sessionId, balance, round }
    const result = perform(draft)
    if (!('error' in result)) {
      save?.(draft)
      if (session.balance !== draft.balance) session.balance = draft.balance
      session.round = draft.round
    }
    const reply = 'error' in result ? result : { requestId, ...result }
    session.replies.set(requestId, reply)
    return reply
  }

  // A failed draw rejects its own request but still releases the next one.
  const previous = lastRequest.get(session) ?? Promise.resolve()
  const next = previous.then(run, run)
  lastRequest.set(session, next)
  return structuredClone(await next)
}

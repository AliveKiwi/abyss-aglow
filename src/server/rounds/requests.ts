import type { RoundReply } from '../../protocol/spin'
import type { Session } from '../session/open'
import { acknowledge } from './acknowledge'
import { playFreeSpin } from './free'
import { playPaidSpin } from './paid'
import type { IntegerDraw } from './stops'

const lastRequest = new WeakMap<Session, Promise<RoundReply>>()

/** Created by AA-028. Modified by AA-040, AA-042. */
export function requestPaidSpin(
  session: Session,
  requestId: string,
  lineBet: number,
  draw?: IntegerDraw,
): Promise<RoundReply> {
  // Callback created by AA-040.
  return requestOnce(session, requestId, () => playPaidSpin(session, lineBet, draw))
}

/** Created by AA-040. Modified by AA-042. */
export function requestFreeSpin(
  session: Session,
  requestId: string,
  roundId: string,
  draw?: IntegerDraw,
): Promise<RoundReply> {
  // Callback created by AA-040.
  return requestOnce(session, requestId, () => playFreeSpin(session, roundId, draw))
}

/** Created by AA-042. */
export function requestAck(session: Session, requestId: string, roundId: string): Promise<RoundReply> {
  // Callback created by AA-042.
  return requestOnce(session, requestId, () => acknowledge(session, roundId))
}

/** Created by AA-040. Modified by AA-042. */
async function requestOnce(
  session: Session,
  requestId: string,
  perform: () => ReturnType<typeof playPaidSpin | typeof playFreeSpin | typeof acknowledge>,
): Promise<RoundReply> {
  /** Created by AA-028. Modified by AA-040, AA-042. */
  function run(): RoundReply {
    // Check inside the queue, after any earlier copy has saved its result.
    const saved = session.replies.get(requestId)
    if (saved) return saved

    const result = perform()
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

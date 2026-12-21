import type { SpinReply } from '../../protocol/spin'
import type { Session } from '../session/open'
import { playFreeSpin } from './free'
import { playPaidSpin } from './paid'
import type { IntegerDraw } from './stops'

const lastRequest = new WeakMap<Session, Promise<SpinReply>>()

/** Created by AA-028. Modified by AA-040. */
export function requestPaidSpin(
  session: Session,
  requestId: string,
  lineBet: number,
  draw?: IntegerDraw,
): Promise<SpinReply> {
  // Callback created by AA-040.
  return requestSpin(session, requestId, () => playPaidSpin(session, lineBet, draw))
}

/** Created by AA-040. */
export function requestFreeSpin(
  session: Session,
  requestId: string,
  roundId: string,
  draw?: IntegerDraw,
): Promise<SpinReply> {
  // Callback created by AA-040.
  return requestSpin(session, requestId, () => playFreeSpin(session, roundId, draw))
}

/** Created by AA-040. */
async function requestSpin(
  session: Session,
  requestId: string,
  play: () => ReturnType<typeof playPaidSpin | typeof playFreeSpin>,
): Promise<SpinReply> {
  /** Created by AA-028. Modified by AA-040. */
  function run(): SpinReply {
    // Check inside the queue, after any earlier copy has saved its result.
    const saved = session.replies.get(requestId)
    if (saved) return saved

    const result = play()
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

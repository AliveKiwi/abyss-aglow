import type { SpinReply } from '../../protocol/spin'
import type { Session } from '../session/open'
import { playPaidSpin } from './paid'
import type { IntegerDraw } from './stops'

const lastRequest = new WeakMap<Session, Promise<SpinReply>>()

/** Created by AA-028. */
export async function requestPaidSpin(
  session: Session,
  requestId: string,
  lineBet: number,
  draw?: IntegerDraw,
): Promise<SpinReply> {
  /** Created by AA-028. */
  function run(): SpinReply {
    // Check inside the queue, after any earlier copy has saved its result.
    const saved = session.replies.get(requestId)
    if (saved) return saved

    const result = playPaidSpin(session, lineBet, draw)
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

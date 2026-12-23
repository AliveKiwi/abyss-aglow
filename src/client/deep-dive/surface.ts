import type { AckRequest } from '../../protocol/spin'
import { postRound } from '../session/retry'

/** Created by AA-088. Modified by AA-101, AA-103. */
export async function acknowledgeRound(request: typeof fetch, sessionId: string, roundId: string) {
  const body: AckRequest = { sessionId, requestId: crypto.randomUUID(), roundId }
  const reply = await postRound(request, '/api/ack', body)
  if ('error' in reply) return reply
  if ('spin' in reply || reply.requestId !== body.requestId
    || !Number.isSafeInteger(reply.balance) || reply.balance < 0) {
    throw new Error('Invalid acknowledgement')
  }
  return reply
}

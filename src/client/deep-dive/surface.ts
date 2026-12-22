import type { AckReply, AckRequest } from '../../protocol/spin'

/** Created by AA-088. */
export async function acknowledgeRound(request: typeof fetch, sessionId: string, roundId: string) {
  const body: AckRequest = { sessionId, requestId: crypto.randomUUID(), roundId }
  const response = await request('/api/ack', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) throw new Error('Acknowledgement failed')
  const reply: AckReply = await response.json()
  if ('error' in reply || reply.requestId !== body.requestId
    || !Number.isSafeInteger(reply.balance) || reply.balance < 0) {
    throw new Error('Invalid acknowledgement')
  }
  return reply.balance
}

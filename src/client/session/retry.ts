import type { RoundReply, RoundRequest, SpinRequest } from '../../protocol/spin'

const backoffMs = [250, 500, 1_000]
const timeoutMs = 10_000

/** Created by AA-101. */
function wait(ms: number) {
  // Callback created by AA-101.
  return new Promise<void>(resolve => setTimeout(resolve, ms))
}

/** Created by AA-101. */
async function send(request: typeof fetch, path: string, body: string): Promise<RoundReply | undefined> {
  const controller = new AbortController()
  // Callback created by AA-101.
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await request(path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal: controller.signal,
    })
    if (!response.ok) throw new Error('Round request failed')
    // Keep the deadline active until the whole body has arrived.
    return await response.json()
  } catch (error) {
    // Fetch reports a broken connection as a TypeError. Check the reply outside this catch.
    if (controller.signal.aborted || error instanceof TypeError
      || error instanceof DOMException && error.name === 'TimeoutError') return undefined
    throw error
  } finally {
    clearTimeout(timer)
  }
}

/** Created by AA-101. */
export async function postRound(
  request: typeof fetch,
  path: '/api/spin' | '/api/freespin' | '/api/ack',
  payload: SpinRequest | RoundRequest,
  delay = wait,
): Promise<RoundReply> {
  const body = JSON.stringify(payload)
  for (let attempt = 0; ; attempt++) {
    const reply = await send(request, path, body)
    if (reply !== undefined) {
      if (!reply || typeof reply !== 'object') throw new Error('Invalid round reply')
      if (!('error' in reply)) return reply
      if (!reply.error) throw new Error('Invalid round error')
      if (reply.error.code !== 'SERVER_ERROR' || reply.error.retryable !== true) return reply
    }
    if (attempt === backoffMs.length) throw new Error('Round unconfirmed')
    await delay(backoffMs[attempt])
  }
}

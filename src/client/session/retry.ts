import type { RoundReply, RoundRequest, SpinRequest } from '../../protocol/spin'

const backoffMs = [250, 500, 1_000]
const timeoutMs = 10_000

/** Created by AA-101. */
function wait(ms: number) {
  // Callback created by AA-101.
  return new Promise<void>(resolve => setTimeout(resolve, ms))
}

type Attempt = { reply: RoundReply } | { retryMs: number }

/** Created by AA-101. Modified by AA-132. */
async function send(request: typeof fetch, path: string, body: string): Promise<Attempt | undefined> {
  const controller = new AbortController()
  // Callback created by AA-101.
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await request(path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal: controller.signal,
    })
    if (response.status === 429) {
      const seconds = response.headers.get('Retry-After') ?? ''
      const retryMs = Number(seconds) * 1_000
      // Bound one wait by the same deadline as one round request.
      if (/^[1-9]\d*$/.test(seconds) && retryMs <= timeoutMs) return { retryMs }
    }
    if (!response.ok) throw new Error('Round request failed')
    // Keep the deadline active until the whole body has arrived.
    return { reply: await response.json() }
  } catch (error) {
    // Fetch reports a broken connection as a TypeError. Check the reply outside this catch.
    if (controller.signal.aborted || error instanceof TypeError
      || error instanceof DOMException && error.name === 'TimeoutError') return undefined
    throw error
  } finally {
    clearTimeout(timer)
  }
}

/** Created by AA-101. Modified by AA-132. */
export async function postRound(
  request: typeof fetch,
  path: '/api/spin' | '/api/freespin' | '/api/ack',
  payload: SpinRequest | RoundRequest,
  delay = wait,
): Promise<RoundReply> {
  const body = JSON.stringify(payload)
  for (let attempt = 0; ; attempt++) {
    const result = await send(request, path, body)
    if (result && 'reply' in result) {
      const { reply } = result
      if (!reply || typeof reply !== 'object') throw new Error('Invalid round reply')
      if (!('error' in reply)) return reply
      if (!reply.error) throw new Error('Invalid round error')
      if (reply.error.code !== 'SERVER_ERROR' || reply.error.retryable !== true) return reply
    }
    if (attempt === backoffMs.length) throw new Error('Round unconfirmed')
    await delay(result && 'retryMs' in result ? result.retryMs : backoffMs[attempt])
  }
}

import { isIP } from 'node:net'

const bodyBytes = 4_096
const maxAddresses = 4_096

export const hostedTimeouts = {
  headersTimeout: 5_000,
  requestTimeout: 10_000,
  connectionsCheckingInterval: 1_000,
}

type Source = { socket: { remoteAddress?: string } } | { cf?: unknown, headers: Headers }

/** Only the original Cloudflare ingress request carries trusted visitor metadata. Created by AA-132. */
export function clientAddress(request: Source) {
  if ('socket' in request) return request.socket.remoteAddress ?? 'unknown'
  if (!request.cf || request.headers.has('CF-Worker')) return 'unknown'
  const address = request.headers.get('CF-Connecting-IP')
  return address && isIP(address) ? address : 'unknown'
}

/** Stop as soon as the declared or actual size is too large. Created by AA-132. */
export async function readHostedBody(chunks: AsyncIterable<Uint8Array>, length?: string | null) {
  if (Number(length) > bodyBytes) return { status: 413 } as const
  const bytes = new Uint8Array(bodyBytes)
  let used = 0
  try {
    for await (const chunk of chunks) {
      if (used + chunk.byteLength > bodyBytes) return { status: 413 } as const
      bytes.set(chunk, used)
      used += chunk.byteLength
    }
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, used))
    return { body: JSON.parse(text) as unknown }
  } catch {
    return { status: 400 } as const
  }
}

/** Return zero to proceed or the number of whole seconds to wait. Created by AA-132. */
function counter(allowance: number, windowMs: number) {
  const addresses = new Map<string, { used: number, until: number }>()
  let now = 0
  /** Created by AA-132. */
  return function count(address: string) {
    now = Math.max(now, Date.now())
    // Windows stay in opening order. Denials never extend a window.
    for (const [key, entry] of addresses) {
      if (entry.until > now) break
      addresses.delete(key)
    }
    let entry = addresses.get(address)
    if (!entry) {
      // Refuse new keys until the oldest slot expires. Never erase an active limit.
      if (addresses.size >= maxAddresses) {
        const oldest = addresses.values().next().value!
        return Math.ceil((oldest.until - now) / 1_000)
      }
      entry = { used: 0, until: now + windowMs }
      addresses.set(address, entry)
    }
    if (entry.used >= allowance) return Math.ceil((entry.until - now) / 1_000)
    entry.used++
    return 0
  }
}

/** Each hosted listener owns its counters. Created by AA-132. */
export function createTrafficLimits() {
  return { request: counter(30, 10_000), guest: counter(5, 60_000) }
}

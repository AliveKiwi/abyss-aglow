import { expect } from 'vitest'
import { practiceSession } from '../../src/client/session/load'

// The browser's /api prefix has already been removed at this listener.
/** Created by AA-130. Modified by AA-131. */
export async function send(origin: string, path: string, body: unknown, cookie = '', source: string | null = origin) {
  const headers = new Headers({ 'Content-Type': 'application/json' })
  if (cookie) headers.set('Cookie', cookie)
  if (source !== null) headers.set('Origin', source)
  return fetch(origin + path, { method: 'POST', headers, body: JSON.stringify(body) })
}

/** Created by AA-130. Modified by AA-131. */
export async function openGuest(origin: string, cookie = '', body: unknown = practiceSession) {
  const response = await send(origin, '/init', body, cookie)
  expect(response.status).toBe(200)
  const header = response.headers.get('set-cookie')
  return { session: await response.json(), cookie: header?.split(';')[0] ?? cookie, header }
}

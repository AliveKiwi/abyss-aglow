import gameData from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import type { InitReply, InitRequest } from '../../protocol/init'
import strings from '../data/strings.en.json' with { type: 'json' }
import { sessionAction } from './errors'

export type LoadResult =
  | { status: 'ready', session: InitReply }
  | { status: 'error', message: string }

export const practiceSession: InitRequest = {
  sessionToken: 'practice-a',
  gameId: gameData.game.id,
  clientVersion: '1.0.0',
}

/** Created by AA-010. Modified by AA-103. */
export async function loadSession(
  input: InitRequest,
  request: typeof fetch = fetch,
  failureMessage = strings.errors.generic,
): Promise<LoadResult> {
  const error: LoadResult = { status: 'error', message: failureMessage }
  let session: InitReply | null

  try {
    const response = await request('/api/init', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
    if (!response.ok) return error
    const body = await response.json()
    if (sessionAction(body?.error?.code) === 'expired') {
      return { status: 'error', message: strings.errors.sessionExpired }
    }
    session = body
  } catch {
    return error
  }

  if (session?.math?.version !== gameData.game.mathVersion) return error
  return { status: 'ready', session }
}

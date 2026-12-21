import gameData from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import type { InitReply, InitRequest } from '../../protocol/init'
import strings from '../data/strings.en.json' with { type: 'json' }

export type LoadResult =
  | { status: 'ready', session: InitReply }
  | { status: 'error', message: string }

/** Created by AA-010. */
export async function loadSession(
  input: InitRequest,
  request: typeof fetch = fetch,
): Promise<LoadResult> {
  const error: LoadResult = { status: 'error', message: strings.errors.generic }
  let session: InitReply | null

  try {
    const response = await request('/api/init', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
    if (!response.ok) return error
    session = await response.json()
  } catch {
    return error
  }

  if (session?.math?.version !== gameData.game.mathVersion) return error
  return { status: 'ready', session }
}

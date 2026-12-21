import type { SavedRound } from '../../protocol/round'

const noResult = {
  error: { code: 'NO_ROUND_IN_PROGRESS', message: 'No matching completed round.', retryable: false },
} as const

/** Created by AA-042. */
export function acknowledge(
  session: { round: SavedRound | null, readonly balance: number },
  roundId: string,
) {
  const round = session.round
  if (!round?.complete || round.id !== roundId) return noResult

  // Only pending rounds belong in /init. Keep the original spin replies intact for retries.
  session.round = null
  return { balance: session.balance }
}

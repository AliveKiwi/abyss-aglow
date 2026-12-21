import gameData from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import { isReelStop, type ReelStrip } from '../../rules/window'
import type { IntegerDraw } from '../rounds/stops'
import { createSessionStore, type SessionStore } from '../session/open'
import { freeSpin } from './free-spin'
import { createHttpServer } from './server'
import { spin } from './spin'

/** Created by AA-029. Modified by AA-040. */
function forcedDraw(force: unknown, strips: readonly ReelStrip[]): IntegerDraw | null {
  if (typeof force !== 'object' || force === null || !('stops' in force)) return null
  if (Object.keys(force).length !== 1) return null
  const stops = force.stops
  if (!Array.isArray(stops) || stops.length !== strips.length) return null
  // Callback created by AA-029.
  if (!strips.every((strip, reel) => isReelStop(strip, stops[reel]))) return null

  let reel = 0
  // Callback created by AA-029.
  return () => stops[reel++]
}

/** Created by AA-040. */
function withForcedStops(handle: typeof spin, strips: readonly ReelStrip[]) {
  /** Created by AA-029. Modified by AA-040. */
  return async function spinForTest(body: unknown, sessions: SessionStore, draw?: IntegerDraw) {
    if (typeof body !== 'object' || body === null || !('force' in body)) {
      return handle(body, sessions, draw)
    }

    const { force, ...request } = body
    const scripted = forcedDraw(force, strips)
    if (!scripted) return null
    return handle(request, sessions, scripted)
  }
}

/** Created by AA-029. Modified by AA-040. */
export function createTestGameServer(sessions = createSessionStore(), draw?: IntegerDraw) {
  return createHttpServer(sessions, {
    '/spin': withForcedStops(spin, gameData.reelSets.base),
    '/freespin': withForcedStops(freeSpin, gameData.reelSets.freeSpins),
  }, draw)
}

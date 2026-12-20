import gameData from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import { isReelStop } from '../../rules/window'
import type { IntegerDraw } from '../rounds/stops'
import { createSessionStore, type SessionStore } from '../session/open'
import { createHttpServer } from './server'
import { spin } from './spin'

function forcedDraw(force: unknown): IntegerDraw | null {
  if (typeof force !== 'object' || force === null || !('stops' in force)) return null
  if (Object.keys(force).length !== 1) return null
  const strips = gameData.reelSets.base
  const stops = force.stops
  if (!Array.isArray(stops) || stops.length !== strips.length) return null
  if (!strips.every((strip, reel) => isReelStop(strip, stops[reel]))) return null

  let reel = 0
  return () => stops[reel++]
}

async function spinForTest(body: unknown, sessions: SessionStore, draw?: IntegerDraw) {
  if (typeof body !== 'object' || body === null || !('force' in body)) {
    return spin(body, sessions, draw)
  }

  const { force, ...bet } = body
  const scripted = forcedDraw(force)
  if (!scripted) return null
  return spin(bet, sessions, scripted)
}

export function createTestGameServer(sessions = createSessionStore(), draw?: IntegerDraw) {
  return createHttpServer(sessions, spinForTest, draw)
}

import { preview } from 'vite'
import { createTestGameServer } from '../../src/server/http/forced-stops'
import { listenForTest } from '../../src/server/http/test-listener'
import { createSessionStore } from '../../src/server/session/open'
import { baseStops } from '../fixtures/base-stops'

/** Created by AA-056. */
export async function withFreshGame(scenarios: string[], play: (url: string) => Promise<void>) {
  const stops = scenarios.flatMap(baseStops)
  let next = 0
  const sessions = createSessionStore()
  const freshSessions = {
    ...sessions,
    // Only the browser test starts a new practice session on each /init.
    /** Created by AA-056. */
    open() {
      next = 0
      return sessions.open(crypto.randomUUID())
    },
  }

  /** Created by AA-056. */
  function draw() {
    if (next >= stops.length) throw new Error('No more scripted reel stops')
    return stops[next++]
  }

  await using api = createTestGameServer(freshSessions, draw)
  const target = await listenForTest(api)
  // Keep the normal /api rewrite and point it at this test's in-memory server.
  const site = await preview({
    mode: 'test',
    server: { proxy: { '^/api/': { target } } },
    preview: { host: '127.0.0.1', port: 0 },
  })
  try {
    const url = site.resolvedUrls?.local[0]
    if (!url) throw new Error('No local preview URL')
    await play(url)
  } finally {
    await site.close()
  }
}

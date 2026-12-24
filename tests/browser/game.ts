import { expect, type Page } from '@playwright/test'
import type { Server } from 'node:http'
import { preview } from 'vite'
import { createTestGameServer } from '../../src/server/http/forced-stops'
import { listenForTest } from '../../src/server/http/test-listener'
import { createSessionStore, type SessionStore } from '../../src/server/session/open'
import { baseStops } from '../fixtures/base-stops'
import { freeStops } from '../fixtures/free-spin'

/** Apply the limits before navigating in a fresh Chromium context. Created by AA-115. */
export async function coldFast4G(page: Page) {
  const profile = { name: 'Fast 4G', downloadMbps: 9, uploadMbps: 1.5, latencyMs: 60 }
  const network = await page.context().newCDPSession(page)
  await network.send('Network.enable')
  await network.send('Network.setCacheDisabled', { cacheDisabled: true })
  // Chromium uses bytes per second. An empty pattern covers every URL, including the artwork.
  await network.send('Network.emulateNetworkConditionsByRule', {
    matchedNetworkConditions: [{
      urlPattern: '', connectionType: 'cellular4g', latency: profile.latencyMs,
      downloadThroughput: profile.downloadMbps * 1_000_000 / 8,
      uploadThroughput: profile.uploadMbps * 1_000_000 / 8,
    }],
  })
  return profile
}

/** Created by AA-068. Modified by AA-075, AA-108. */
export async function rotate(page: Page, width: number, height: number, frame: 'first' | 'settled' = 'settled') {
  // Chromium delivers resize on its own schedule. Pixi then uses the next animation frame.
  // Callback created by AA-068.
  const resized = page.evaluate(() => {
    // Callback created by AA-068.
    return new Promise<Event>(resolve => window.addEventListener('resize', resolve, { once: true }))
  })
  await page.setViewportSize({ width, height })
  await resized
  if (frame === 'first') await page.clock.fastForward(16)
  else await page.clock.runFor(160)
  await expect(page.locator('canvas')).toHaveAttribute('width', String(width))
}

/** Created by AA-056. Modified by AA-081, AA-100, AA-109, AA-118. */
export async function withFreshGame<T>(
  scenarios: string[], play: (url: string) => Promise<T>, recorded?: SessionStore,
) {
  // Callback created by AA-081.
  const stops = scenarios.flatMap(id => id.startsWith('free_') ? freeStops(id) : baseStops(id))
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

  await using api = createTestGameServer(recorded ?? freshSessions, draw)
  return await withPreview(api, play)
}

/** Share the preview with the unforced soak server. Created by AA-118. */
export async function withPreview<T>(api: Server, play: (url: string) => Promise<T>) {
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
    return await play(url)
  } finally {
    await site.close()
  }
}

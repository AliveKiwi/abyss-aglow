import { Cache, Texture } from 'pixi.js'
import { expect, onTestFinished, test, vi } from 'vitest'
import { hasPublicFile } from '../../../tests/fixtures/public-file'
import { setupWindow } from '../../../tests/fixtures/reel-window'
import { playFeatureTurn, withOneFreeSpinLeft } from '../../../tests/fixtures/saved-feature'
import type { AckRequest } from '../../protocol/spin'
import clips from '../data/audio.json' with { type: 'json' }
import { createMotionClock } from '../motion/clock'
import { connectSpin } from '../round/request'

/** Created by AA-088. Modified by AA-102, AA-103, AA-105. */
async function setup(resume = false) {
  const session = withOneFreeSpinLeft()
  const roundId = session.round!.id
  const server = resume ? session : structuredClone(session)
  const final = playFeatureTurn(server, roundId, 'free_no_win_no_wild')
  const clock = createMotionClock()
  const reels = await setupWindow('freeSpins')
  for (const asset of ['freeLandscape', 'landscapeBackground']) {
    Cache.set(asset, Texture.EMPTY)
    // Callback created by AA-088.
    onTestFinished(() => { Cache.remove(asset) })
  }
  const button = Object.assign(new EventTarget(), { disabled: true, ariaLabel: '', dataset: {} })
  const panel = Object.assign(new EventTarget(), { disabled: true, hidden: true })
  const hud = { show: vi.fn(), hide: vi.fn(), betweenSpins: vi.fn() }
  const music = vi.fn()
  const draw = vi.fn()
  const stopTotal = vi.fn()
  const stopSurface = vi.fn()
  // Callback created by AA-088.
  const play = vi.fn((name: string) => name === 'fs_total_win' ? stopTotal : stopSurface)
  const musicLevel = vi.fn()
  const changes: string[] = []
  const amount = {
    /** Created by AA-088. */
    set textContent(value: string) { changes.push(value) },
  }
  const sent: AckRequest[] = []
  let answer!: (reply: Response) => void
  // Callback created by AA-088.
  const request = vi.fn<typeof fetch>(async (url, init) => {
    const body = JSON.parse(String(init?.body))
    if (url === '/api/freespin') return Response.json({ ...final, requestId: body.requestId })
    if (url !== '/api/ack' || init?.method !== 'POST') throw new Error('Unexpected request')
    sent.push(body)
    // Callback created by AA-088.
    return new Promise(resolve => { answer = resolve })
  })
  const presentation = connectSpin({
    button, keys: new EventTarget(), amount, win: { textContent: '' }, message: { textContent: '' },
    paint: reels.paint, highlight: reels.highlights.show,
    welcome: vi.fn().mockResolvedValue(undefined),
    transition: { clock, reels, hud, music, draw, prepare: vi.fn(), play },
    outro: {
      button: panel, play, musicLevel,
      /** Created by AA-088. */
      open() { panel.hidden = false },
    },
  }, session, { lineBet: 5, totalBet: 100, setLocked: vi.fn(), restore: vi.fn() }, request)
  if (!resume) {
    await Promise.resolve()
    clock.advance(450)
  }
  // Callback created by AA-088.
  await vi.waitFor(() => expect(panel.hidden).toBe(false))

  /** Created by AA-088. */
  function reply(requestId = sent[0].requestId) {
    answer(Response.json({ requestId, balance: server.balance }))
  }

  return { clock, panel, button, hud, music, musicLevel, draw, stopTotal, stopSurface, reels, changes,
    sent, reply, presentation, play, request, roundId, sessionId: session.sessionId }
}

// Created by AA-088.
test.each([1_500, 5_000])('one dismissal at %i ms waits for the service and surfaces before paid play', async at => {
  const { clock, panel, button, hud, music, musicLevel, draw, stopTotal, stopSurface, reels, changes,
    sent, reply, play, request, roundId, sessionId } = await setup()
  clock.advance(1_499)
  panel.dispatchEvent(new Event('click'))
  expect(panel.hidden).toBe(false)
  expect(sent).toHaveLength(0)
  clock.advance(1)
  expect(panel.disabled).toBe(false)
  if (at === 5_000) {
    clock.advance(3_499)
    expect(panel.hidden).toBe(false)
    expect(sent).toHaveLength(0)
    clock.advance(1)
  } else panel.dispatchEvent(new Event('click'))
  panel.dispatchEvent(new Event('click'))
  // Callback created by AA-088.
  await vi.waitFor(() => expect(sent).toEqual([{ sessionId, roundId, requestId: expect.any(String) }]))
  expect(panel.hidden).toBe(true)
  expect(stopTotal).toHaveBeenCalledOnce()
  expect(musicLevel).toHaveBeenLastCalledWith(1)
  clock.advance(6_000)
  button.dispatchEvent(new Event('click'))
  expect(button.disabled).toBe(true)
  expect(draw).not.toHaveBeenCalled()
  expect(changes).toEqual([])
  reply()
  // Callback created by AA-088.
  await vi.waitFor(() => expect(play).toHaveBeenLastCalledWith('fs_outro_surface'))
  clock.advance(799)
  expect(reels.set).toBe('freeSpins')
  clock.advance(1)
  expect(draw.mock.lastCall?.[0]).toBe(1)
  expect(music).toHaveBeenLastCalledWith('mus_base_loop')
  expect(hud.hide).toHaveBeenCalledOnce()
  expect(reels.set).toBe('base')
  // Callback created by AA-088.
  expect(reels.strips.map(strip => strip.sprites[1].texture.label)).toEqual(['TEN', 'TEN', 'A', 'WD', 'K'])
  clock.advance(999)
  expect(changes).toEqual([])
  expect(button.disabled).toBe(true)
  clock.advance(1)
  // Callback created by AA-088.
  await vi.waitFor(() => expect(button.disabled).toBe(false))
  expect(stopSurface).toHaveBeenCalledOnce()
  expect(draw.mock.lastCall?.[0]).toBe(0)
  const draws = draw.mock.calls.length
  clock.advance(10_000)
  panel.dispatchEvent(new Event('click'))
  expect(draw).toHaveBeenCalledTimes(draws)
  expect(request).toHaveBeenCalledTimes(2)
  expect(changes).toEqual(['$1,252.50'])
})

// Created by AA-088.
test('a resumed summary rejects a reply for a different request and keeps paid play locked', async () => {
  const { clock, sent, button, draw, presentation, reply } = await setup(true)
  clock.advance(5_000)
  // Callback created by AA-088.
  await vi.waitFor(() => expect(sent).toHaveLength(1))
  reply('stale')
  // Callback created by AA-088.
  await vi.waitFor(() => expect(presentation.phase).toBe('blocked'))
  expect(button.disabled).toBe(true)
  expect(draw).not.toHaveBeenCalled()
})

// Created by AA-088.
test('the surface sound ships locally for both audio formats', () => {
  expect(clips).toMatchObject({ fs_outro_surface: { bus: 'sfx', loop: false, volume: 0.9 } })
  for (const ext of ['ogg', 'm4a']) expect(hasPublicFile('/assets/audio/sfx/fs_outro_surface.' + ext)).toBe(true)
})

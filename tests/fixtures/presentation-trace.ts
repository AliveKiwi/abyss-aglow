import { Sprite, Texture } from 'pixi.js'
import { expect, vi } from 'vitest'
import type { Play } from '../../src/client/audio/mixer'
import type { HudView } from '../../src/client/deep-dive/hud'
import { createMotionClock } from '../../src/client/motion/clock'
import { createReelMotion } from '../../src/client/reels/start'
import { createPresentation, type Phase } from '../../src/client/round/present'
import { createMoneyFormatter } from '../../src/client/session/money'
import { createBigWin, type BigWinView } from '../../src/client/wins/big-win'
import { createWinCounter } from '../../src/client/wins/counter'
import { featureEntry } from './feature-entry'
import { initReply } from './init'
import { setupWindow } from './reel-window'
import { startFeature } from './saved-feature'

/** Created by AA-110. */
export function expectTrace(actual: readonly string[], expected: readonly string[]) {
  for (let i = 0; i < Math.max(actual.length, expected.length); i++) {
    expect(actual[i], `cue ${i + 1}`).toBe(expected[i])
  }
}

/** Created by AA-111. */
function watchBigWin(trace: string[]): BigWinView {
  let firstCoin = true
  let total = ''
  return {
    button: Object.assign(new EventTarget(), { hidden: true, ariaLabel: '' }),
    /** Created by AA-111. */
    setTitle(title) { trace.push(`title ${title}`) },
    /** Created by AA-111. */
    draw(text) { total = text },
    /** Created by AA-111. */
    close() { trace.push(`close ${total}`) },
    coins: {
      width: 1920, height: 1080, amount: { x: 960, y: 690, scale: 1 }, frames: [Texture.WHITE],
      /** Created by AA-111. */
      random() { return 0.5 },
      /** Created by AA-111. */
      create() {
        if (firstCoin) trace.push('sprite coin')
        firstCoin = false
        return new Sprite()
      },
    },
  }
}

/** Created by AA-110. Modified by AA-111. */
export async function watchSpin(reelSet: string) {
  if (reelSet !== 'base' && reelSet !== 'freeSpins') throw new Error(`Unknown reel set: ${reelSet}`)
  const free = reelSet === 'freeSpins'
  const session = free ? startFeature('base_trigger_3') : structuredClone(initReply)
  const clock = createMotionClock()
  const reels = await setupWindow(reelSet)
  reels.arrange('landscape')
  const trace: string[] = []
  const drawn = new Set<number>()
  const win = { textContent: '' }
  const amount = { textContent: createMoneyFormatter(session.currency)(session.balance) }
  const request = vi.fn()
  let message = ''
  let counter = ''
  const hud = {
    // Callback created by AA-110. Modified by AA-111.
    show: vi.fn<HudView['show']>(({ multiplier, count }) => {
      trace.push(`meter ${multiplier}`)
      if (count !== counter) trace.push(`counter ${count}`)
      counter = count
    }),
    hide: vi.fn(), betweenSpins: vi.fn(),
  }

  // Callback created by AA-110. Modified by AA-111.
  const play: Play = sound => {
    trace.push(`sound ${sound}`)
    if (sound === 'reel_anticipation' || sound === 'mus_bigwin_loop' || sound === 'coin_shower_loop') {
      // Callback created by AA-111.
      return () => { trace.push(`stop ${sound}`) }
    }
    return undefined
  }

  /** Created by AA-110. */
  function recordPhase(phase: Phase) {
    trace.push(`phase ${phase}`)
  }

  const motion = createReelMotion(clock, {
    ...reels,
    /** Created by AA-111. */
    glowAt(reel) {
      trace.push(`glow ${reel + 1}`)
      reels.glowAt(reel)
    },
  }, { play })
  const entry = featureEntry(clock, play, hud)
  // Callback created by AA-111.
  entry.view.intro.open.mockImplementation(async (count: string) => { trace.push(`intro ${count}`) })
  // Callback created by AA-111.
  entry.view.transition.reels.selectScene.mockImplementation((scene: string) => { trace.push(`scene ${scene}`) })
  // Callback created by AA-111.
  entry.view.transition.music.mockImplementation((track: string) => { trace.push(`music ${track}`) })
  const presenter = createPresentation({
    ...entry.view,
    win, amount, paint: reels.paint,
    message: {
      /** Created by AA-111. */
      get textContent() { return message },
      /** Created by AA-110. Modified by AA-111. */
      set textContent(value: string) {
        message = value
        if (value) trace.push(`message ${value}`)
      },
    },
    collect: {
      clock, play, cells: reels.cells, meter: { x: 192, y: 470 }, whenLanded: motion.whenLanded,
      /** Created by AA-110. */
      draw(frame, slot) {
        // Keep the first visible draw of each orb, independent of how many frames its flight takes.
        if (!frame || drawn.has(slot)) return
        drawn.add(slot)
        trace.push(`sprite lure ${slot + 1}`)
      },
      /** Created by AA-110. */
      bump() { trace.push('sprite bump') },
    },
    /** Created by AA-110. Modified by AA-111. */
    highlight(cells) {
      reels.highlights.show(cells)
      const lit = []
      for (const [index, sprite] of reels.sprites.entries()) {
        if (sprite.parentRenderLayer === reels.highlights.winners) lit.push(index)
      }
      if (lit.length) trace.push(`highlight ${lit.join(',')}`)
    },
    /** Created by AA-110. */
    showLines(lines, cells) {
      for (const { line } of lines) trace.push(`line ${line}`)
      return reels.lines.show(clock, lines, cells)
    },
    counter: createWinCounter(clock, play),
    cycle: { clock, reels, play },
    bigWin: createBigWin(clock, play, watchBigWin(trace)),
    trigger: { clock, play, highlights: reels.highlights },
  }, structuredClone(session), recordPhase, request)

  await entry.finish()
  // Start a new trace after any saved trigger and its introduction.
  trace.length = 0
  if (free) {
    clock.advance(450)
    expect(request).toHaveBeenCalledExactlyOnceWith({ roundId: session.round!.id, index: 1 })
    request.mockClear()
    expect(hud.show).toHaveBeenLastCalledWith({ multiplier: 'x1', count: '1/10' })
    expect(win.textContent).toBe('$2.00')
  } else {
    expect(presenter.begin(100)).toBe(true)
    expect(win.textContent).toBe('$0.00')
  }
  expect(amount.textContent).toBe('$1,249.00')
  return { session, clock, presenter, trace, win, amount, motion, request, cells: reels.cells }
}

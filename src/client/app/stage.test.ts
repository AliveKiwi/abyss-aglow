import { expect, test, vi } from 'vitest'
import { mountStage } from './stage'

/** Created by AA-047. */
function fakePage() {
  const canvases = new Set<Node | string>()
  const tickers = new Set<HTMLCanvasElement>()
  const host = {
    // Callback created by AA-047.
    append: vi.fn((canvas: Node | string) => {
      canvases.add(canvas)
    }),
  }

  /** Created by AA-047. */
  function renderer() {
    const canvas = {} as HTMLCanvasElement
    return {
      canvas,
      // Callback created by AA-047.
      start: vi.fn(() => {
        tickers.add(canvas)
      }),
      // Callback created by AA-047.
      destroy: vi.fn((removeView: boolean) => {
        tickers.delete(canvas)
        if (removeView) canvases.delete(canvas)
      }),
    }
  }

  return { host, canvases, tickers, renderer }
}

// Created by AA-047. Modified by AA-048.
test('mounts one canvas and releases its ticker and canvas exactly once', async () => {
  const { host, canvases, tickers, renderer } = fakePage()
  const app = renderer()
  // Callback created by AA-047.
  const dispose = await mountStage(host, async () => app)
  expect(host.append).toHaveBeenCalledExactlyOnceWith(app.canvas)
  expect(app.start).toHaveBeenCalledOnce()
  expect(canvases.has(app.canvas)).toBe(true)
  expect(tickers.has(app.canvas)).toBe(true)

  dispose()
  dispose()
  expect(app.destroy).toHaveBeenCalledExactlyOnceWith(true, { children: true })
  expect(canvases.size).toBe(0)
  expect(tickers.size).toBe(0)
})

// Created by AA-047.
test('restarting on the same page leaves only the new canvas and ticker', async () => {
  const { host, canvases, tickers, renderer } = fakePage()
  const first = renderer()
  const second = renderer()
  // Callback created by AA-047.
  const disposeFirst = await mountStage(host, async () => first)
  // Callback created by AA-047.
  const disposeSecond = await mountStage(host, async () => second)

  expect(canvases.size).toBe(1)
  expect(tickers.size).toBe(1)
  disposeFirst()
  expect(first.destroy).toHaveBeenCalledOnce()
  expect(canvases.has(second.canvas)).toBe(true)
  expect(tickers.has(second.canvas)).toBe(true)
  disposeSecond()
})

// Created by AA-047.
test('a slow first startup cannot replace a newer display', async () => {
  const { host, canvases, tickers, renderer } = fakePage()
  const first = renderer()
  const second = renderer()
  let finish!: (app: typeof first) => void
  // Callback created by AA-047.
  const slow = new Promise<typeof first>(resolve => { finish = resolve })
  // Callback created by AA-047.
  const pending = mountStage(host, () => slow)
  // Callback created by AA-047.
  const dispose = await mountStage(host, async () => second)
  finish(first)
  await pending

  expect(first.start).not.toHaveBeenCalled()
  expect(first.destroy).toHaveBeenCalledOnce()
  expect(host.append).toHaveBeenCalledOnce()
  expect(canvases.has(second.canvas)).toBe(true)
  expect(tickers.size).toBe(1)
  expect(tickers.has(second.canvas)).toBe(true)
  dispose()
})

// Created by AA-047.
test('a failed start releases the display before a retry', async () => {
  const { host, canvases, tickers, renderer } = fakePage()
  const app = renderer()
  // Callback created by AA-047.
  app.start.mockImplementationOnce(() => {
    tickers.add(app.canvas)
    throw new Error('failed to start')
  })

  // Callback created by AA-047.
  await expect(mountStage(host, async () => app)).rejects.toThrow('failed to start')
  expect(canvases.size).toBe(0)
  expect(tickers.size).toBe(0)
  // Callback created by AA-047.
  const dispose = await mountStage(host, async () => renderer())
  expect(app.destroy).toHaveBeenCalledOnce()
  expect(canvases.size).toBe(1)
  expect(tickers.size).toBe(1)
  dispose()
})

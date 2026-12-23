import { Container, Ticker } from 'pixi.js'
import { expect, test, vi } from 'vitest'
import { connectVisibility } from '../app/visibility'
import { createMotionClock } from './clock'

// Created by AA-057. Modified by AA-107.
test('Pixi supplies the full frame time and excludes time spent in a hidden tab', () => {
  const ticker = new Ticker()
  // This test supplies every frame by hand, including the first one back.
  vi.spyOn(ticker, 'start').mockImplementation(vi.fn())
  const stage = new Container()
  const page = Object.assign(new EventTarget(), { hidden: false })
  const clock = createMotionClock()
  const cue = vi.fn()
  ticker.update(0)
  connectVisibility(page).attach({ ticker, stage }, clock)
  const angler = clock.play('sym_wild', 'collect', cue)
  ticker.update(250)
  expect(angler.positionMs).toBe(250)

  page.hidden = true
  page.dispatchEvent(new Event('visibilitychange'))
  ticker.update(500)
  page.hidden = false
  page.dispatchEvent(new Event('visibilitychange'))
  ticker.update(5500)
  expect(angler.positionMs).toBe(250)
  expect(cue).not.toHaveBeenCalled()
  ticker.update(5600)
  expect(angler.positionMs).toBe(350)
  expect(cue).toHaveBeenCalledExactlyOnceWith('orb_release')

  ticker.destroy()
  stage.destroy()
})

// Created by AA-057. Modified by AA-107.
test('a stage opened in the background waits for visibility and releases its listener', () => {
  const ticker = new Ticker()
  vi.spyOn(ticker, 'start').mockImplementation(vi.fn())
  const stage = new Container()
  const page = Object.assign(new EventTarget(), { hidden: true })
  const listen = vi.spyOn(page, 'addEventListener')
  const remove = vi.spyOn(page, 'removeEventListener')
  const clock = createMotionClock()
  connectVisibility(page).attach({ ticker, stage }, clock)
  const idle = clock.play('sym_wild', 'idle')
  ticker.update(1000)
  expect(idle.positionMs).toBe(0)

  page.hidden = false
  page.dispatchEvent(new Event('visibilitychange'))
  ticker.update(2000)
  ticker.update(2016)
  expect(idle.positionMs).toBe(16)

  ticker.destroy()
  stage.destroy()
  expect(remove).toHaveBeenCalledExactlyOnceWith('visibilitychange', listen.mock.calls[0][1])
})

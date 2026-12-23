import type { Application } from 'pixi.js'
import type { connectMixer } from '../audio/mixer'
import type { createMotionClock } from '../motion/clock'
import { connectMotionClock } from '../motion/ticker'

type Page = EventTarget & Pick<Document, 'hidden'>

/** Created by AA-107. */
export function connectVisibility(page: Page, audio?: Pick<ReturnType<typeof connectMixer>, 'setPaused'>) {
  let waiting: Promise<void> | undefined
  let resume: (() => void) | undefined
  let pauseMotion: ReturnType<typeof connectMotionClock> | undefined
  let disposed = false

  /** Created by AA-057. Modified by AA-107. */
  function visibilityChanged() {
    if (page.hidden === !!waiting) return
    if (page.hidden) {
      // Callback created by AA-107.
      waiting = new Promise(resolve => { resume = resolve })
    } else {
      resume?.()
      resume = undefined
      waiting = undefined
    }
    pauseMotion?.(page.hidden)
    audio?.setPaused(page.hidden)
  }

  /** Created by AA-057. Modified by AA-107. */
  function dispose() {
    if (disposed) return
    disposed = true
    page.removeEventListener('visibilitychange', visibilityChanged)
    pauseMotion = undefined
    if (!waiting) audio?.setPaused(true)
    resume?.()
    resume = undefined
    waiting = undefined
  }

  page.addEventListener('visibilitychange', visibilityChanged)
  visibilityChanged()
  return {
    dispose,
    /** Created by AA-107. */
    get hidden() { return disposed || !!waiting },
    /** Created by AA-107. */
    async whenVisible() {
      // A second hide can arrive before the first wake-up has been processed.
      while (waiting) await waiting
      return !disposed
    },
    /** Created by AA-107. */
    attach({ stage, ticker }: Pick<Application, 'stage' | 'ticker'>, clock: ReturnType<typeof createMotionClock>) {
      pauseMotion = connectMotionClock(ticker, clock)
      if (page.hidden) pauseMotion(true)
      // Pixi destroys the ticker before it emits the stage's destroyed event.
      stage.once('destroyed', dispose)
    },
  }
}

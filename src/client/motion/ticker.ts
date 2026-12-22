import type { Application } from 'pixi.js'
import type { createMotionClock } from './clock'

/** Created by AA-057. */
export function connectMotionClock(
  { ticker, stage }: Pick<Application, 'ticker' | 'stage'>,
  clock: ReturnType<typeof createMotionClock>,
  page: EventTarget & Pick<Document, 'hidden'> = document,
) {
  let state: 'running' | 'paused' | 'resuming' = page.hidden ? 'paused' : 'running'

  /** Created by AA-057. */
  function visibilityChanged() {
    state = page.hidden ? 'paused' : 'resuming'
  }

  page.addEventListener('visibilitychange', visibilityChanged)
  // Callback created by AA-057.
  ticker.add(({ elapsedMS }) => {
    if (state === 'running') clock.advance(elapsedMS)
    // The first frame back can include the entire time the tab was hidden.
    if (state === 'resuming') state = 'running'
  })
  // Pixi destroys the app ticker with its listeners before destroying the stage.
  // Callback created by AA-057.
  stage.once('destroyed', () => page.removeEventListener('visibilitychange', visibilityChanged))
}

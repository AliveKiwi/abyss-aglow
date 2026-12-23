import motions from '../data/motion.json' with { type: 'json' }

type Step = (deltaMs: number) => void

type Timing = {
  durationMs: number
  loop: boolean
  cues?: Record<string, number>
}

/** Created by AA-057. Modified by AA-059, AA-108. */
export function createMotionClock() {
  const active = new Map<Step, (() => void) | undefined>()

  /** Created by AA-057. Modified by AA-108. */
  function play<Group extends keyof typeof motions>(
    group: Group,
    name: keyof (typeof motions)[Group] & string,
    emit?: (cue: string) => void,
  ) {
    const timings: Record<string, Timing> = motions[group]
    const { durationMs, loop, cues } = timings[name]
    const markers = Object.entries(cues ?? {})
    let elapsedMs = 0
    let paused = false

    /** Created by AA-057. */
    function cancel() {
      active.delete(step)
    }

    /** Created by AA-057. */
    function step(deltaMs: number) {
      if (paused) return
      const previous = elapsedMs
      elapsedMs += deltaMs
      if (!loop && elapsedMs >= durationMs) {
        elapsedMs = durationMs
        cancel()
      }
      for (const [cue, at] of markers) {
        if (previous < at && at <= elapsedMs) emit?.(cue)
      }
    }

    active.set(step, undefined)
    return {
      cancel,
      /** Created by AA-057. */
      get positionMs() { return loop ? elapsedMs % durationMs : elapsedMs },
      /** Created by AA-057. */
      pause() { paused = true },
      /** Created by AA-057. */
      resume() { paused = false },
    }
  }

  /** Created by AA-057. Modified by AA-108. */
  function advance(deltaMs: number) {
    if (!active.size || !Number.isFinite(deltaMs) || deltaMs <= 0) return
    // A cue can cancel a pending motion or start a new one for the next frame.
    for (const step of [...active.keys()]) {
      if (active.has(step)) step(deltaMs)
    }
  }

  /** Created by AA-059. Modified by AA-108. */
  function onFrame(step: Step, redraw?: () => void) {
    active.set(step, redraw)
    // Callback created by AA-059.
    return () => { active.delete(step) }
  }

  /** Created by AA-108. */
  function reproject() {
    // A resize may render before the next tick. Only redraw the current pictures.
    for (const redraw of active.values()) redraw?.()
  }

  return { play, advance, onFrame, reproject }
}

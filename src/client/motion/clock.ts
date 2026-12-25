import motions from '../data/motion.json' with { type: 'json' }

type Step = (deltaMs: number) => void
type Motion = { step: Step, redraw?: () => void }

type Timing = {
  durationMs: number
  loop: boolean
  cues?: Record<string, number>
}

/** Created by AA-057. Modified by AA-059, AA-108, AA-118, AA-143. */
export function createMotionClock(rate?: () => number) {
  const active = new Map<Step, Motion>()
  let snapshot: Motion[] | undefined

  /** Created by AA-057. Modified by AA-108, AA-118. */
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

    const cancel = onFrame(step)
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

  /** Created by AA-057. Modified by AA-108, AA-118, AA-143. */
  function advance(deltaMs: number) {
    if (!active.size || !Number.isFinite(deltaMs) || deltaMs <= 0) return
    if (rate) deltaMs *= rate()
    // Reuse the list until a cue adds or cancels a motion. New entries wait for the next tick.
    const frame = snapshot ??= [...active.values()]
    for (const motion of frame) {
      if (active.get(motion.step) === motion) motion.step(deltaMs)
    }
  }

  /** Created by AA-059. Modified by AA-108, AA-118. */
  function onFrame(step: Step, redraw?: () => void) {
    const motion = { step, redraw }
    active.set(step, motion)
    snapshot = undefined
    // Callback created by AA-059. Modified by AA-118.
    return () => {
      if (active.get(step) !== motion) return
      active.delete(step)
      snapshot = undefined
    }
  }

  /** Created by AA-108. Modified by AA-118. */
  function reproject() {
    // A resize may render before the next tick. Only redraw the current pictures.
    for (const motion of active.values()) motion.redraw?.()
  }

  return { play, advance, onFrame, reproject }
}

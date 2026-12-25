import { initReply } from '../src/server/http/init'
import { playPaidSpin } from '../src/server/rounds/paid'
import { playFreeSpin } from '../src/server/rounds/free'
import { getPublicConfig } from '../src/server/session/config'
import { newSession } from '../src/server/session/open'
import type { ReplayStep } from '../src/protocol/history'
import type { Deck } from '../src/client/qa/session'

// The archive deliberately excludes the test suite. These five reel indices select
// examples for the build only. The browser receives the settled public spin data.
const trigger = [46, 3, 13, 47, 35]
const twin = [39, 37, 16, 24, 3]
const triple = [18, 10, 18, 24, 43]
const largest = [15, 9, 9, 23, 33]
const blank = [31, 15, 12, 11, 12]
const scenarios: [string, string, number[], ...number[][]][] = [
  ['line', 'Line win', [1, 29, 45, 0, 34]],
  ['wild', 'Wild substitute', [34, 14, 21, 35, 36]],
  ['tease', 'Near miss', [16, 28, 23, 9, 14]],
  ['blank', 'No win', [33, 41, 22, 4, 16]],
  ['big', 'Big win', [13, 23, 36, 30, 34]],
  ['mega', 'Mega win', [3, 14, 3, 43, 4]],
  ['epic', 'Epic win', [38, 14, 0, 49, 10]],
  ['dive', 'Deep Dive', trigger, triple, [41, 16, 19, 30, 18]],
  ['lures', 'Twin lures', [46, 28, 16, 5, 43], twin, triple],
  ['retrigger', 'Extra spins', trigger, [21, 11, 20, 6, 15], twin],
  ['fifteen', 'Four Scatters', [46, 44, 18, 28, 3], triple, twin],
  ['shoal', 'Five Wilds', trigger, [3, 9, 9, 23, 43]],
  ['cap', 'Max win', trigger, largest, largest, largest],
]

/** Created by AA-143. */
function stops(values: number[]) {
  let reel = 0
  // Callback created by AA-143.
  return () => values[reel++]
}

/** One-cent line bets make every monetary field an exact integer multiple of the selected bet. Created by AA-143. */
export function makeClips(): Deck {
  const init = initReply(newSession('sandbox'), getPublicConfig())
  // Callback created by AA-143.
  const clips = scenarios.map(([key, label, base, ...free]) => {
    const session = newSession('sandbox')
    const first = playPaidSpin(session, 1, stops(base))
    if ('error' in first) throw new Error('Cannot build ' + key)
    const steps: ReplayStep[] = [{ round: first.round, spin: first.spin }]
    while (session.round && !session.round.complete) {
      const result = playFreeSpin(session, session.round.id,
        stops(free[steps.length - 1] ?? blank))
      if ('error' in result) throw new Error('Invalid QA feature ' + key)
      steps.push({ round: result.round, spin: result.spin })
    }
    // Never embed a randomly generated server round ID in the reproducible client.
    for (const step of steps) step.round.id = key
    return { key, label, steps }
  })
  return { init, clips }
}

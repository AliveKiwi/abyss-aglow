import gameData from '../src/game-data/abyss-aglow.math.json' with { type: 'json' }
import { seededDraw, simulate } from './simulate'

type Report = Pick<ReturnType<typeof simulate>,
  'rounds' | 'rtp' | 'baseLineRtp' | 'baseScatterRtp' | 'freeSpinRtp' | 'hitRate' | 'triggerRate'>

const requiredRounds = 100_000_000
const minRtp = 0.9592
const maxRtp = 0.9620

/** Keep display rounding out of the acceptance decision. Created by AA-122. */
function compare(actual: number, target: number) {
  if (!Number.isFinite(actual)) return { actual: null, target, difference: null }
  return { actual: Number(actual.toFixed(8)), target, difference: Number((actual - target).toFixed(8)) }
}

/** Created by AA-125. */
export function checkReturn(rounds: unknown, rtp: unknown) {
  return {
    samplePassed: rounds === requiredRounds,
    returnPassed: typeof rtp === 'number' && rtp >= minRtp && rtp <= maxRtp,
  }
}

/** Created by AA-122. Modified by AA-125. */
export function checkSimulation(report: Report) {
  const { samplePassed, returnPassed } = checkReturn(report.rounds, report.rtp)
  const percentages = {
    rtp: compare(report.rtp * 100, 96.06),
    baseLineRtp: compare(report.baseLineRtp * 100, 61.77),
    baseScatterRtp: compare(report.baseScatterRtp * 100, 1.73),
    freeSpinRtp: compare(report.freeSpinRtp * 100, 32.57),
    hitRate: compare(report.hitRate * 100, 30.23),
  }
  const roundsPerTrigger = compare(1 / report.triggerRate, 139.7)

  // These are prompts for a human review. Only total RTP has a specified acceptance band.
  const review: string[] = []
  for (const metric of ['baseLineRtp', 'baseScatterRtp', 'freeSpinRtp', 'hitRate'] as const) {
    const { difference } = percentages[metric]
    const threshold = metric === 'hitRate' ? 0.02 : 0.14
    if (difference === null || Math.abs(difference) > threshold) review.push(metric)
  }
  if (roundsPerTrigger.difference === null || Math.abs(roundsPerTrigger.difference) > 1) {
    review.push('triggerRate')
  }
  return {
    requiredRounds, samplePassed, minRtp, maxRtp, returnPassed,
    percentages, roundsPerTrigger, review,
  }
}

if (import.meta.main) {
  const seed = 20261219
  const { mathVersion } = gameData.game
  // Callback created by AA-122. Progress goes to stderr so stdout contains just the JSON report.
  const report = simulate(requiredRounds, seededDraw(seed), completed => {
    console.error(`${completed.toLocaleString('en-US')} complete rounds`)
  })
  const check = checkSimulation(report)
  console.log(JSON.stringify({ seed, mathVersion, report, check }, null, 2))
  if (!check.samplePassed || !check.returnPassed) process.exitCode = 1
}

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import math from '../src/game-data/abyss-aglow.math.json' with { type: 'json' }
import qa from '../tests/fixtures/qa-forcing.json' with { type: 'json' }
import { checkReturn } from './check-simulation'

const orientations = ['landscape', 'portrait'] as const
type Layout = typeof orientations[number]
const checks = ['recovery', 'paytable', 'soak', 'simulation'] as const
const checkpoints = ['trigger', 'mid-spin', 'mid-collect', 'last spin', 'outro']
const invalidJSON = Symbol('invalid JSON')
const ids = new Set<string>()
for (const { id } of qa.scenarios) ids.add(id)

/** Created by AA-125. */
function checkLayout(layout: Layout, text: string | undefined, candidate: string, problems: string[]) {
  if (!text) {
    problems.push(`${layout}: missing report`)
    return 0
  }
  if (text.split(/\r?\n/, 1)[0].toLowerCase() !== `# ${layout} playtest`) {
    problems.push(`${layout}: wrong report`)
    return 0
  }
  const builds = [...text.matchAll(/^Game build `([^`\r\n]+)`/gm)]
  const build = builds[0]?.[1]
  if (builds.length !== 1) {
    problems.push(`${layout}: ${builds.length ? 'multiple builds' : 'missing build'}`)
    return 0
  }
  if (build !== candidate) {
    problems.push(`${layout}: build ${build}, expected ${candidate}`)
    return 0
  }

  // Only numbered rows are scenarios. Portrait also has a viewport table.
  const rows = new Map<string, string[]>()
  for (const line of text.split('\n')) {
    if (!/^\|\s*\d+\s*\|/.test(line)) continue
    const [, , cell, verdict] = line.split('|')
    const id = cell.trim().replace(/^`(.*)`$/, '$1')
    if (!ids.has(id)) {
      problems.push(`${layout}: ${id || 'blank ID'} unknown`)
      continue
    }
    const values = rows.get(id) ?? []
    values.push(verdict?.trim() ?? '')
    rows.set(id, values)
  }
  let passed = 0
  for (const id of ids) {
    const values = rows.get(id)
    if (!values) problems.push(`${layout}: ${id} missing`)
    else if (values.length > 1) problems.push(`${layout}: ${id} duplicate`)
    else if (values[0] !== 'Passed') problems.push(`${layout}: ${id} ${values[0] || 'missing verdict'}`)
    else passed++
  }
  return passed
}

/** Created by AA-125. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Created by AA-125. */
function checkEvidence(name: typeof checks[number], record: unknown, candidate: string) {
  if (!isRecord(record)) return ['missing']
  if (typeof record.build !== 'string' || !record.build.trim()) return ['missing build']
  if (record.build !== candidate) return [`build ${record.build}, expected ${candidate}`]
  if (typeof record.verdict !== 'string' || !record.verdict.trim()) return ['missing verdict']
  if (record.verdict !== 'Passed') return [record.verdict]
  if (typeof record.summary !== 'string' || !record.summary.trim()) return ['missing summary']

  const problems = []
  if (name === 'recovery') {
    for (const point of checkpoints) {
      if (!Array.isArray(record.checkpoints) || !record.checkpoints.includes(point)) problems.push(`${point} missing`)
    }
  } else if (name === 'paytable') {
    const bets = new Set(Array.isArray(record.lineBets) ? record.lineBets : [])
    for (const bet of bets) {
      if (!math.bet.lineBetLevels.includes(bet)) {
        problems.push('invalid line bet')
        break
      }
    }
    if (bets.size < 3) problems.push('need three distinct line bets')
  } else if (name === 'soak') {
    const spins = record.paidSpins
    if (typeof spins !== 'number' || !Number.isSafeInteger(spins) || spins < 1_000) problems.push('need 1,000 paid spins')
    if (record.frameRatePassed !== true) problems.push('frame rate did not pass')
    if (record.heapPassed !== true) problems.push('heap did not pass')
    if (record.balanceMatched !== true) problems.push('balance did not match')
  } else {
    const { samplePassed, returnPassed } = checkReturn(record.rounds, record.rtp)
    if (!samplePassed) problems.push('need 100,000,000 rounds')
    if (!returnPassed) problems.push('return outside 95.92%–96.20%')
  }
  return problems
}

/** Created by AA-139. */
function skippedSoak(record: unknown, candidate: string) {
  if (!isRecord(record) || record.verdict !== 'Skipped' || record.build !== candidate) return false
  return Object.keys(record).length === 4 && typeof record.summary === 'string' && !!record.summary.trim()
    && record.waiver === 'Release owner skipped the 1,000-spin test for ' + candidate
}

/** Created by AA-125. Modified by AA-139. */
export function checkRelease(candidate: string, layouts: Partial<Record<Layout, string>>, records: unknown) {
  let passed = 0
  const problems: string[] = []
  if (!candidate.trim()) return { passed, problems: ['missing candidate build'] }
  if (ids.size !== 24 || qa.scenarios.length !== 24) problems.push('qa-forcing.json: expected 24 distinct IDs')
  for (const layout of orientations) passed += checkLayout(layout, layouts[layout], candidate, problems)
  const skip = isRecord(records) && skippedSoak(records.soak, candidate)
  if (isRecord(records)) {
    for (const name of checks) {
      if (name === 'soak' && skip) continue
      for (const issue of checkEvidence(name, records[name], candidate)) problems.push(`${name}: ${issue}`)
    }
  } else {
    problems.push(records === invalidJSON ? 'release.json: invalid JSON' : 'release.json: expected an object')
  }
  return skip ? { passed, problems, skipped: 'soak' } : { passed, problems }
}

/** Created by AA-125. */
function read(path: string) {
  return existsSync(path) ? readFileSync(path, 'utf8') : undefined
}

/** Created by AA-125. */
export function checkReleaseFiles(candidate: string, folder = 'docs/qa') {
  const layouts = {
    landscape: read(join(folder, 'landscape.md')),
    portrait: read(join(folder, 'portrait.md')),
  }
  const data = read(join(folder, 'release.json')) ?? '{}'
  let records: unknown
  try {
    records = JSON.parse(data)
  } catch {
    records = invalidJSON
  }
  return checkRelease(candidate, layouts, records)
}

if (import.meta.main) {
  const candidate = process.argv[2]
  if (!candidate?.trim() || process.argv.length !== 3) {
    console.error('Usage: npm run check:release -- <build-id>')
    process.exitCode = 1
  } else {
    const { passed, problems, skipped } = checkReleaseFiles(candidate)
    console.log(`${candidate}: ${passed}/48 passing layout verdicts`)
    for (const problem of problems) console.error(problem)
    if (problems.length) process.exitCode = 1
    else if (skipped) console.log('Recovery, paytable and simulation passed. Endurance skipped by release owner. Mobile performance unverified.')
    else console.log('All release evidence passed.')
  }
}

import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempDisposableSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { expect, test } from 'vitest'
import qa from '../tests/fixtures/qa-forcing.json' with { type: 'json' }
import { checkRelease, checkReleaseFiles } from './check-release'

const candidate = 'abc1234'
const trigger = '| `base_trigger_3` | Passed |'

/** Synthetic passes keep the tests independent of whether today's candidate is ready. Created by AA-125. */
function report(layout: string, build = candidate) {
  const title = layout === 'portrait' ? 'Portrait' : 'Landscape'
  const lines = [
    `# ${title} playtest`, '**24 passed · 0 failed**', 'Game build `' + build + '`',
    '| # | Scenario ID | Verdict | Picture | Sound | Clip |', '|---:|---|---|---|---|---|',
  ]
  for (const [i, { id }] of qa.scenarios.entries()) {
    lines.push(`| ${i + 1} | \`${id}\` | Passed | Checked | Checked | 0:00 |`)
  }
  return lines.join('\n')
}

const layouts = { landscape: report('landscape'), portrait: report('portrait') }
const passed = { build: candidate, verdict: 'Passed' }
const records = {
  recovery: {
    ...passed, checkpoints: ['trigger', 'mid-spin', 'mid-collect', 'last spin', 'outro'],
    summary: 'All five interrupted rounds matched the uninterrupted run.',
  },
  paytable: { ...passed, lineBets: [1, 5, 500], summary: 'Every award matched the math.' },
  soak: {
    ...passed, paidSpins: 1_000, frameRatePassed: true, heapPassed: true, balanceMatched: true,
    summary: 'Reference phone, normal speed, server and browser balances matched.',
  },
  simulation: { ...passed, rounds: 100_000_000, rtp: 0.9606, summary: 'All components reviewed.' },
}

// Created by AA-125.
test('all 48 layout verdicts and the four checks pass on the same candidate', () => {
  expect(checkRelease(candidate, layouts, records)).toEqual({ passed: 48, problems: [] })
})

// Created by AA-139.
test('a release owner can skip only this build’s endurance run without reporting a pass', () => {
  const soak = {
    build: candidate, verdict: 'Skipped', summary: 'Long-session performance unverified.',
    waiver: 'Release owner skipped the 1,000-spin test for ' + candidate,
  }
  // Callback created by AA-139.
  const check = (entry: unknown) => checkRelease(candidate, layouts, { ...records, soak: entry })
  expect(check(soak)).toEqual({ passed: 48, problems: [], skipped: 'soak' })
  for (const change of [{ build: 'deadbee' }, { waiver: '' }, { summary: '' }, { heapPassed: true }, { paidSpins: 1000 }]) {
    expect(check({ ...soak, ...change }).problems.length).toBeGreaterThan(0)
  }
  expect(checkRelease(candidate, layouts, { ...records, recovery: soak }).problems).toContain('recovery: Skipped')
})

// Created by AA-125.
test('an empty portrait verdict names just the missing case despite the headline', () => {
  const portrait = layouts.portrait.replace(trigger, '| `base_trigger_3` |  |')
  expect(checkRelease(candidate, { ...layouts, portrait }, records)).toEqual({
    passed: 47, problems: ['portrait: base_trigger_3 missing verdict'],
  })
})

// Created by AA-125.
test('an earlier report gives one build problem and no credit for its 24 passes', () => {
  const landscape = report('landscape', 'abc1233')
  expect(checkRelease(candidate, { ...layouts, landscape }, records)).toEqual({
    passed: 24, problems: ['landscape: build abc1233, expected abc1234'],
  })
})

// Created by AA-125.
test('a repeated ID cannot fill a gap even if the row count stays at 24', () => {
  const landscape = layouts.landscape.replace(trigger, '| `base_no_win` | Passed |')
  expect(checkRelease(candidate, { ...layouts, landscape }, records)).toEqual({
    passed: 46, problems: ['landscape: base_no_win duplicate', 'landscape: base_trigger_3 missing'],
  })
})

// Created by AA-125.
test('the release check reports a failed case and all missing evidence together', () => {
  const portrait = layouts.portrait.replace(trigger, '| `base_trigger_3` | Failed |')
  expect(checkRelease(candidate, { ...layouts, portrait }, {})).toEqual({
    passed: 47,
    problems: [
      'portrait: base_trigger_3 Failed', 'recovery: missing', 'paytable: missing',
      'soak: missing', 'simulation: missing',
    ],
  })
})

// Created by AA-125.
test('each of the 48 verdicts can independently stop release', () => {
  for (const layout of ['landscape', 'portrait'] as const) {
    for (const { id } of qa.scenarios) {
      const row = '| `' + id + '` | Passed |'
      const failed = layouts[layout].replace(row, row.replace('Passed', 'Failed'))
      expect(checkRelease(candidate, { ...layouts, [layout]: failed }, records)).toEqual({
        passed: 47, problems: [`${layout}: ${id} Failed`],
      })
    }
  }
})

// Created by AA-125.
test('a missing report or a second copy of landscape cannot stand in for portrait', () => {
  expect(checkRelease(candidate, { landscape: layouts.landscape }, records)).toEqual({
    passed: 24, problems: ['portrait: missing report'],
  })
  expect(checkRelease(candidate, { ...layouts, portrait: layouts.landscape }, records)).toEqual({
    passed: 24, problems: ['portrait: wrong report'],
  })
})

// Created by AA-125.
test('a missing build and an unknown ID are reported independently', () => {
  const landscape = layouts.landscape.replace('Game build `abc1234`', '')
  const portrait = layouts.portrait + '\n| 25 | `extra` | Passed | Notes | Cue | 0:12 |'
  expect(checkRelease(candidate, { landscape, portrait }, records).problems).toEqual([
    'landscape: missing build', 'portrait: extra unknown',
  ])
})

// Created by AA-125.
test('the candidate must be explicit and each report must identify one build', () => {
  expect(checkRelease('', layouts, records)).toEqual({ passed: 0, problems: ['missing candidate build'] })
  const portrait = layouts.portrait + '\nGame build `abc1233`'
  expect(checkRelease(candidate, { ...layouts, portrait }, records)).toEqual({
    passed: 24, problems: ['portrait: multiple builds'],
  })
})

// Created by AA-125.
test.each(['recovery', 'paytable', 'soak', 'simulation'] as const)('%s must pass on this build with evidence', name => {
  for (const [change, reason] of [
    [{ verdict: 'Failed' }, 'Failed'],
    [{ verdict: ' ' }, 'missing verdict'],
    [{ build: '' }, 'missing build'],
    [{ build: 'abc1233' }, 'build abc1233, expected abc1234'],
    [{ summary: '  ' }, 'missing summary'],
    [{ summary: 1 }, 'missing summary'],
  ] as const) {
    const evidence = { ...records, [name]: { ...records[name], ...change } }
    expect(checkRelease(candidate, layouts, evidence).problems).toEqual([`${name}: ${reason}`])
  }
})

// Created by AA-125.
test('the supporting numbers must be usable line bets and an unrounded numeric return', () => {
  const paytable = { ...records.paytable, lineBets: [1, 5, 501] }
  const simulation = { ...records.simulation, rtp: '0.9606' }
  expect(checkRelease(candidate, layouts, { ...records, paytable, simulation }).problems).toEqual([
    'paytable: invalid line bet', 'simulation: return outside 95.92%–96.20%',
  ])
})

// Created by AA-125.
test('passing labels cannot hide incomplete runs, repeated bets or an out-of-band return', () => {
  const evidence = {
    recovery: { ...records.recovery, checkpoints: records.recovery.checkpoints.slice(0, 4) },
    paytable: { ...records.paytable, lineBets: [5, 5, 5] },
    soak: { ...records.soak, paidSpins: 999 },
    simulation: { ...records.simulation, rounds: 99_999_999, rtp: 0.96200001 },
  }
  expect(checkRelease(candidate, layouts, evidence).problems).toEqual([
    'recovery: outro missing', 'paytable: need three distinct line bets', 'soak: need 1,000 paid spins',
    'simulation: need 100,000,000 rounds', 'simulation: return outside 95.92%–96.20%',
  ])
})

// Created by AA-125.
test('a phone run with a wrong balance or a missed budget still blocks release', () => {
  const soak = { ...records.soak, frameRatePassed: false, heapPassed: false, balanceMatched: false }
  expect(checkRelease(candidate, layouts, { ...records, soak }).problems).toEqual([
    'soak: frame rate did not pass', 'soak: heap did not pass', 'soak: balance did not match',
  ])
})

// Created by AA-125.
test('the files can be absent, unreadable as evidence or complete without any online service', () => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'abyss-release-'))
  expect(checkReleaseFiles(candidate, folder.path).problems).toEqual([
    'landscape: missing report', 'portrait: missing report', 'recovery: missing',
    'paytable: missing', 'soak: missing', 'simulation: missing',
  ])
  writeFileSync(join(folder.path, 'landscape.md'), layouts.landscape)
  writeFileSync(join(folder.path, 'portrait.md'), layouts.portrait)
  const file = join(folder.path, 'release.json')
  writeFileSync(file, '{')
  expect(checkReleaseFiles(candidate, folder.path).problems).toEqual(['release.json: invalid JSON'])
  writeFileSync(file, '[]')
  expect(checkReleaseFiles(candidate, folder.path).problems).toEqual(['release.json: expected an object'])
  writeFileSync(file, JSON.stringify(records))
  expect(checkReleaseFiles(candidate, folder.path)).toEqual({ passed: 48, problems: [] })
})

// Created by AA-125.
test('the command exits successfully only for a complete candidate', () => {
  using copy = mkdtempDisposableSync(join(tmpdir(), 'abyss-release-cli-'))
  const folder = join(copy.path, 'docs/qa')
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'landscape.md'), layouts.landscape)
  writeFileSync(join(folder, 'portrait.md'), layouts.portrait)
  writeFileSync(join(folder, 'release.json'), JSON.stringify(records))
  const args = ['--import', import.meta.resolve('tsx'), resolve('tools/check-release.ts')]
  const options = { cwd: copy.path, encoding: 'utf8' } as const
  expect(spawnSync(process.execPath, args, options).status).toBe(1)
  const ready = spawnSync(process.execPath, [...args, candidate], options)
  expect(ready.status, ready.stderr).toBe(0)
  expect(ready.stdout).toContain('48/48')
  writeFileSync(join(folder, 'portrait.md'), layouts.portrait.replace(trigger, '| `base_trigger_3` |  |'))
  const blocked = spawnSync(process.execPath, [...args, candidate], options)
  expect(blocked.status).toBe(1)
  expect(blocked.stdout).toContain('47/48')
  expect(blocked.stderr.trim()).toBe('portrait: base_trigger_3 missing verdict')
})

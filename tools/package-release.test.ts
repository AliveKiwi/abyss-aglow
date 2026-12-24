import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempDisposableSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { baseArtwork } from '../src/client/app/assets'
import clips from '../src/client/data/audio.json' with { type: 'json' }
import { practiceSession } from '../src/client/session/load'
import math from '../src/game-data/abyss-aglow.math.json' with { type: 'json' }
import { post } from '../src/server/http/test-listener'
import { postJson } from '../tests/fixtures/post-json'
import { startPackage, unpackPackage } from './package-smoke'

const build = 'abc1234'
const name = 'abyss-aglow-' + build
const title = 'client/assets/art/lettering/title_free_spins.png'
const folder = mkdtempDisposableSync(join(tmpdir(), 'abyss-archive-'))
let archive: string

/** Created by AA-126. */
function pack(folder: string) {
  execFileSync(process.execPath, ['--import', 'tsx', 'tools/package-release.ts', build, folder], {
    env: { ...process.env, NODE_ENV: 'production' }, stdio: 'pipe',
  })
  return join(folder, name + '.tar.gz')
}

// Created by AA-126.
beforeAll(() => { archive = pack(folder.path) }, 30_000)

// Created by AA-126.
afterAll(() => folder.remove())

// Created by AA-126.
test('the same sources and lockfile give the same archive bytes', () => {
  using second = mkdtempDisposableSync(join(tmpdir(), 'abyss-build-two-'))
  const a = createHash('sha256').update(readFileSync(archive)).digest('hex')
  const b = createHash('sha256').update(readFileSync(pack(second.path))).digest('hex')
  expect(b).toBe(a)
}, 30_000)

// Created by AA-126.
test('the archive identifies its inputs and serves the complete client without a checkout', async () => {
  using copy = unpackPackage(archive)
  const { root } = copy
  const version = JSON.parse(readFileSync(join(root, 'version.json'), 'utf8'))
  expect(version).toMatchObject({
    build, gameId: math.game.id, clientVersion: practiceSession.clientVersion, mathVersion: math.game.mathVersion,
    lockfileSha256: createHash('sha256').update(readFileSync('package-lock.json')).digest('hex'),
  })
  expect(JSON.parse(readFileSync(join(root, 'game-data/abyss-aglow.math.json'), 'utf8'))).toEqual(math)
  expect(readFileSync(join(root, 'README.md'), 'utf8')).toContain('node start.mjs')
  expect(readdirSync(root).sort()).toEqual([
    'README.md', 'client', 'game-data', 'licenses.md', 'server.mjs', 'start.mjs', 'version.json',
  ])
  expect(readFileSync(join(root, 'licenses.md'), 'utf8')).toContain('pixi.js')
  expect(readFileSync(join(root, 'server.mjs'), 'utf8')).not.toMatch(/createTestGameServer|qa-forcing|base_trigger_3/)
  const files = Object.keys(version.files)
  for (const path of Object.values(baseArtwork)) expect(files).toContain('client' + path)
  for (const { ogg, m4a } of Object.values(clips)) {
    expect(files).toContain('client' + ogg)
    expect(files).toContain('client' + m4a)
  }
  expect(files).toContain(title)
  expect(files).toContain('client/assets/animation/coin_spin.png')

  const check = execFileSync(process.execPath, ['start.mjs', '--check'], { cwd: root, encoding: 'utf8' })
  expect(check).toContain(build)
  expect(existsSync(join(root, 'saves'))).toBe(false)
  await using service = await startPackage(root)
  const { origin } = service
  const page = await (await fetch(origin)).text()
  expect(page).toMatch(/practice.*simulated credits/i)
  for (const file of files) {
    if (!file.startsWith('client/')) continue
    const reply = await fetch(origin + file.slice('client'.length))
    expect(reply.status, file).toBe(200)
    const hash = createHash('sha256').update(new Uint8Array(await reply.arrayBuffer())).digest('hex')
    expect(hash, file).toBe(version.files[file])
  }
}, 30_000)

// Created by AA-126.
test('a real spin charges once, rejects test inputs and keeps its save private', async () => {
  using copy = unpackPackage(archive)
  const { root } = copy
  await using service = await startPackage(root)
  const { origin } = service
  const api = origin + '/api'
  const session = await postJson(api, '/init', practiceSession)
  expect(session.balance).toBe(125_000)
  expect(session.math.version).toBe(math.game.mathVersion)
  const bet = { sessionId: session.sessionId, requestId: 'one', lineBet: 5 }
  const forced = await post(api, '/spin', { ...bet, force: { stops: [0, 0, 0, 0, 0] } })
  expect(forced.status).toBe(400)
  const played = await postJson(api, '/spin', bet)
  expect(played.round.totalBet).toBe(100)
  expect(played.spin.stops).toHaveLength(5)
  expect(played.balance).toBe(124_900 + (played.round.complete ? played.round.totalWin : 0))
  expect(await postJson(api, '/spin', bet)).toEqual(played)
  expect(existsSync(join(root, 'saves/abyss-aglow.sqlite'))).toBe(true)
  for (const path of ['/saves/abyss-aglow.sqlite', '/server.mjs', '/tests/fixtures/qa-forcing.json']) {
    expect((await fetch(origin + path)).status).toBe(404)
  }
})

const required = [title, 'client/index.html', 'server.mjs', 'game-data/abyss-aglow.math.json', 'version.json']

// Created by AA-126.
test.each(required)('a missing %s stops the check before play', file => {
  using copy = unpackPackage(archive)
  const { root } = copy
  renameSync(join(root, file), join(root, 'missing'))
  const damaged = spawnSync(process.execPath, ['start.mjs', '--check'], { cwd: root, encoding: 'utf8', timeout: 5_000 })
  expect(damaged.status).toBe(1)
  expect(damaged.stderr).toContain(file)
  expect(existsSync(join(root, 'saves'))).toBe(false)
})

// Created by AA-126.
test('a changed picture with the correct filename also stops startup', () => {
  using copy = unpackPackage(archive)
  writeFileSync(join(copy.root, title), 'wrong picture')
  const damaged = spawnSync(process.execPath, ['start.mjs'], { cwd: copy.root, encoding: 'utf8', timeout: 5_000 })
  expect(damaged.status).toBe(1)
  expect(damaged.stderr).toContain('Changed file: ' + title)
  expect(existsSync(join(copy.root, 'saves'))).toBe(false)
})

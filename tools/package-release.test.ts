import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync, mkdtempDisposableSync, readFileSync, readdirSync, renameSync, statSync, symlinkSync, writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { Miniflare } from 'miniflare'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { baseArtwork } from '../src/client/app/assets'
import clips from '../src/client/data/audio.json' with { type: 'json' }
import { practiceSession } from '../src/client/session/load'
import math from '../src/game-data/abyss-aglow.math.json' with { type: 'json' }
import type { InitReply } from '../src/protocol/init'
import type { SpinReply } from '../src/protocol/spin'
import { createGuest } from '../src/server/http/guest'
import { spin } from '../src/server/http/spin'
import { post } from '../src/server/http/test-listener'
import { createSqliteSessionStore } from '../src/server/storage/sqlite'
import { send } from '../tests/fixtures/hosted'
import { scriptedDraw } from '../tests/fixtures/paid-spin'
import { postJson } from '../tests/fixtures/post-json'
import { startFeature } from '../tests/fixtures/saved-feature'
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

// Created by AA-126. Modified by AA-133.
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
    'worker.mjs', 'wrangler.jsonc',
  ])
  expect(readFileSync(join(root, 'licenses.md'), 'utf8')).toContain('pixi.js')
  expect(readFileSync(join(root, 'server.mjs'), 'utf8')).not.toMatch(/createTestGameServer|qa-forcing|base_trigger_3/)
  expect(readFileSync(join(root, 'worker.mjs'), 'utf8')).not.toMatch(/node:sqlite|createTestGameServer|qa-forcing|base_trigger_3/)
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

const site = 'https://abyss.example'

// Created by AA-133.
test('hosted startup requires a private socket, an HTTPS origin and separate writable storage', () => {
  using copy = unpackPackage(archive)
  using data = mkdtempDisposableSync(join(tmpdir(), 'abyss-data-'))
  const { root } = copy
  const valid = { AA_DATA_DIR: data.path, AA_HOST: '127.0.0.1', PORT: '3000', AA_ORIGIN: site }
  /** Created by AA-133. */
  function check(env: NodeJS.ProcessEnv) {
    return spawnSync(process.execPath, ['start.mjs', '--hosted', '--check'], { env, cwd: root, timeout: 3000 })
  }
  expect(check(valid).status).toBe(0)
  expect(readdirSync(data.path)).toEqual([])
  symlinkSync(join(root, 'client'), join(data.path, 'inside'))
  for (const bad of [
    { AA_HOST: undefined }, { AA_HOST: '0.0.0.0' }, { PORT: undefined }, { PORT: '0' }, { PORT: '65536' }, { PORT: '1e2' },
    { AA_ORIGIN: undefined }, { AA_ORIGIN: 'http://abyss.example' }, { AA_ORIGIN: site + '/path' },
    { AA_ORIGIN: 'https://user@abyss.example' }, { AA_DATA_DIR: undefined }, { AA_DATA_DIR: '../relative' },
    { AA_DATA_DIR: join(data.path, 'missing') }, { AA_DATA_DIR: root }, { AA_DATA_DIR: join(data.path, 'inside') },
    { AA_DATA_DIR: join(root, '..') }, { AA_DATA_DIR: join(root, 'README.md') },
  ]) expect(check({ ...valid, ...bad }).status, JSON.stringify(bad)).toBe(1)
  symlinkSync(join(root, 'server.mjs'), join(data.path, 'abyss-aglow.sqlite'))
  expect(check(valid).status).toBe(1)
  expect(existsSync(join(root, 'saves'))).toBe(false)
}, 15_000)

/** Run the actual packaged entry point in workerd with persistent test storage. Created by AA-133. Modified by AA-138. */
function localWorker(root: string, data: string, expectedOrigin = site) {
  const config = JSON.parse(readFileSync(join(root, 'wrangler.jsonc'), 'utf8'))
  const { name, main, compatibility_date, compatibility_flags } = config
  expect(config.assets).toMatchObject({ directory: './client', binding: 'ASSETS', run_worker_first: ['/api/*', '/', '/index.html'] })
  expect(config).toMatchObject({ workers_dev: false, preview_urls: false })
  const [binding] = config.durable_objects.bindings
  const className = binding.class_name
  expect(config.migrations[0].new_sqlite_classes).toContain(className)
  const runtime = new Miniflare({
    cf: false, resourcePersistencePath: data, unsafeInspectDurableObjects: true, logRequests: false,
    workers: [{ config: {
      name, compatibilityDate: compatibility_date, compatibilityFlags: compatibility_flags,
      manifest: {
        mainModule: main, modulesRoot: root,
        modules: { [main]: { type: 'esm', contents: readFileSync(join(root, main), 'utf8') } },
      },
      exports: { [className]: { type: 'durable-object', storage: 'sqlite' } },
      env: {
        [binding.name]: { type: 'durable-object', worker: name, exportName: className },
        AA_ORIGIN: { type: 'text', value: expectedOrigin },
      },
    } }],
  })
  return {
    runtime, name, className,
    /** Created by AA-133. */
    post(path: string, body: unknown, cookie = '', origin = site) {
      return runtime.dispatchFetch(site + '/api/' + path, {
        method: 'POST', headers: { Origin: origin, Cookie: cookie }, body: JSON.stringify(body),
      })
    },
    /** Created by AA-133. */
    [Symbol.asyncDispose]() { return runtime.dispose() },
  }
}

// Created by AA-138.
test('first launch defaults to maintenance, redirects HTTP and keeps health independent of saves', async () => {
  using copy = unpackPackage(archive)
  using data = mkdtempDisposableSync(join(tmpdir(), 'abyss-closed-'))
  const live = 'https://abyss.alivekiwi.com'
  await using worker = localWorker(copy.root, data.path, live)
  const { runtime, className } = worker
  const redirect = await runtime.dispatchFetch('http://abyss.alivekiwi.com/?play=1', { redirect: 'manual' })
  expect(redirect.status).toBe(308)
  expect(redirect.headers.get('location')).toBe(live + '/?play=1')
  expect(await (await runtime.dispatchFetch(live + '/api/health')).json()).toEqual({ ok: true })
  const closed = await runtime.dispatchFetch(live + '/')
  expect(closed.status).toBe(503)
  expect(await closed.text()).toContain('Maintenance')
  const init = await runtime.dispatchFetch(live + '/api/init', {
    method: 'POST', headers: { Origin: live }, body: JSON.stringify(practiceSession),
  })
  expect(init.status).toBe(503)
  expect(await runtime.listDurableObjectIds(className)).toEqual([])
})

// Created by AA-133.
test('only a configured Worker can issue guests and a visitor cannot pick a save key', async () => {
  using copy = unpackPackage(archive)
  using data = mkdtempDisposableSync(join(tmpdir(), 'abyss-bindings-'))
  {
    await using invalid = localWorker(copy.root, data.path, 'http://abyss.example')
    expect((await invalid.post('init', practiceSession)).status).toBe(503)
    expect(await invalid.runtime.listDurableObjectIds(invalid.className)).toEqual([])
  }
  await using worker = localWorker(copy.root, data.path)
  const unknown = '__Host-abyss-guest=' + 'a'.repeat(64)
  const guest = await worker.post('init', practiceSession, unknown)
  const cookie = guest.headers.get('set-cookie')!.split(';')[0]
  expect(cookie).not.toBe(unknown)
  const { sessionId } = await guest.json() as InitReply
  expect(await (await worker.post('history', { sessionId }, unknown)).json())
    .toMatchObject({ error: { code: 'SESSION_EXPIRED' } })
  for (let guest = 2; guest <= 5; guest++) expect((await worker.post('init', practiceSession)).status).toBe(200)
  const busy = await worker.post('init', practiceSession)
  expect(busy.status).toBe(429)
  expect(Number(busy.headers.get('retry-after'))).toBeGreaterThan(0)
  expect(await (await worker.post('init', practiceSession, cookie)).json()).toMatchObject({ sessionId })
}, 30_000)

// Created by AA-133.
test('the Worker recovers the same private SQLite object after eviction and a package swap', async () => {
  using a = unpackPackage(archive)
  using b = unpackPackage(archive)
  using data = mkdtempDisposableSync(join(tmpdir(), 'abyss-objects-'))
  let cookie, turn, played, before
  {
    await using first = localWorker(a.root, data.path)
    const { runtime, name, className } = first
    expect((await runtime.dispatchFetch(site + '/api/health')).status).toBe(200)
    expect((await first.post('init', practiceSession, '', 'https://other.example')).status).toBe(403)
    expect((await first.post('init', 'x'.repeat(4096))).status).toBe(413)
    expect((await first.post('init', {})).status).toBe(400)
    expect(await runtime.listDurableObjectIds(className)).toEqual([])
    const opened = await first.post('init', practiceSession)
    expect(opened.headers.get('cache-control')).toContain('no-store')
    expect(opened.headers.get('set-cookie')).toContain('Secure; HttpOnly')
    cookie = opened.headers.get('set-cookie')!.split(';')[0]
    const { sessionId } = await opened.json() as InitReply
    const [id] = await runtime.listDurableObjectIds(className)
    const sql = await runtime.unsafeGetDurableObjectStorage(name, className, { id })
    // Only the test harness can put this known bonus into the guest's private database.
    const bonus = startFeature('base_trigger_3')
    await sql.exec('UPDATE sessions SET balance = ?, round = ?', bonus.balance, JSON.stringify(bonus.round))
    await runtime.unsafeEvictDurableObject(name, className, { id })
    const resumed = await first.post('init', practiceSession, cookie)
    expect(resumed.headers.has('set-cookie')).toBe(false)
    expect(await resumed.json()).toMatchObject({ sessionId, balance: 124_900, round: bonus.round })
    turn = { sessionId, requestId: 'free', roundId: bonus.round!.id }
    played = await (await first.post('freespin', turn, cookie)).json()
    expect(played).toMatchObject({ balance: 124_900, round: { freeSpins: { played: 1 } } })
    before = await (await first.post('init', practiceSession, cookie)).json()
  }
  await using second = localWorker(b.root, data.path)
  expect(await (await second.post('init', practiceSession, cookie)).json()).toEqual(before)
  expect(await (await second.post('freespin', turn, cookie)).json()).toEqual(played)
  expect(await (await second.post('init', practiceSession, cookie)).json()).toEqual(before)
  const other = await second.post('init', practiceSession)
  const otherCookie = other.headers.get('set-cookie')!.split(';')[0]
  const { sessionId } = await other.json() as InitReply
  expect(sessionId).not.toBe(turn.sessionId)
  expect(await (await second.post('freespin', turn, otherCookie)).json()).toMatchObject({ error: { code: 'SESSION_EXPIRED' } })
  expect(await (await second.post('history', { sessionId: turn.sessionId }, otherCookie)).json())
    .toMatchObject({ error: { code: 'SESSION_EXPIRED' } })
}, 30_000)

// Created by AA-133.
test('a failed Worker reply rolls back the debit and log before a paid retry across releases', async () => {
  using a = unpackPackage(archive)
  using b = unpackPackage(archive)
  using data = mkdtempDisposableSync(join(tmpdir(), 'abyss-rollback-'))
  let cookie, bet, paid, after, history
  {
    await using first = localWorker(a.root, data.path)
    const { runtime, name, className } = first
    const opened = await first.post('init', practiceSession)
    const { sessionId } = await opened.json() as InitReply
    cookie = opened.headers.get('set-cookie')!.split(';')[0]
    bet = { sessionId, requestId: 'paid', lineBet: 5 }
    const [id] = await runtime.listDurableObjectIds(className)
    const sql = await runtime.unsafeGetDurableObjectStorage(name, className, { id })
    // Simulate a failure at the last write, after the debit and spin log.
    await sql.exec("INSERT INTO replies VALUES (?, 'reserved', '{}')", sessionId)
    await sql.exec('CREATE UNIQUE INDEX block_reply ON replies(sessionId)')
    const failed = await first.post('spin', bet, cookie)
    expect(await failed.json()).toMatchObject({ error: { code: 'SERVER_ERROR', retryable: true } })
    expect(await sql.exec('SELECT balance, round FROM sessions')).toEqual([{ balance: 125_000, round: null }])
    expect(await sql.exec('SELECT requestId FROM round_log')).toEqual([])
    await sql.exec('DROP INDEX block_reply')
    paid = await (await first.post('spin', bet, cookie)).json() as SpinReply
    if ('error' in paid) throw new Error(paid.error.code)
    expect(paid.round.totalBet).toBe(100)
    expect(paid.balance).toBe(124_900 + (paid.round.complete ? paid.round.totalWin : 0))
    after = await (await first.post('init', practiceSession, cookie)).json()
    history = await (await first.post('history', { sessionId }, cookie)).json()
    expect(history).toEqual({ rounds: paid.round.complete
      ? [{ id: paid.round.id, totalBet: 100, totalWin: paid.round.totalWin }] : [] })
    expect(await sql.exec('SELECT requestId FROM round_log')).toEqual([{ requestId: 'paid' }])
  }
  await using second = localWorker(b.root, data.path)
  expect(await (await second.post('spin', bet, cookie)).json()).toEqual(paid)
  expect(await (await second.post('history', { sessionId: bet.sessionId }, cookie)).json()).toEqual(history)
  expect(await (await second.post('init', practiceSession, cookie)).json()).toEqual(after)
}, 30_000)

/** Seed a finished round and an unfinished bonus without exposing test controls. Created by AA-133. */
async function savedGuest(directory: string) {
  using db = new DatabaseSync(join(directory, 'abyss-aglow.sqlite'))
  const store = createSqliteSessionStore(db)
  const { session, setCookie } = createGuest(store)
  const bet = { sessionId: session.sessionId, lineBet: 5, requestId: 'paid' }
  await spin({ ...bet, requestId: 'even' }, store, scriptedDraw('base_win_equal_bet'))
  const paid = await spin(bet, store, scriptedDraw('base_trigger_3'))
  expect(paid).toMatchObject({ balance: 124_900, round: { totalWin: 200, freeSpins: { remaining: 10 } } })
  return { bet, paid, cookie: setCookie.split(';')[0] }
}

// Created by AA-133.
test('two hosted releases share an external save, including history, pending play and exact retries', async () => {
  using a = unpackPackage(archive)
  using b = unpackPackage(archive)
  using data = mkdtempDisposableSync(join(tmpdir(), 'abyss-data-'))
  const { bet, paid, cookie } = await savedGuest(data.path)
  const { sessionId } = bet
  /** Created by AA-133. */
  async function play(origin: string, path: string, body: unknown) {
    const reply = await send(origin + '/api', path, body, cookie, site)
    expect(reply.status).toBe(200)
    expect(reply.headers.get('set-cookie')).toBeNull()
    return reply.json()
  }
  let turn, played, before, history
  {
    await using first = await startPackage(a.root, data.path)
    const ready = await play(first.origin, '/init', practiceSession)
    expect(ready).toMatchObject({ sessionId, balance: 124_900, round: { freeSpins: { remaining: 10 } } })
    turn = { sessionId, requestId: 'free', roundId: ready.round.id }
    played = await play(first.origin, '/freespin', turn)
    expect(played).toMatchObject({ balance: 124_900, round: { freeSpins: { played: 1 } } })
    before = await play(first.origin, '/init', practiceSession)
    history = await play(first.origin, '/history', { sessionId })
    expect(history.rounds).toMatchObject([{ totalBet: 100, totalWin: 100 }])
  }
  await using second = await startPackage(b.root, data.path)
  expect(await play(second.origin, '/init', practiceSession)).toEqual(before)
  expect(await play(second.origin, '/spin', bet)).toEqual(paid)
  expect(await play(second.origin, '/freespin', turn)).toEqual(played)
  expect(await play(second.origin, '/history', { sessionId })).toEqual(history)
  expect(await play(second.origin, '/init', practiceSession)).toEqual(before)
  expect((await send(second.origin + '/api', '/init', practiceSession, cookie, 'https://other.example')).status).toBe(403)
  for (const path of [
    '/abyss-aglow.sqlite', '/saves/abyss-aglow.sqlite', '/server.mjs', '/worker.mjs',
    '/start.mjs', '/version.json', '/wrangler.jsonc', '/game-data/abyss-aglow.math.json',
  ]) {
    expect((await fetch(second.origin + path)).status).toBe(404)
  }
  for (const { root } of [a, b]) expect(existsSync(join(root, 'saves'))).toBe(false)
})

// Created by AA-133.
test('a first hosted launch creates the database privately and resumes its own issued cookie', async () => {
  using copy = unpackPackage(archive)
  using data = mkdtempDisposableSync(join(tmpdir(), 'abyss-data-'))
  let cookie, guest
  {
    await using server = await startPackage(copy.root, data.path)
    const opened = await send(server.origin + '/api', '/init', practiceSession, '', site)
    expect(opened.headers.get('set-cookie')).toContain('Secure; HttpOnly')
    cookie = opened.headers.get('set-cookie')!.split(';')[0]
    guest = await opened.json()
    expect(guest).toMatchObject({ balance: 125_000, round: null })
  }
  const file = statSync(join(data.path, 'abyss-aglow.sqlite'))
  if (process.platform !== 'win32') expect(file.mode & 0o077).toBe(0)
  await using server = await startPackage(copy.root, data.path)
  const resumed = await send(server.origin + '/api', '/init', practiceSession, cookie, site)
  expect(resumed.headers.has('set-cookie')).toBe(false)
  expect(await resumed.json()).toEqual(guest)
})

const required = [
  title, 'client/index.html', 'server.mjs', 'game-data/abyss-aglow.math.json', 'version.json', 'worker.mjs', 'wrangler.jsonc',
]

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

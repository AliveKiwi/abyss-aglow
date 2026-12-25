import { cpSync, mkdirSync, mkdtempDisposableSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { build, normalizePath } from 'vite'
import { expect, test, vi } from 'vitest'
import { baseArtwork } from '../../src/client/app/assets'
import clips from '../../src/client/data/audio.json' with { type: 'json' }
import type { InitReply } from '../../src/protocol/init'
import { listenForTest, post } from '../../src/server/http/test-listener'
import { createPracticeServer } from '../../src/server/main'
import * as reels from '../../src/server/rounds/stops'
import { isGameMedia } from '../../tools/release-assets'
import { baseStops } from '../fixtures/base-stops'
import { freeStops } from '../fixtures/free-spin'
import { postJson } from '../fixtures/post-json'

// Created by AA-123.
test('the regular server rejects forced paid and free stops before drawing or changing the wallet', async () => {
  const trigger = baseStops('base_trigger_3')
  const win = freeStops('free_two_wilds_win')
  using draw = vi.spyOn(reels, 'drawStops').mockReturnValueOnce(trigger).mockReturnValueOnce(win)
  await using server = createPracticeServer(':memory:')
  const origin = await listenForTest(server)
  const startup = { sessionToken: 'release', gameId: 'abyss-aglow', clientVersion: '1.0.0' }
  const opened: InitReply = await postJson(origin, '/init', startup)
  expect(opened).toMatchObject({ balance: 125_000, round: null })

  const bet = { sessionId: opened.sessionId, requestId: 'paid', lineBet: 5 }
  const forced = await post(origin, '/spin', { ...bet, force: { stops: trigger } })
  expect(forced.status).toBe(400)
  expect(draw).not.toHaveBeenCalled()
  expect(await postJson(origin, '/init', startup)).toStrictEqual(opened)

  // The same request ID works once the player leaves the choice to the server.
  const paid = await postJson(origin, '/spin', bet)
  expect(draw).toHaveBeenCalledTimes(1)
  expect(paid).toMatchObject({
    balance: 124_900, round: { totalBet: 100, totalWin: 200, freeSpins: { remaining: 10 } },
  })
  const active = await postJson(origin, '/init', startup)
  const free = { sessionId: opened.sessionId, requestId: 'free', roundId: paid.round.id }
  const forcedFree = await post(origin, '/freespin', { ...free, force: { stops: win } })
  expect(forcedFree.status).toBe(400)
  expect(draw).toHaveBeenCalledTimes(1)
  expect(await postJson(origin, '/init', startup)).toStrictEqual(active)

  const played = await postJson(origin, '/freespin', free)
  expect(draw).toHaveBeenCalledTimes(2)
  expect(played).toMatchObject({
    balance: 124_900, round: { totalWin: 350, freeSpins: { remaining: 9 } },
  })
})

/** Created by AA-123. Modified by AA-143. */
function checkBrowserModule(id: string) {
  if (id === '\0virtual:abyss-clips') return
  if (id.startsWith('\0')) {
    expect(id).toMatch(/^\0(?:vite|rolldown)\//)
    return
  }
  const path = normalizePath(relative('.', id))
  expect(path).toMatch(/^(?:index\.html$|node_modules\/|src\/(?:client|protocol)\/|src\/game-data\/abyss-aglow\.math\.json$)/)
  expect(path).not.toMatch(/\.(test|spec)\.|\/(fixtures|tests|vitest)\/|qa-forcing|test-vectors|forced-stops|test-listener/)
}

// Created by AA-123. Modified by AA-143.
test('the Vite release ships the client and its media without private code or stray public files', async ({ onTestFinished }) => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'abyss-release-'))
  const publicDir = join(folder.path, 'public')
  const outDir = join(folder.path, 'dist')
  cpSync('public', publicDir, { recursive: true })
  const privateFiles = [
    'tests/fixtures/qa-forcing.json', 'saves/abyss-aglow.sqlite', 'reference/studio/preview.html',
    'assets/art/symbols/unused.png', 'assets/animation/test-vectors.json',
  ]
  for (const file of privateFiles) {
    mkdirSync(dirname(join(publicDir, file)), { recursive: true })
    writeFileSync(join(publicDir, file), 'private test marker')
  }

  vi.stubEnv('NODE_ENV', 'production')
  // Callback created by AA-123.
  onTestFinished(() => { vi.unstubAllEnvs() })
  const result = await build({ publicDir, logLevel: 'silent', build: { outDir } })
  if (!('output' in result)) throw new Error('Expected one browser build')
  const emitted = new Set<string>()
  const modules = new Set<string>()
  for (const file of result.output) {
    emitted.add(file.fileName)
    const source = file.type === 'chunk' ? file.code : file.source
    if (typeof source === 'string') {
      const privateText = /qa-forcing|test-vectors|base_trigger_3|free_two_wilds_win|createTestGameServer|\.sqlite|private test marker/
      expect(source.match(privateText)?.[0], file.fileName).toBeUndefined()
    }
    if (file.type !== 'chunk') continue
    for (const id of file.moduleIds) {
      checkBrowserModule(id)
      if (id === '\0virtual:abyss-clips') {
        expect(file.isDynamicEntry).toBe(true)
        expect(file.moduleIds).toContain(normalizePath(resolve('src/client/qa/panel.ts')))
      }
      modules.add(normalizePath(id))
    }
  }
  expect(modules).toContain('\0virtual:abyss-clips')
  expect(modules).toContain(normalizePath(resolve('src/client/main.ts')))
  expect(modules).toContain(normalizePath(resolve('src/game-data/abyss-aglow.math.json')))

  const files = new Set<string>()
  for (const file of readdirSync(outDir, { recursive: true, withFileTypes: true })) {
    if (file.isDirectory()) continue
    expect(file.isFile()).toBe(true)
    const name = normalizePath(relative(outDir, join(file.parentPath, file.name)))
    const page = name === 'index.html' || /^assets\/[\w-]+\.(?:js|css)$/.test(name)
    if (!page) expect(isGameMedia('/' + name), name).toBe(true)
    files.add(name)
  }
  for (const file of privateFiles) expect(files).not.toContain(file)
  expect(files).toEqual(emitted)
  expect(files).toContain('index.html')
  for (const url of Object.values(baseArtwork)) expect(files).toContain(url.slice(1))
  for (const { ogg, m4a } of Object.values(clips)) {
    expect(files).toContain(ogg.slice(1))
    expect(files).toContain(m4a.slice(1))
  }
  expect(files).toContain('assets/art/ui/icons/icon_spin.png')
  expect(files).toContain('assets/art/fonts/OFL.txt')
  expect(files).toContain('assets/art/fonts/abyss_gold.png')
  expect(files).toContain('assets/art/fonts/abyss_aqua.png')
  expect(files).toContain('assets/animation/coin_spin.png')
}, 30_000)

/** Created by AA-123. */
async function buildPage(root: string, html: string, publicDir = resolve('public')) {
  writeFileSync(join(root, 'index.html'), html)
  await build({
    configFile: resolve('vite.config.ts'), root, publicDir,
    logLevel: 'silent', build: { write: false },
  })
}

// Created by AA-123.
test.each([
  ['a machine path', '<style>body { background: url(/Users/artist/background.webp) }</style>'],
  ['a local file', '<img src="file:///tmp/logo.png">'],
  ['a studio file', '<img src="/reference/handoff/art/logo.webp">'],
  ['an external host', '<script type="module">new Audio("https://media.example.invalid/win.ogg")</script>'],
  ['a remote image without an extension', '<img src="https://media.example.invalid/image/123">'],
  ['a host without a scheme', '<audio src="//media.example.invalid/win.m4a"></audio>'],
])('a release cannot depend on %s', async (_, html) => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'abyss-path-'))
  await expect(buildPage(folder.path, html)).rejects.toThrow('Unsupported release asset')
})

// Created by AA-123.
test.each([
  ['/assets/animation/coin_spin.json', '{"meta":{"image":"../studio/coin_spin.png"}}'],
  ['/assets/art/fonts/abyss_gold.fnt', 'page id=0 file="https://media.example.invalid/gold.png"'],
])('the image named by %s must ship beside it', async (url, source) => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'abyss-image-'))
  const publicDir = join(folder.path, 'public')
  cpSync('public', publicDir, { recursive: true })
  writeFileSync(join(publicDir, url), source)
  const html = `<link rel="preload" as="fetch" href="${url}">`
  await expect(buildPage(folder.path, html, publicDir)).rejects.toThrow('Expected companion image')
})

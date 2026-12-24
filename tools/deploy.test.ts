import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, mkdtempDisposableSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, vi } from 'vitest'
import { deploy, parseRequest, storeCandidate, type Delivery } from './deploy'
import { liveSettings, wranglerArgs } from './cloudflare'
import { releaseBuild } from './package-release'

const build = releaseBuild()

// Created by AA-138.
test('maintenance covers assets and only this exact build can open the game on its own domain', () => {
  for (const open of [false, true]) {
    using temp = mkdtempDisposableSync(join(tmpdir(), 'abyss-public-'))
    copyFileSync('tools/wrangler.jsonc', join(temp.path, 'wrangler.jsonc'))
    // Callback created by AA-138.
    expect(() => liveSettings(temp.path, build, { AA_OPEN_BUILD: 'different' })).toThrow('Wrong launch build')
    const state = liveSettings(temp.path, build, {
      AA_CUSTOM_DOMAIN: 'abyss.alivekiwi.com', AA_OPEN_BUILD: open ? build : undefined,
    })
    const config = JSON.parse(readFileSync(join(temp.path, 'production.jsonc'), 'utf8'))
    expect(config.assets.run_worker_first).toEqual(open ? ['/api/*', '/', '/index.html'] : true)
    expect(config.routes).toEqual([{ pattern: 'abyss.alivekiwi.com', custom_domain: true }])
    expect(state).toBe(open ? 'open' : 'maintenance')
  }
})

/** A small package with the real launcher keeps failure cases fast. Created by AA-134. */
function fixture(folder: string) {
  const dir = join(folder, 'verified')
  const name = 'abyss-aglow-' + build
  const root = join(folder, name)
  mkdirSync(join(root, 'client'), { recursive: true })
  copyFileSync('tools/start-practice.mjs', join(root, 'start.mjs'))
  copyFileSync('tools/wrangler.jsonc', join(root, 'wrangler.jsonc'))
  writeFileSync(join(root, 'worker.mjs'), 'export default {}')
  writeFileSync(join(root, 'client/index.html'), 'Practice')
  const files: Record<string, string> = {}
  for (const file of ['client/index.html', 'worker.mjs', 'start.mjs', 'wrangler.jsonc']) {
    files[file] = createHash('sha256').update(readFileSync(join(root, file))).digest('hex')
  }
  const version = { build, gameId: 'abyss-aglow', files }
  writeFileSync(join(root, 'version.json'), JSON.stringify(version))
  const archive = join(folder, name + '.tar.gz')
  /** Created by AA-134. */
  function pack() {
    execFileSync('tar', ['-czf', archive, '-C', folder, name])
    return createHash('sha256').update(readFileSync(archive)).digest('hex')
  }
  const sha256 = pack()
  const preview = { dir, build, sha256, target: 'preview' } as const
  const production = { ...preview, target: 'production', promote: true } as const
  const running = { preview: 'previous', production: 'previous' }
  // Callback created by AA-134.
  const activate = vi.fn((delivery: Delivery) => {
    const { target, root, candidate } = delivery
    expect(readFileSync(join(root, 'client/index.html'), 'utf8')).toBe('Practice')
    if (target !== 'local') running[target] = candidate.sha256
  })
  const provider = { activate, dryRun: vi.fn() }
  const evidence = vi.fn()
  return { dir, root, archive, version, pack, preview, production, running, provider, evidence }
}

// Created by AA-134.
test('a damaged archive cannot replace the running preview', () => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'abyss-deploy-'))
  const { dir, archive, preview, provider, running } = fixture(folder.path)
  storeCandidate(dir, build, archive)
  // Replace the read-only file to simulate a damaged transfer.
  writeFileSync(archive, 'damaged')
  renameSync(archive, join(dir, build, 'abyss-aglow-' + build + '.tar.gz'))
  // Callback created by AA-134.
  expect(() => deploy(preview, provider)).toThrow(/SHA-256/)
  expect(provider.activate).not.toHaveBeenCalled()
  expect(running.preview).toBe('previous')
})

// Created by AA-134.
test('the selected Git build and the build inside the package must both match', () => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'abyss-build-'))
  const { dir, root, archive, version, pack, preview, provider } = fixture(folder.path)
  // Callback created by AA-134.
  expect(() => deploy({ ...preview, build: 'badbeef' }, provider)).toThrow(/build/i)
  writeFileSync(join(root, 'version.json'), JSON.stringify({ ...version, build: 'badbeef' }))
  pack()
  // Callback created by AA-134.
  expect(() => storeCandidate(dir, build, archive)).toThrow(/build/i)
  expect(provider.activate).not.toHaveBeenCalled()
})

// Created by AA-134.
test.each(['worker.mjs', 'client/index.html', 'client/unlisted.txt'])('the package check catches changed or extra %s', file => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'abyss-check-'))
  const { dir, root, archive, pack } = fixture(folder.path)
  writeFileSync(join(root, file), 'changed')
  pack()
  // Callback created by AA-134.
  expect(() => storeCandidate(dir, build, archive)).toThrow(/file/i)
  expect(existsSync(join(dir, build))).toBe(false)
})

// Created by AA-134.
test.each(['missing', 'stale'])('production stays put when release evidence is %s', problem => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'abyss-evidence-'))
  const { dir, archive, preview, production, provider, running, evidence } = fixture(folder.path)
  storeCandidate(dir, build, archive)
  deploy(preview, provider)
  // Callback created by AA-134.
  evidence.mockImplementation(() => { throw new Error(problem + ' evidence') })
  // Callback created by AA-134.
  expect(() => deploy(production, provider, evidence)).toThrow(problem + ' evidence')
  expect(evidence).toHaveBeenCalledWith(build)
  expect(provider.activate).toHaveBeenCalledTimes(1)
  expect(running.production).toBe('previous')
})

// Created by AA-134.
test('a dry run, a local rehearsal and a failed preview cannot authorize promotion', () => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'abyss-preview-'))
  const { dir, archive, preview, production, provider, evidence, running } = fixture(folder.path)
  storeCandidate(dir, build, archive)
  deploy({ ...preview, dryRun: true }, provider)
  expect(provider.dryRun).toHaveBeenCalledOnce()
  expect(provider.activate).not.toHaveBeenCalled()
  deploy({ ...preview, target: 'local' }, provider)
  // Callback created by AA-134.
  provider.activate.mockImplementationOnce(() => { throw new Error('upload failed') })
  // Callback created by AA-134.
  expect(() => deploy(preview, provider)).toThrow('upload failed')
  // Callback created by AA-134.
  expect(() => deploy(production, provider, evidence)).toThrow(/preview/i)
  expect(running).toEqual({ preview: 'previous', production: 'previous' })
})

// Created by AA-134.
test('a new archive with the same build label and its own digest cannot replace a reviewed preview', () => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'abyss-promote-'))
  const { dir, root, version, archive, pack, preview, production, provider, evidence, running } = fixture(folder.path)
  storeCandidate(dir, build, archive)
  deploy(preview, provider)
  writeFileSync(join(root, 'version.json'), JSON.stringify(version, null, 2))
  const sha256 = pack()
  expect(sha256).not.toBe(preview.sha256)
  // Callback created by AA-134.
  expect(() => storeCandidate(dir, build, archive)).toThrow(/different/i)
  // Callback created by AA-134.
  expect(() => deploy({ ...production, sha256 }, provider, evidence)).toThrow(/SHA-256/)
  // Even a complete second candidate directory has no approval for these bytes.
  const other = join(folder.path, 'replacement')
  storeCandidate(other, build, archive)
  copyFileSync(join(dir, 'preview.json'), join(other, 'preview.json'))
  // Callback created by AA-134.
  expect(() => deploy({ ...production, dir: other, sha256 }, provider, evidence)).toThrow(/preview/i)
  expect(running.production).toBe('previous')
})

// Created by AA-134.
test('a repeat reuses the same bytes and production needs an explicit promotion', () => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'abyss-repeat-'))
  const { dir, archive, preview, production, provider, evidence, running } = fixture(folder.path)
  const candidate = storeCandidate(dir, build, archive)
  expect(storeCandidate(dir, build, archive)).toEqual(candidate)
  deploy(preview, provider)
  deploy(preview, provider)
  // Callback created by AA-134.
  expect(() => deploy({ ...production, promote: false }, provider, evidence)).toThrow(/promote/)
  expect(running.production).toBe('previous')
  deploy(production, provider, evidence)
  expect(evidence).toHaveBeenCalledWith(build)
  expect(running).toEqual({ preview: preview.sha256, production: preview.sha256 })
  for (const [delivery] of provider.activate.mock.calls) {
    expect(delivery.candidate).toEqual(candidate)
    expect(existsSync(delivery.root)).toBe(false)
  }
})

// Created by AA-134.
test('two activations cannot run together and a failure releases the deployment lock', () => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'abyss-writers-'))
  const { dir, archive, preview, provider, running } = fixture(folder.path)
  storeCandidate(dir, build, archive)
  // Callback created by AA-134.
  provider.activate.mockImplementationOnce(() => {
    // Callback created by AA-134.
    expect(() => deploy(preview, provider)).toThrow(/locked/)
    throw new Error('interrupted')
  })
  // Callback created by AA-134.
  expect(() => deploy(preview, provider)).toThrow('interrupted')
  expect(running.preview).toBe('previous')
  deploy(preview, provider)
  expect(running.preview).toBe(preview.sha256)
})

// Created by AA-134.
test('unknown options, misspelled dry runs and implicit promotions stop before activation', () => {
  const digest = 'a'.repeat(64)
  for (const args of [
    ['other', build, digest], ['preview', build, digest, '--dryrun'], ['local', build, digest, '--promote'],
    ['production', build, digest], ['preview', build, 'short'], ['preview', '../abc1234', digest],
  ]) {
    // Callback created by AA-134.
    expect(() => parseRequest(args)).toThrow()
  }
  expect(parseRequest(['production', build, digest, '--promote', '--dry-run']))
    .toMatchObject({ target: 'production', build, sha256: digest, promote: true, dryRun: true })
})

// Created by AA-134.
test('Wrangler keeps a loopback rehearsal, private preview and production separate', () => {
  const env = { PREVIEW_URL: 'https://preview.example', CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32) }
  const local = wranglerArgs('local', '/verified', false, {})
  expect(local).toContain('--local')
  expect(local[local.indexOf('--ip') + 1]).toBe('127.0.0.1')
  expect(local[local.indexOf('--persist-to') + 1]).toBe('/verified/local-state')
  const preview = wranglerArgs('preview', '/verified', true, env)
  const production = wranglerArgs('production', '/verified', false, env)
  expect(preview).toContain('--dry-run')
  expect(preview).toContain('AA_ORIGIN:https://preview.example')
  expect(preview[preview.indexOf('--name') + 1]).toBe('abyss-aglow-preview')
  expect(production[production.indexOf('--name') + 1]).toBe('abyss-aglow')
  expect(production).toContain('AA_ORIGIN:https://abyss.alivekiwi.com')
  for (const command of [local, preview, production]) {
    expect(command).toContain('--no-bundle')
    expect(command).not.toContain('--route')
    expect(command).not.toContain(env.CLOUDFLARE_ACCOUNT_ID)
  }
  for (const PREVIEW_URL of ['', 'http://preview.example', 'https://abyss.alivekiwi.com', 'https://preview.example/play']) {
    // Callback created by AA-134.
    expect(() => wranglerArgs('preview', '/verified', false, { ...env, PREVIEW_URL })).toThrow(/PREVIEW_URL/)
  }
})

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync, lstatSync, mkdirSync, mkdtempDisposableSync, readdirSync, readFileSync, renameSync, writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { cloudflare } from './cloudflare'
import { releaseBuild } from './package-release'
import { unpackPackage } from './package-smoke'

export const releaseDirectory = resolve(process.env.AA_RELEASE_DIR ?? 'releases/verified')

type Request = {
  dir: string
  target: 'local' | 'preview' | 'production'
  build: string
  sha256: string
  promote?: boolean
  dryRun?: boolean
}
type Candidate = { build: string, sha256: string, workerSha256: string, clientSha256: string }
export type Delivery = { target: Request['target'], root: string, candidate: Candidate }
type Provider = { scope?: string, activate(delivery: Delivery): void, dryRun(delivery: Delivery): void }

/** Created by AA-134. */
export function sha256(bytes: Buffer | string) {
  return createHash('sha256').update(bytes).digest('hex')
}

/** Created by AA-134. */
function checkBuild(build: string) {
  if (!/^[a-f0-9]{7,40}$/.test(build) || build !== releaseBuild()) throw new Error('Wrong game build')
}

/** Created by AA-134. */
export function requireFullHistory() {
  if (execFileSync('git', ['rev-parse', '--is-shallow-repository'], { encoding: 'utf8' }).trim() !== 'false') {
    throw new Error('Use a full Git clone to identify the game build')
  }
}

/** The launcher checks each listed file. Also reject unlisted assets, links and a different launcher. Created by AA-134. */
function inspect(root: string, build: string, digest: string): Candidate {
  if (basename(root) !== 'abyss-aglow-' + build) throw new Error('Wrong archive build')
  const manifest = new Set<string>()
  for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
    const info = lstatSync(join(root, file))
    if (info.isDirectory()) continue
    if (!info.isFile() || info.nlink !== 1) throw new Error('Unexpected file ' + file)
    if (file !== 'version.json') manifest.add(file)
  }
  const version = JSON.parse(readFileSync(join(root, 'version.json'), 'utf8'))
  if (version.build !== build || version.gameId !== 'abyss-aglow') throw new Error('Wrong build in version.json')
  const files: Record<string, string> = version.files
  if (manifest.size !== Object.keys(files).length) throw new Error('Unexpected file count')
  const client: [string, string][] = []
  for (const file of [...manifest].sort()) {
    if (!Object.hasOwn(files, file)) throw new Error('Unlisted file ' + file)
    if (file.startsWith('client/')) client.push([file, files[file]])
  }
  for (const file of ['start.mjs', 'wrangler.jsonc', 'worker.mjs', 'client/index.html']) {
    if (!manifest.has(file)) throw new Error('Missing file ' + file)
  }
  for (const [file, source] of [['start.mjs', 'tools/start-practice.mjs'], ['wrangler.jsonc', 'tools/wrangler.jsonc']]) {
    if (!readFileSync(join(root, file)).equals(readFileSync(source))) throw new Error('Unexpected file ' + file)
  }
  try {
    execFileSync(process.execPath, ['--permission', '--allow-fs-read=' + root, 'start.mjs', '--check'], {
      cwd: root, env: {}, stdio: 'pipe', timeout: 15_000,
    })
  } catch (cause) {
    throw new Error('Package file verification failed', { cause })
  }
  return { build, sha256: digest, workerSha256: files['worker.mjs'], clientSha256: sha256(JSON.stringify(client)) }
}

/** Created by AA-134. */
function sameCandidate(file: string, candidate: Candidate, scope?: string) {
  if (!existsSync(file)) return false
  const saved = JSON.parse(readFileSync(file, 'utf8'))
  return saved.scope === scope && saved.build === candidate.build && saved.sha256 === candidate.sha256
    && saved.workerSha256 === candidate.workerSha256 && saved.clientSha256 === candidate.clientSha256
}

/** Publish the tested bytes and their record together. Never overwrite a different candidate. Created by AA-134. */
export function storeCandidate(dir: string, build: string, archive: string) {
  checkBuild(build)
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  using stage = mkdtempDisposableSync(join(dir, '.prepare-'))
  const next = join(stage.path, build)
  const current = join(dir, build)
  mkdirSync(next)
  const filename = 'abyss-aglow-' + build + '.tar.gz'
  const bytes = readFileSync(archive)
  const source = join(next, filename)
  writeFileSync(source, bytes, { mode: 0o400 })
  using copy = unpackPackage(source)
  const candidate = inspect(copy.root, build, sha256(bytes))
  if (existsSync(current)) {
    if (!sameCandidate(join(current, 'candidate.json'), candidate)
      || sha256(readFileSync(join(current, filename))) !== candidate.sha256) {
      throw new Error('A different archive already exists for this build')
    }
    return candidate
  }
  writeFileSync(join(next, 'candidate.json'), JSON.stringify(candidate, null, 2) + '\n', { mode: 0o400 })
  renameSync(next, current)
  return candidate
}

/** Created by AA-134. */
function requireEvidence(build: string) {
  execFileSync('npm', ['run', 'check:release', '--', build], { stdio: 'inherit' })
  if (execFileSync('git', ['status', '--porcelain']).length) throw new Error('Promote from a clean checkout')
}

/** Created by AA-134. */
export function deploy(request: Request, provider: Provider, check = requireEvidence) {
  const { dir, build, target } = request
  checkBuild(build)
  const folder = join(dir, build)
  const filename = 'abyss-aglow-' + build + '.tar.gz'
  const bytes = readFileSync(join(folder, filename))
  if (sha256(bytes) !== request.sha256) throw new Error('Archive SHA-256 mismatch')
  // Extract a snapshot of exactly the bytes just checked, even if the source path changes.
  using stage = mkdtempDisposableSync(join(tmpdir(), 'abyss-verify-'))
  const source = join(stage.path, filename)
  writeFileSync(source, bytes)
  using copy = unpackPackage(source)
  const candidate = inspect(copy.root, build, request.sha256)
  if (!sameCandidate(join(folder, 'candidate.json'), candidate)) throw new Error('Candidate SHA-256 mismatch')
  const delivery = { root: copy.root, candidate, target }
  const receipt = join(dir, 'preview.json')
  // Hold the lock through activation. Closing the connection releases it even after a crash.
  using lock = new DatabaseSync(request.dryRun ? ':memory:' : join(dir, 'deploy.sqlite'))
  lock.exec('BEGIN IMMEDIATE')
  if (target === 'production') {
    if (!request.promote) throw new Error('Production requires --promote')
    check(build)
    if (!sameCandidate(receipt, candidate, provider.scope)) throw new Error('No matching successful preview')
  }
  if (request.dryRun) return provider.dryRun(delivery)
  provider.activate(delivery)
  if (target === 'preview') {
    using pending = mkdtempDisposableSync(join(dir, '.preview-'))
    const file = join(pending.path, 'preview.json')
    writeFileSync(file, JSON.stringify({ ...candidate, scope: provider.scope }, null, 2) + '\n')
    renameSync(file, receipt)
  }
}

/** Created by AA-134. */
export function parseRequest(args: string[]): Request {
  const [target, build, digest, ...flags] = args
  const promote = flags.includes('--promote')
  const dryRun = flags.includes('--dry-run')
  if ((target !== 'local' && target !== 'preview' && target !== 'production')
    || !/^[a-f0-9]{7,40}$/.test(build) || !/^[a-f0-9]{64}$/.test(digest)
    || flags.length !== Number(promote) + Number(dryRun)
    || promote !== (target === 'production') || (target === 'local' && dryRun)) {
    throw new Error('Usage: npm run deploy:release -- <local|preview|production> <build> <sha256> [--promote] [--dry-run]')
  }
  return { target, build, sha256: digest, promote, dryRun, dir: releaseDirectory }
}

if (import.meta.main) {
  try {
    const request = parseRequest(process.argv.slice(2))
    requireFullHistory()
    deploy(request, cloudflare(request.dir))
    console.log(`${request.target} ${request.dryRun ? 'dry run' : 'completed'} · ${request.build} · ${request.sha256}`)
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Deployment failed')
    process.exitCode = 1
  }
}

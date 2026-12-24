import { execFileSync } from 'node:child_process'
import { mkdtempDisposableSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { releaseDirectory, requireFullHistory, sha256, storeCandidate } from './deploy'
import { releaseBuild } from './package-release'

/** Build the checked-out revision in isolation, including any later documentation commits. Created by AA-134. */
function prepareRelease() {
  requireFullHistory()
  const build = releaseBuild()
  const revision = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  using temp = mkdtempDisposableSync(join(tmpdir(), 'abyss-candidate-'))
  const cwd = join(temp.path, 'source')
  execFileSync('git', ['clone', '--quiet', '--no-hardlinks', '--no-checkout', '.', cwd])
  execFileSync('git', ['checkout', '--quiet', '--detach', revision], { cwd })
  const archive = join(cwd, 'releases', 'abyss-aglow-' + build + '.tar.gz')
  const env = { ...process.env }
  for (const name of Object.keys(env)) {
    if (/^(CLOUDFLARE_|CF_|WRANGLER_|AA_)/.test(name)) delete env[name]
  }
  /** Created by AA-134. */
  function npm(...args: string[]) {
    execFileSync('npm', args, { cwd, env, stdio: 'inherit' })
  }
  npm('ci')
  npm('run', 'check')
  npm('run', 'package:release')
  const digest = sha256(readFileSync(archive))
  env.AA_PACKAGE = archive
  npm('run', 'smoke:release')
  if (sha256(readFileSync(archive)) !== digest) throw new Error('Archive changed during smoke tests')
  if (execFileSync('git', ['status', '--porcelain'], { cwd }).length) throw new Error('Build changed the checkout')
  const candidate = storeCandidate(releaseDirectory, build, archive)
  console.log('Candidate ' + JSON.stringify(candidate, null, 2))
}

if (import.meta.main) prepareRelease()

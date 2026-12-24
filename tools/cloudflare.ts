import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import type { Delivery } from './deploy'

const publicOrigin = 'https://abyss.alivekiwi.com'

/** Created by AA-134. */
export function wranglerArgs(target: Delivery['target'], dir: string, dryRun: boolean, env: NodeJS.ProcessEnv) {
  const common = ['--config', 'wrangler.jsonc', '--no-bundle']
  if (target === 'local') {
    return [
      'dev', ...common, '--local', '--ip', '127.0.0.1', '--port', '19134', '--local-protocol', 'https',
      '--var', 'AA_ORIGIN:https://127.0.0.1:19134', '--persist-to', join(dir, 'local-state'),
      '--show-interactive-dev-session=false',
    ]
  }
  const preview = env.PREVIEW_URL
  if (!preview?.startsWith('https://') || URL.parse(preview)?.origin !== preview || preview === publicOrigin) {
    throw new Error('PREVIEW_URL must be a separate HTTPS origin')
  }
  if (!dryRun && !/^[0-9a-f]{32}$/.test(env.CLOUDFLARE_ACCOUNT_ID ?? '')) {
    throw new Error('Select the intended Cloudflare account with CLOUDFLARE_ACCOUNT_ID')
  }
  return [
    'deploy', ...common, '--name', target === 'preview' ? 'abyss-aglow-preview' : 'abyss-aglow',
    '--var', 'AA_ORIGIN:' + (target === 'preview' ? preview : publicOrigin),
    ...(dryRun ? ['--dry-run'] : []),
  ]
}

/** Wrangler receives only verified files. The package never chooses a hostname or deployment command. Created by AA-134. */
export function cloudflare(dir: string) {
  const scope = createHash('sha256').update(JSON.stringify([
    process.env.CLOUDFLARE_ACCOUNT_ID, process.env.PREVIEW_URL,
  ])).digest('hex')
  /** Created by AA-134. */
  function run({ root, candidate, target }: Delivery, dryRun: boolean) {
    const args = wranglerArgs(target, dir, dryRun, process.env)
    if (target !== 'local') args.push('--tag', candidate.build, '--message', 'Archive SHA-256 ' + candidate.sha256)
    console.log('Verified ' + JSON.stringify(candidate))
    if (target !== 'local') return execFileSync('wrangler', args, { cwd: root, stdio: 'inherit' })
    // Ctrl+C goes to the whole terminal group. Let the caller dispose the package and lock.
    /** Created by AA-134. */
    function onInterrupt() { process.exitCode = 130 }
    process.on('SIGINT', onInterrupt)
    try {
      const result = spawnSync('wrangler', args, { cwd: root, stdio: 'inherit' })
      if (result.error) throw result.error
      if (result.status !== 0 && result.status !== 130 && result.signal !== 'SIGINT') {
        throw new Error('Local preview stopped unexpectedly')
      }
    } finally {
      process.off('SIGINT', onInterrupt)
    }
  }
  return {
    scope,
    /** Created by AA-134. */
    activate(delivery: Delivery) { run(delivery, false) },
    /** Created by AA-134. */
    dryRun(delivery: Delivery) { run(delivery, true) },
  }
}

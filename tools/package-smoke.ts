import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempDisposableSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'

/** Created by AA-126. */
export function unpackPackage(archive: string) {
  using cleanup = new DisposableStack()
  const folder = cleanup.use(mkdtempDisposableSync(join(tmpdir(), 'abyss-package-')))
  execFileSync('tar', ['-xzf', archive, '-C', folder.path])
  const names = readdirSync(folder.path)
  if (names.length !== 1 || !/^abyss-aglow-[a-f0-9]{7,40}$/.test(names[0])) throw new Error('Unexpected archive root')
  const resources = cleanup.move()
  return {
    root: join(folder.path, names[0]),
    /** Created by AA-126. */
    [Symbol.dispose]() { resources.dispose() },
  }
}

/** Only the unpacked directory is visible to the service. Created by AA-126. */
export async function startPackage(root: string) {
  await using cleanup = new AsyncDisposableStack()
  const service = spawn(process.execPath, [
    '--permission', '--allow-net', '--allow-fs-read=' + root, '--allow-fs-write=' + root, 'start.mjs',
  ], { cwd: root, env: { PORT: '0' } })
  // Callback created by AA-126.
  cleanup.defer(async () => {
    if (service.kill()) await once(service, 'close')
  })
  let errors = ''
  // Callback created by AA-126.
  service.stderr.on('data', chunk => { errors += chunk })
  const lines = createInterface({ input: service.stdout })
  const first = await lines[Symbol.asyncIterator]().next()
  const origin = String(first.value).match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
  if (!origin) throw new Error('No practice URL. ' + errors)
  const resources = cleanup.move()
  return {
    origin,
    /** Created by AA-126. */
    [Symbol.asyncDispose]() { return resources.disposeAsync() },
  }
}

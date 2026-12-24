import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempDisposableSync, readdirSync } from 'node:fs'
import { createServer } from 'node:net'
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

/** Let the OS pick an unused loopback port for the private package. Created by AA-133. */
async function testPort() {
  await using socket = createServer()
  socket.listen(0, '127.0.0.1')
  await once(socket, 'listening')
  const address = socket.address()
  if (!address || typeof address === 'string') throw new Error('Expected a private port')
  return String(address.port)
}

/** Created by AA-126. Modified by AA-133. */
export async function startPackage(root: string, dataDir?: string) {
  await using cleanup = new AsyncDisposableStack()
  const hosted = dataDir ? {
    AA_HOST: '127.0.0.1', PORT: await testPort(), AA_ORIGIN: 'https://abyss.example', AA_DATA_DIR: dataDir,
  } : undefined
  const service = spawn(process.execPath, [
    '--permission', '--allow-net', '--allow-fs-read=' + root, '--allow-fs-write=' + (dataDir ?? root),
    ...(dataDir ? ['--allow-fs-read=' + dataDir] : []),
    'start.mjs', ...(hosted ? ['--hosted'] : []),
  ], { cwd: root, env: hosted ?? { PORT: '0' } })
  // Callback created by AA-126. Modified by AA-133.
  cleanup.defer(async () => {
    if (!service.kill()) return
    const [code] = await once(service, 'close')
    if (code !== 0) throw new Error('Package did not shut down cleanly')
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

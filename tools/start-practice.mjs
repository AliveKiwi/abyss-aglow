import { createHash } from 'node:crypto'
import { accessSync, constants, lstatSync, mkdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { extname, isAbsolute, join, relative, sep } from 'node:path'

const root = import.meta.dirname
const version = JSON.parse(readFileSync(join(root, 'version.json'), 'utf8'))
const types = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.webp': 'image/webp', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4',
  '.fnt': 'text/plain', '.txt': 'text/plain',
}

// Check every file, including art and sounds that one ordinary spin would miss.
const client = new Map()
for (const [file, expected] of Object.entries(version.files)) {
  const bytes = readFileSync(join(root, file))
  if (createHash('sha256').update(bytes).digest('hex') !== expected) throw new Error('Changed file: ' + file)
  if (file.startsWith('client/')) client.set(file.slice('client'.length), bytes)
}

/** A writable parent would also grant write access to its children. Created by AA-133. */
function contains(parent, child) {
  const path = relative(parent, child)
  return !isAbsolute(path) && path !== '..' && !path.startsWith('..' + sep)
}

/** Created by AA-133. */
function hostedSettings({ AA_HOST: host, PORT, AA_ORIGIN: origin, AA_DATA_DIR: dir }) {
  if (host !== '127.0.0.1') throw new Error('AA_HOST must be 127.0.0.1')
  if (!/^[1-9]\d{0,4}$/.test(PORT) || Number(PORT) > 65535) throw new Error('Invalid PORT')
  if (!origin?.startsWith('https://') || URL.parse(origin)?.origin !== origin) throw new Error('Invalid AA_ORIGIN')
  if (!dir || !isAbsolute(dir)) throw new Error('AA_DATA_DIR must be absolute')
  const data = realpathSync(dir)
  if (!statSync(data).isDirectory() || contains(root, data) || contains(data, root)) {
    throw new Error('AA_DATA_DIR must be a separate directory')
  }
  accessSync(data, constants.W_OK | constants.X_OK)
  const database = join(data, 'abyss-aglow.sqlite')
  for (const suffix of ['', '-shm', '-wal', '-journal']) {
    const file = database + suffix
    const info = lstatSync(file, { throwIfNoEntry: false })
    if (!info) continue
    if (!info.isFile() || info.nlink !== 1) throw new Error('Expected a private SQLite file')
    accessSync(file, constants.R_OK | constants.W_OK)
  }
  return { host, port: Number(PORT), origin, database }
}

const flags = process.argv.slice(2)
for (const flag of flags) {
  if (flag !== '--check' && flag !== '--hosted') throw new Error('Expected --hosted or --check')
}
const hosted = flags.includes('--hosted') ? hostedSettings(process.env) : undefined
if (flags.includes('--check')) {
  console.log('Verified practice build ' + version.build)
} else {
  const { createPracticeServer } = await import('./server.mjs')
  if (hosted) process.umask(0o077)
  else mkdirSync(join(root, 'saves'), { recursive: true })
  const database = hosted?.database ?? join(root, 'saves/abyss-aglow.sqlite')
  // Callback created by AA-126. Modified by AA-133.
  const server = createPracticeServer(database, hosted?.origin, (request, response) => {
    const path = request.url === '/' ? '/index.html' : request.url
    const data = client.get(path)
    if (request.method !== 'GET' || !data) {
      response.writeHead(404).end()
      return
    }
    response.writeHead(200, { 'Content-Type': types[extname(path)], 'Content-Length': data.length })
    response.end(data)
  })
  for (const signal of ['SIGTERM', 'SIGINT']) {
    // Callback created by AA-133.
    process.once(signal, () => server.close())
  }
  const host = hosted?.host ?? '127.0.0.1'
  // Callback created by AA-126. Modified by AA-133.
  server.listen(hosted?.port ?? Number(process.env.PORT ?? 3000), host, () => {
    console.log(`Abyss Aglow ${version.build} · Practice · http://${host}:${server.address().port}`)
  })
}

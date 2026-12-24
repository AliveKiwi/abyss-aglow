import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'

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

if (process.argv[2] === '--check') {
  console.log('Verified practice build ' + version.build)
} else {
  const { createPracticeServer } = await import('./server.mjs')
  mkdirSync(join(root, 'saves'), { recursive: true })
  const api = createPracticeServer(join(root, 'saves/abyss-aglow.sqlite'))
  // Callback created by AA-126.
  const server = createServer((request, response) => {
    if (request.url.startsWith('/api/')) {
      request.url = request.url.slice('/api'.length)
      api.emit('request', request, response)
      return
    }
    const path = request.url === '/' ? '/index.html' : request.url
    const data = client.get(path)
    if (request.method !== 'GET' || !data) {
      response.writeHead(404).end()
      return
    }
    response.writeHead(200, { 'Content-Type': types[extname(path)], 'Content-Length': data.length })
    response.end(data)
  })
  // Callback created by AA-126.
  server.listen(Number(process.env.PORT ?? 3000), '127.0.0.1', () => {
    console.log(`Abyss Aglow ${version.build} · Practice · http://127.0.0.1:${server.address().port}`)
  })
}

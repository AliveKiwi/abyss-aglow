import { execFileSync, spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { get } from 'node:https'
import type { TLSSocket } from 'node:tls'

type Signal = 'page' | 'API' | 'TLS' | 'storage' | 'telemetry' | 'server errors'
export type State = Partial<Record<Signal, number>>
type Reading = { page: boolean, health: boolean, days?: number, bytes?: number, errors?: number, sampled?: boolean }
type Storage = { max: { storedBytes: number } }
const day = 86_400_000
const preview = 'https://127.0.0.1:19135'
const live = 'https://abyss.alivekiwi.com'

/** Created by AA-137. */
export function healthy(route: string, status: number, body: string, cookie: boolean) {
  if (status !== 200 || cookie) return false
  if (route === '/') return body.includes('id="spin"') && body.includes('id="balance-amount"')
  try {
    const data = JSON.parse(body)
    return data?.ok === true && Object.keys(data).length === 1
  } catch { return false }
}

/** Sum the high water mark per SQLite namespace. No samples means unknown. Created by AA-137. */
export function storageLevel(rows: Storage[]) {
  if (!rows.length || rows.length >= 1000) return
  let used = 0
  for (const row of rows) {
    if (!Number.isSafeInteger(row.max.storedBytes) || row.max.storedBytes < 0) return
    used += row.max.storedBytes
  }
  return used
}

/** Created by AA-137. */
export function evaluate(state: State, reading: Reading) {
  const changes: string[] = []
  /** Created by AA-137. */
  function signal(key: Signal, bad: boolean, threshold = 1) {
    const old = state[key] ?? 0
    const next = bad ? old + 1 : 0
    state[key] = next
    if (next === threshold) changes.push('Alert · ' + key)
    if (old >= threshold && !bad) changes.push('Recovered · ' + key)
  }
  signal('page', !reading.page, 2)
  signal('API', !reading.health, 2)
  if (reading.days !== undefined) signal('TLS', reading.days <= 14)
  if (reading.bytes !== undefined) signal('storage', reading.bytes >= 4_000_000_000)
  if (reading.errors !== undefined) signal('server errors', reading.errors >= 3)
  if (reading.sampled) signal('telemetry', reading.bytes === undefined || reading.errors === undefined, 2)
  return changes
}

/** Created by AA-137. */
async function probe(origin: string, route: string) {
  const start = Date.now()
  const ca = origin === preview ? readFileSync('releases/preview-tls/cert.pem') : undefined
  // Callback created by AA-137.
  return new Promise<{ route: string, status: number, ms: number, ok: boolean, days?: number }>(resolve => {
    /** Created by AA-137. */
    function finish(status = 0, ok = false, days?: number) {
      resolve({ route, status, ms: Date.now() - start, ok, days })
    }
    // Callback created by AA-137.
    const request = get(origin + route, { ca, agent: false, signal: AbortSignal.timeout(12_000) }, response => {
      const expiry = (response.socket as TLSSocket).getPeerCertificate().valid_to
      const days = ca ? undefined : Math.floor((Date.parse(expiry) - Date.now()) / day)
      let body = ''
      // Callback created by AA-137.
      response.setEncoding('utf8').on('data', chunk => {
        if (body.length < 131072) body += chunk
      })
      // Callback created by AA-137.
      response.on('error', () => finish())
      // Callback created by AA-137.
      response.on('end', () => {
        const status = response.statusCode ?? 0
        finish(status, healthy(route, status, body, !!response.headers['set-cookie']), days)
      })
    })
    // Callback created by AA-137.
    request.on('error', () => finish())
  })
}

/** Only account totals and response classes leave this function. Created by AA-137. */
async function usage(account: string) {
  if (!/^[0-9a-f]{32}$/.test(account)) throw Error('Choose the game account')
  const auth = JSON.parse(execFileSync('node_modules/.bin/wrangler', ['auth', 'token', '--json'], {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 20_000,
  }))
  const token = auth.token ?? auth.oauth_token ?? auth.oauthToken
  const from = new Date(Date.now() - day).toISOString()
  const recent = new Date(Date.now() - 15 * 60_000).toISOString()
  const query = `query { viewer { accounts(filter: {accountTag: "${account}"}) {
    sizes: durableObjectsSqlStorageGroups(limit:1000,filter:{datetime_geq:"${from}"}) {
      dimensions {namespaceId} max {storedBytes}
    }
    runs: workersInvocationsAdaptive(limit:100,filter:{datetime_geq:"${recent}",scriptName:"abyss-aglow"}) {
      sum {errors}
    }
  } } }`
  const result = await fetch('https://api.cloudflare.com/client/v4/graphql', {
    method: 'POST', signal: AbortSignal.timeout(12_000),
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify({ query }),
  })
  const stats = (await result.json()).data?.viewer?.accounts?.[0]
  if (!stats) return {}
  let errors = 0
  for (const run of stats.runs) errors += run.sum.errors
  return { bytes: storageLevel(stats.sizes), errors }
}

/** Created by AA-137. */
async function main() {
  const [target, build, flag] = process.argv.slice(2)
  if (!['preview', 'production'].includes(target) || !/^[a-f0-9]{7,40}$/.test(build) ||
      (flag && !(target === 'preview' && flag === '--storage-drill'))) throw Error('Choose target and build')
  const drill = flag === '--storage-drill'
  const origin = target === 'preview' ? preview : live
  const folder = 'releases/monitor/' + target + (drill ? '-drill' : '')
  mkdirSync(folder, { recursive: true, mode: 0o700 })
  const path = folder + '/state.json'
  const state: State = !drill && existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {}
  const [page, api] = await Promise.all([probe(origin, '/'), probe(origin, '/api/health')])
  const reading: Reading = { page: page.ok, health: api.ok, days: api.days ?? page.days }
  if (drill) reading.bytes = 4e9
  else if (target === 'production') {
    reading.sampled = true
    try { Object.assign(reading, await usage(process.env.CLOUDFLARE_ACCOUNT_ID ?? '')) } catch { /* Unknown. */ }
  }
  const time = new Date().toISOString()
  const changes = evaluate(state, reading)
  const notices: number[] = []
  if (changes.length) {
    const change = changes.join(' · ')
    const title = 'Abyss Aglow · ' + (target === 'preview' ? 'private drill' : build)
    const result = spawnSync('notify-send', [title, change], { timeout: 5000, stdio: 'ignore' })
    if (result.status === 0) notices.push(0)
    else {
      // Minimal Linux sessions may have no desktop notification daemon.
      const fallback = spawnSync('zenity', ['--info', '--timeout=8', '--title', title, '--text', change], {
        timeout: 12_000, stdio: 'ignore',
      })
      notices.push(fallback.status ?? -1)
    }
  }
  const entry = JSON.stringify({ time, build, page, api, reading, changes, notices, drill })
  console.log(entry)
  appendFileSync(folder + '/' + time.slice(0, 10) + '.jsonl', entry + '\n', { mode: 0o600 })
  writeFileSync(path + '.tmp', JSON.stringify(state), { mode: 0o600 })
  renameSync(path + '.tmp', path)
  for (const file of readdirSync(folder)) {
    if (/^\d{4}-\d\d-\d\d\.jsonl$/.test(file) && Date.parse(file.slice(0, 10)) < Date.now() - 14 * day) {
      unlinkSync(folder + '/' + file)
    }
  }
  if (!page.ok || !api.ok) process.exitCode = 1
}

if (import.meta.main) await main()

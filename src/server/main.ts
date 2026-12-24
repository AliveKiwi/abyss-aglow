import { mkdirSync } from 'node:fs'
import type { RequestListener } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { serverAddress } from './address'
import { createGameServer } from './http/server'
import { createSqliteSessionStore } from './storage/sqlite'

/** Created by AA-123. Modified by AA-133. */
export function createPracticeServer(databasePath: string, origin?: string, serveFile?: RequestListener) {
  const db = new DatabaseSync(databasePath)
  const server = createGameServer(createSqliteSessionStore(db), undefined, origin ? { origin } : 'local', serveFile)
  // Callback created by AA-043.
  server.once('close', () => db.close())
  return server
}

if (import.meta.main) {
  mkdirSync('saves', { recursive: true })
  createPracticeServer('saves/abyss-aglow.sqlite').listen(serverAddress)
}

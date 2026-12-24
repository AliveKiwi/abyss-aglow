import { mkdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { serverAddress } from './address'
import { createGameServer } from './http/server'
import { createSqliteSessionStore } from './storage/sqlite'

/** Created by AA-123. */
export function createPracticeServer(databasePath: string) {
  const db = new DatabaseSync(databasePath)
  const server = createGameServer(createSqliteSessionStore(db))
  // Callback created by AA-043.
  server.once('close', () => db.close())
  return server
}

if (import.meta.main) {
  mkdirSync('saves', { recursive: true })
  createPracticeServer('saves/abyss-aglow.sqlite').listen(serverAddress)
}

import { mkdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { serverAddress } from './address'
import { createGameServer } from './http/server'
import { createSqliteSessionStore } from './storage/sqlite'

mkdirSync('saves', { recursive: true })
const db = new DatabaseSync('saves/abyss-aglow.sqlite')
const server = createGameServer(createSqliteSessionStore(db))
// Callback created by AA-043.
server.once('close', () => db.close())
server.listen(serverAddress)

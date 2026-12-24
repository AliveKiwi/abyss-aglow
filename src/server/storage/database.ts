import type { DurableObjectStorage } from '@cloudflare/workers-types'

type Value = string | number | null
type Row = Record<string, unknown>

/** The subset of Node's DatabaseSync used by the game. */
export interface SqliteDatabase {
  exec(sql: string): void
  prepare(sql: string): {
    get(...args: Value[]): Row | undefined
    all(...args: Value[]): Row[]
  }
  readonly isTransaction?: boolean
  transactionSync?(write: () => void): void
}

/** Cloudflare binds positional parameters when executing the statement. Created by AA-133. */
export function durableDatabase(storage: DurableObjectStorage): SqliteDatabase {
  return {
    /** Created by AA-133. */
    exec(sql) { storage.sql.exec(sql) },
    /** Created by AA-133. */
    prepare(sql) {
      return {
        /** Created by AA-133. */
        get(...args) { return storage.sql.exec(sql, ...args).toArray()[0] },
        /** Created by AA-133. */
        all(...args) { return storage.sql.exec(sql, ...args).toArray() },
      }
    },
    /** Created by AA-133. */
    transactionSync(write) { storage.transactionSync(write) },
  }
}

/** Each runtime supplies the commit and rollback boundary for one game action. Created by AA-133. */
export function atomic(db: SqliteDatabase, write: () => void) {
  if (db.transactionSync) return db.transactionSync(write)
  db.exec('BEGIN IMMEDIATE')
  try {
    write()
    db.exec('COMMIT')
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK')
    throw error
  }
}

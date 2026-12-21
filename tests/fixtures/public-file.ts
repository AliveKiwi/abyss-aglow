import { lstatSync } from 'node:fs'

/** Created by AA-049. */
export function hasPublicFile(url: string) {
  const file = lstatSync(`public${url}`, { throwIfNoEntry: false })
  return file !== undefined && file.isFile() && file.size > 0
}

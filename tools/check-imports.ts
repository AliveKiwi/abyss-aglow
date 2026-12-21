import { isBuiltin } from 'node:module'
import { dirname, relative, resolve, sep, win32 } from 'node:path'
import { isStringLiteralLikeNode } from 'typescript/unstable/ast'
import { API } from 'typescript/unstable/sync'

const allowedLayers: Record<string, string[]> = {
  client: ['client', 'protocol', 'game-data'],
  server: ['server', 'rules', 'protocol', 'game-data'],
  rules: ['rules', 'protocol', 'game-data'],
  protocol: ['protocol', 'game-data'],
  'game-data': ['game-data'],
}

/** Created by AA-005. */
function projectPath(path: string) {
  return relative('.', path).split(sep).join('/')
}

/** Created by AA-005. Modified by AA-029. */
export function allowedImport(file: string, specifier: string) {
  const layer = file.split('/')[1]
  const isTest = file.endsWith('.test.ts')
  if (specifier.startsWith('.')) {
    const target = projectPath(resolve(dirname(file), specifier))
    if (!isTest && target.replace(/\.[jt]s$/, '') === 'src/server/http/forced-stops') return false
    if (isTest && target.startsWith('tests/fixtures/')) return true
    const [root, destination] = target.split('/')
    return root === 'src' && Boolean(allowedLayers[layer]?.includes(destination))
  }

  if (win32.isAbsolute(specifier) || /^(file:|src\/|reference\/)/.test(specifier)) return false
  if (isTest && specifier === 'vitest') return true
  if (layer === 'client') return !isBuiltin(specifier)
  return layer === 'server'
}

/** Created by AA-005. */
export function sourceImports() {
  const api = new API()
  try {
    const snapshot = api.updateSnapshot({ openProjects: [resolve('tsconfig.json')] })
    const { program } = snapshot.getProjects()[0]
    const imports: { file: string; specifier: string }[] = []
    for (const path of program.getSourceFileNames()) {
      const file = projectPath(path)
      if (!file.startsWith('src/')) continue
      for (const node of program.getSourceFile(path)!.imports) {
        if (isStringLiteralLikeNode(node)) imports.push({ file, specifier: node.text })
      }
    }
    return imports
  } finally {
    api.close()
  }
}

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  copyFileSync, mkdirSync, mkdtempDisposableSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build } from 'vite'
import strings from '../src/client/data/strings.en.json' with { type: 'json' }
import { practiceSession } from '../src/client/session/load'
import math from '../src/game-data/abyss-aglow.math.json' with { type: 'json' }

/** Created by AA-126. */
function digest(file: string) {
  return createHash('sha256').update(readFileSync(file)).digest('hex')
}

/** Created by AA-126. Modified by AA-133. */
async function packageRelease(id: string, output: string) {
  if (!/^[a-f0-9]{7,40}$/.test(id)) throw new Error('Expected a Git build ID')
  using temp = mkdtempDisposableSync(join(tmpdir(), 'abyss-build-'))
  const name = 'abyss-aglow-' + id
  const root = join(temp.path, name)
  await build({
    logLevel: 'silent',
    plugins: [{
      name: 'practice-label',
      /** Created by AA-126. */
      transformIndexHtml() {
        return [
          { tag: 'aside', attrs: { id: 'practice' }, children: strings.ui.practice, injectTo: 'body' },
          { tag: 'link', attrs: { rel: 'icon', href: '/assets/art/ui/icons/icon_spin.png' }, injectTo: 'head' },
        ]
      },
    }],
    build: { outDir: join(root, 'client'), license: { fileName: 'licenses.md' } },
  })
  renameSync(join(root, 'client/licenses.md'), join(root, 'licenses.md'))
  for (const [entry, file] of [['main', 'server.mjs'], ['worker', 'worker.mjs']]) {
    await build({
      configFile: false, publicDir: false, logLevel: 'silent',
      ssr: { noExternal: true },
      build: {
        ssr: 'src/server/' + entry + '.ts', outDir: root, emptyOutDir: false,
        rolldownOptions: { external: ['cloudflare:workers'], output: { entryFileNames: file } },
      },
    })
  }

  mkdirSync(join(root, 'game-data'))
  copyFileSync('src/game-data/abyss-aglow.math.json', join(root, 'game-data/abyss-aglow.math.json'))
  copyFileSync('tools/start-practice.mjs', join(root, 'start.mjs'))
  copyFileSync('tools/wrangler.jsonc', join(root, 'wrangler.jsonc'))
  writeFileSync(join(root, 'README.md'), `# Abyss Aglow · ${strings.ui.practice}

Build ${id} · client ${practiceSession.clientVersion} · math ${math.game.mathVersion}

Use Node.js 26. Open a terminal in this folder and run **node start.mjs**.
Open the printed local address in a browser. Press Ctrl+C in the terminal to stop.
The default address is http://127.0.0.1:3000. Set PORT to use a different port.
To play from Chrome on a connected Android phone, enable USB debugging,
authorize this computer and run **adb reverse tcp:3000 tcp:3000**.
Open the same address on the phone. Remove the temporary forwarding with
**adb reverse --remove tcp:3000** when finished.

The game uses simulated credits with no cash value. Play in one tab at a time.
The server keeps your practice session in saves/ beside this file.
Run **node start.mjs --check** to verify the files without starting a session.

For a private hosted rehearsal, use **node start.mjs --hosted --check** first.
Set AA_HOST=127.0.0.1, PORT (1–65535), AA_ORIGIN (the exact HTTPS origin)
and AA_DATA_DIR (absolute path to a separate private writable directory).
Start with **node start.mjs --hosted** behind the local HTTPS proxy.
Stop the old process before reusing its save directory. Keep the release read-only.

The Cloudflare Worker needs AA_ORIGIN and the SAVES binding in wrangler.jsonc.
Only client/ is public. Keep the same GameSave namespace for each update.

See [browser dependency licenses](licenses.md) and the [font license](client/assets/art/fonts/OFL.txt).
`)
  const files: Record<string, string> = {}
  for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' }).sort()) {
    const path = join(root, file)
    if (statSync(path).isFile()) files[file] = digest(path)
  }
  const version = {
    build: id, gameId: math.game.id, clientVersion: practiceSession.clientVersion,
    mathVersion: math.game.mathVersion, lockfileSha256: digest('package-lock.json'), files,
  }
  writeFileSync(join(root, 'version.json'), JSON.stringify(version, null, 2) + '\n')
  mkdirSync(output, { recursive: true })
  const archive = resolve(output, name + '.tar.gz')
  // File times, ownership and directory enumeration must not identify the build machine.
  execFileSync('tar', [
    '--format=ustar', '--sort=name', '--mtime=@0', '--owner=0', '--group=0', '--numeric-owner',
    '--mode=u=rwX,go=rX', '-czf', archive, '-C', temp.path, name,
  ])
  console.log(archive)
}

/** Use the same candidate as the release check, even after a documentation commit. Created by AA-126. */
export function releaseBuild() {
  return execFileSync('git', [
    'log', '-1', '--first-parent', '--format=%h', '--', '.', ':(exclude)docs/**', ':(exclude)README.md',
  ], { encoding: 'utf8' }).trim()
}

/** Created by AA-126. */
function packageCommittedBuild() {
  const id = releaseBuild()
  using source = mkdtempDisposableSync(join(tmpdir(), 'abyss-source-'))
  const cwd = source.path
  const tar = join(cwd, 'source.tar')
  execFileSync('git', [
    'archive', '-o', tar, id, 'package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.ts',
    'index.html', 'src', 'public', 'tools',
  ])
  execFileSync('tar', ['-xf', tar, '-C', cwd])
  execFileSync('npm', ['ci', '--include=dev', '--no-audit', '--no-fund'], { cwd, stdio: 'inherit' })
  execFileSync(process.execPath, [
    '--import', 'tsx', 'tools/package-release.ts', id, resolve('releases'),
  ], { cwd, stdio: 'inherit', env: { ...process.env, NODE_ENV: 'production' } })
}

if (import.meta.main) {
  if (process.argv.length === 2) packageCommittedBuild()
  else await packageRelease(process.argv[2], process.argv[3])
}

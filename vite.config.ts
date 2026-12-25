import { defineConfig } from 'vite'
import { baseArtwork } from './src/client/app/assets.ts'
import { serverAddress } from './src/server/address.ts'
import { tsImport } from 'tsx/esm/api'
import { releaseAssets } from './tools/release-assets.ts'

const clips = 'virtual:abyss-clips'

export default defineConfig({
  build: { copyPublicDir: false },
  plugins: [
    releaseAssets(Object.values(baseArtwork)),
    {
      name: 'abyss-clips',
      /** Created by AA-143. */
      resolveId(id) { if (id === clips) return '\0' + clips },
      /** Created by AA-143. */
      async load(id) {
        if (id !== '\0' + clips) return
        const { makeClips } = await tsImport('./tools/qa-clips.ts', import.meta.url)
        return 'export default ' + JSON.stringify(makeClips())
      },
    },
  ],
  server: {
    fs: {
      // Vite replaces its default list when we add the local practice saves.
      deny: [
        '.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**',
        '**/saves/**', '*.sqlite', '*.sqlite-*',
      ],
    },
    watch: { ignored: ['**/saves/**'] },
    proxy: {
      '^/api/': {
        target: `http://${serverAddress.host}:${serverAddress.port}`,
        /** Created by AA-004. */
        rewrite: path => path.replace(/^\/api/, ''),
      },
    },
  },
})

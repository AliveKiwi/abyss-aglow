import { defineConfig } from 'vite'
import { baseArtwork } from './src/client/app/assets.ts'
import { serverAddress } from './src/server/address.ts'
import { releaseAssets } from './tools/release-assets.ts'

export default defineConfig({
  build: { copyPublicDir: false },
  plugins: [releaseAssets(Object.values(baseArtwork))],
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

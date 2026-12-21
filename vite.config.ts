import { defineConfig } from 'vite'
import { serverAddress } from './src/server/address.ts'

export default defineConfig({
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

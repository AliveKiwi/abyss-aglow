import { defineConfig } from 'vite'
import { serverAddress } from './src/server/address.ts'

export default defineConfig({
  server: {
    proxy: {
      '^/api/': {
        target: `http://${serverAddress.host}:${serverAddress.port}`,
        /** Created by AA-004. */
        rewrite: path => path.replace(/^\/api/, ''),
      },
    },
  },
})

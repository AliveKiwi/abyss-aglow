// Only import the runtime module here. Global Worker types conflict with the browser's DOM.
declare module 'cloudflare:workers' {
  import { CloudflareWorkersModule } from '@cloudflare/workers-types'
  export = CloudflareWorkersModule
}

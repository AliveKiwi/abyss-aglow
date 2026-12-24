import { expect, test as base } from '@playwright/test'

// Watch the whole context because Pixi also loads pictures in workers.
export const test = base.extend({
  // Callback created by AA-124.
  page: async ({ page }, use) => {
    const missing: string[] = []
    // Callback created by AA-124.
    page.context().on('response', response => {
      const path = new URL(response.url()).pathname
      if (!path.startsWith('/assets/') || response.status() === 304) return
      // A preview server may answer a missing URL with its HTML home page.
      const type = response.headers()['content-type'] ?? ''
      if (!response.ok() || type.startsWith('text/html')) {
        missing.push(`Missing asset ${path} (HTTP ${response.status()}, ${type})`)
      }
    })
    // Callback created by AA-124.
    page.context().on('requestfailed', request => {
      const path = new URL(request.url()).pathname
      if (path.startsWith('/assets/')) missing.push(`Missing asset ${path} (${request.failure()?.errorText})`)
    })
    await use(page)
    expect(missing).toEqual([])
  },
})

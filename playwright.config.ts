import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/browser',
  snapshotPathTemplate: '{testDir}/screens/{arg}{ext}',
  updateSnapshots: 'none',
  // Allow minor edge differences in Chromium's rendering of the artwork.
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.001 } },
  use: {
    browserName: 'chromium',
    viewport: { width: 960, height: 540 },
  },
})

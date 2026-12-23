import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { chromium } from '@playwright/test'

const run = promisify(execFile)

/** Require a single USB device. Never choose among connected phones. Created by AA-117. */
async function adb(...args: string[]) {
  const { stdout } = await run('adb', ['-d', ...args], { timeout: 10_000 })
  return stdout.trim()
}

/** Give the phone a temporary loopback route to this test's preview. Created by AA-117. */
export async function openAndroidGame(preview: string) {
  await using cleanup = new AsyncDisposableStack()
  const url = new URL(preview)
  const model = await adb('shell', 'getprop', 'ro.product.model')
  const release = await adb('shell', 'getprop', 'ro.build.version.release')
  url.port = await adb('reverse', 'tcp:0', 'tcp:' + url.port)
  // Callback created by AA-117.
  cleanup.defer(async () => { await adb('reverse', '--remove', 'tcp:' + url.port) })
  const port = await adb('forward', 'tcp:0', 'localabstract:chrome_devtools_remote')
  // Callback created by AA-117.
  cleanup.defer(async () => { await adb('forward', '--remove', 'tcp:' + port) })

  // Leave the user's existing Chrome settings and tabs alone.
  const browser = await chromium.connectOverCDP('http://127.0.0.1:' + port, { noDefaults: true, timeout: 10_000 })
  // Callback created by AA-117.
  cleanup.defer(() => browser.close())
  const page = await browser.contexts()[0].newPage()
  // Callback created by AA-117.
  cleanup.defer(() => page.close())
  // Leave time for cleanup even when a locked phone stops responding.
  page.setDefaultTimeout(8_000)
  await page.bringToFront()
  const resources = cleanup.move()
  return {
    page, url: url.href, device: model + ' / Android ' + release,
    /** Created by AA-117. */
    [Symbol.asyncDispose]() { return resources.disposeAsync() },
  }
}

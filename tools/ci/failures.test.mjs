import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempDisposableSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

// Run separately from npm run check. Each example runs the entire job up to its first failure.
const title = 'assets/art/lettering/title_free_spins.png'

/** Created by AA-124. */
function expectFailure(change, reason) {
  using copy = mkdtempDisposableSync(join(tmpdir(), 'abyss-ci-'))
  execFileSync('git', ['checkout-index', '--all', '--prefix=' + copy.path + '/'])
  change(copy.path)
  // The copy starts its own Node boot test, independent of this test runner.
  const { NODE_TEST_CONTEXT, ...env } = process.env
  const job = spawnSync('sh', ['tools/ci/check.sh'], {
    cwd: copy.path, encoding: 'utf8', env: { ...env, CI: 'true', FORCE_COLOR: '0' },
  })
  if (job.error) throw job.error
  const output = job.stdout + job.stderr
  assert.equal(job.signal, null)
  assert.notEqual(job.status, 0, 'The damaged copy passed')
  assert.ok(reason.test(output), `Expected ${reason}. Last job output\n${output.slice(-1800)}`)
}

// Created by AA-124.
test('a checkout without the lockfile stops at npm ci', () => {
  // Callback created by AA-124.
  expectFailure(root => {
    renameSync(join(root, 'package-lock.json'), join(root, 'missing-lock'))
  }, /npm ci.*existing package-lock\.json/)
})

// Created by AA-124.
test('an uncommitted bonus title breaks the build checks', () => {
  // Callback created by AA-124.
  expectFailure(root => {
    renameSync(join(root, 'public', title), join(root, 'missing-title'))
  }, /title_free_spins\.png/)
})

// Created by AA-124.
test('one wrong credit in a paid example breaks the job', () => {
  // Callback created by AA-124.
  expectFailure(root => {
    const path = join(root, 'tests/fixtures/test-vectors.json')
    const vectors = JSON.parse(readFileSync(path, 'utf8'))
    vectors.baseSpins[0].expect.win++
    writeFileSync(path, JSON.stringify(vectors))
  }, /Paid spin 1 — Stops all zero/)
})

// Created by AA-124.
test('a browser assertion about the wrong prize breaks the job', () => {
  // Callback created by AA-124.
  expectFailure(root => {
    const path = join(root, 'tests/browser/asset-budget.spec.ts')
    writeFileSync(path, readFileSync(path, 'utf8').replace('$2.00', '$2.01'))
  }, /\$2\.01/)
})

// Created by AA-124.
test('a title missing only from the built site is caught by Chromium', () => {
  // Callback created by AA-124.
  expectFailure(root => {
    const path = join(root, 'package.json')
    const pkg = JSON.parse(readFileSync(path, 'utf8'))
    pkg.scripts.postbuild = `mv dist/${title} missing-title`
    writeFileSync(path, JSON.stringify(pkg))
  }, /Missing asset.*title_free_spins\.png/)
})

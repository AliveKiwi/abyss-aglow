import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

// Created by AA-001.
test('the page has one game mount and loads the client', () => {
  const html = readFileSync('index.html', 'utf8')
  const mounts = html.match(/\sid="game"/g) ?? []
  assert.equal(mounts.length, 1, 'Expected exactly one game mount')

  const entry = 'src/client/main.ts'
  const script = `<script type="module" src="/${entry}">`
  assert.ok(html.includes(script), 'Missing client module script')
  assert.ok(existsSync(entry), 'Missing client entry file')
})

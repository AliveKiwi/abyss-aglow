import { expect, test } from 'vitest'
import { getGameTitle } from './title'

test('the page title is the game name', () => {
  expect(getGameTitle()).toBe('Abyss Aglow')
})

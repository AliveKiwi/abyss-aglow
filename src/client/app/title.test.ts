import { expect, test } from 'vitest'
import { getGameTitle } from './title'

// Created by AA-002.
test('the page title is the game name', () => {
  expect(getGameTitle()).toBe('Abyss Aglow')
})

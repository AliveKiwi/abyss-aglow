import qa from './qa-forcing.json' with { type: 'json' }

/** Created by AA-029. Modified by AA-072, AA-074. */
export function baseStops(id: string) {
  // Change only reel 2 of base_win_below_bet. Lines 8 and 12 now return the full stake.
  if (id === 'base_win_equal_bet') return [31, 46, 15, 2, 33]
  // Five Wilds on line 1 pay 2,000 credits. Seven other lines add 400.
  if (id === 'base_epic_120x') return [38, 14, 31, 8, 10]
  // Callback created by AA-019. Shared with scriptedDraw in AA-029.
  const scenario = qa.scenarios.find(example => example.id === id)
  if (!scenario || scenario.reelSet !== 'base') throw new Error(`Missing base scenario: ${id}`)
  return [...scenario.stops]
}

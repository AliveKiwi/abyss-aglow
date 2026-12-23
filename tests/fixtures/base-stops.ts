import qa from './qa-forcing.json' with { type: 'json' }

/** Created by AA-029. Modified by AA-072, AA-074, AA-077, AA-117. */
export function baseStops(id: string) {
  // Change only reel 2 of base_win_below_bet. Lines 8 and 12 now return the full stake.
  if (id === 'base_win_equal_bet') return [31, 46, 15, 2, 33]
  // Five Wilds on line 1 pay 2,000 credits. Seven other lines add 400.
  if (id === 'base_epic_120x') return [38, 14, 31, 8, 10]
  // Paid spins 5 and 10 from test-vectors.json also exercise the Deep Dive trigger.
  if (id === 'base_trigger_with_lines') return [13, 45, 11, 28, 33]
  if (id === 'base_trigger_5') return [17, 28, 11, 28, 3]
  // Twelve lines cover every cell. The centre reel's bottom Wild pays as both Ace and Queen.
  if (id === 'base_all_cells_win') return [31, 17, 34, 17, 24]
  // Callback created by AA-019. Shared with scriptedDraw in AA-029.
  const scenario = qa.scenarios.find(example => example.id === id)
  if (!scenario || scenario.reelSet !== 'base') throw new Error(`Missing base scenario: ${id}`)
  return [...scenario.stops]
}

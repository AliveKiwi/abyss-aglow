import qa from './qa-forcing.json' with { type: 'json' }

/** Created by AA-029. */
export function baseStops(id: string) {
  // Callback created by AA-019. Shared with scriptedDraw in AA-029.
  const scenario = qa.scenarios.find(example => example.id === id)
  if (!scenario || scenario.reelSet !== 'base') throw new Error(`Missing base scenario: ${id}`)
  return [...scenario.stops]
}

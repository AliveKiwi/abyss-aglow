import qa from './qa-forcing.json' with { type: 'json' }

export function baseStops(id: string) {
  const scenario = qa.scenarios.find(example => example.id === id)
  if (!scenario || scenario.reelSet !== 'base') throw new Error(`Missing base scenario: ${id}`)
  return [...scenario.stops]
}

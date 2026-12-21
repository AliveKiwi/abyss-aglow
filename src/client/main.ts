import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }
import { loadBaseArtwork } from './app/assets'
import { mountStage } from './app/stage'
import { getGameTitle } from './app/title'
import strings from './data/strings.en.json' with { type: 'json' }
import { showBalance } from './session/balance'
import { loadSession } from './session/load'

document.title = getGameTitle()

const view = {
  label: document.getElementById('balance-label')!,
  amount: document.getElementById('balance-amount')!,
  progress: document.querySelector<HTMLProgressElement>('#artwork-progress')!,
}

// Callback created by AA-012. Modified by AA-049.
void showBalance(view, async report => {
  const session = loadSession({
    sessionToken: 'practice-a',
    gameId: gameData.game.id,
    clientVersion: '1.0.0',
  })

  try {
    await loadBaseArtwork(report)
  } catch (error) {
    console.error(error)
    return { status: 'error', message: strings.errors.artwork }
  }

  const result = await session
  if (result.status === 'ready') await mountStage(document.getElementById('stage')!)
  return result
})

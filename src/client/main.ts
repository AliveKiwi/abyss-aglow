import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }
import { mountStage } from './app/stage'
import { getGameTitle } from './app/title'
import { showBalance } from './session/balance'
import { loadSession } from './session/load'

document.title = getGameTitle()

const view = {
  label: document.getElementById('balance-label')!,
  amount: document.getElementById('balance-amount')!,
}

// Callback created by AA-012.
void showBalance(view, () => loadSession({
  sessionToken: 'practice-a',
  gameId: gameData.game.id,
  clientVersion: '1.0.0',
}))

void mountStage(document.getElementById('stage')!).catch(console.error)

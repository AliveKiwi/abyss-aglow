import gameData from '../game-data/abyss-aglow.math.json' with { type: 'json' }
import { loadBaseArtwork } from './app/assets'
import { createPixiApp, mountStage } from './app/stage'
import { getGameTitle } from './app/title'
import { createBetControl } from './controls/bet'
import strings from './data/strings.en.json' with { type: 'json' }
import { createReelWindow } from './reels/window'
import { connectSpin } from './round/request'
import { showBalance } from './session/balance'
import { loadSession } from './session/load'

document.title = getGameTitle()

const view = {
  label: document.getElementById('balance-label')!,
  amount: document.getElementById('balance-amount')!,
  progress: document.querySelector<HTMLProgressElement>('#artwork-progress')!,
}

// Callback created by AA-012. Modified by AA-049, AA-051, AA-052, AA-053, AA-054.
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
  if (result.status === 'ready') {
    const reels = await createReelWindow()
    const latest = result.session.round?.spins.at(-1)
    if (latest) reels.paint(latest.window)
    // Callback created by AA-051.
    await mountStage(document.getElementById('stage')!, () => createPixiApp(reels))
    const bet = createBetControl({
      label: document.getElementById('bet-label')!,
      amount: document.getElementById('bet-amount')!,
      minus: document.querySelector<HTMLButtonElement>('#bet-minus')!,
      plus: document.querySelector<HTMLButtonElement>('#bet-plus')!,
    }, result.session)
    document.getElementById('win-label')!.textContent = strings.ui.win
    connectSpin({
      button: document.querySelector<HTMLButtonElement>('#spin')!,
      keys: document.body,
      amount: view.amount,
      win: document.getElementById('win-amount')!,
      message: document.getElementById('spin-message')!,
      paint: reels.paint,
    }, result.session, bet)
  }
  return result
})

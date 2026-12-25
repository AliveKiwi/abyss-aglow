import math from '../../game-data/abyss-aglow.math.json' with { type: 'json' }
import type { RoundSummary } from '../../protocol/history'
import type { InitReply } from '../../protocol/init'
import { symbolArt } from '../app/assets'
import type { Play } from '../audio/mixer'
import strings from '../data/strings.en.json' with { type: 'json' }
import { hudValues } from '../deep-dive/hud'
import type { createMotionClock } from '../motion/clock'
import { createMoneyFormatter } from '../session/money'
import { bindButton } from './button'
import { loadHistory, playReplay } from './history'

const { ui } = strings

/** Created by AA-100. Modified by AA-103, AA-114, AA-143. */
export function connectHistory(
  panel: HTMLDialogElement, clock: ReturnType<typeof createMotionClock>,
  { sessionId, currency, settings }: InitReply, play: Play, expire: () => void, request?: typeof fetch,
) {
  const format = createMoneyFormatter(currency)
  const menu = panel.querySelector<HTMLElement>('#menu-content')!
  const title = panel.querySelector('h2')!
  const link = panel.querySelector<HTMLButtonElement>('#read-history')!
  const history = panel.querySelector<HTMLElement>('#history')!
  const list = panel.querySelector<HTMLElement>('#history-list')!
  const screen = panel.querySelector<HTMLElement>('#replay')!
  const stage = panel.querySelector<HTMLElement>('#replay-stage')!
  const grid = panel.querySelector<HTMLElement>('#replay-reels')!
  const win = panel.querySelector<HTMLOutputElement>('#replay-win')!
  const message = panel.querySelector<HTMLElement>('#replay-message')!
  const pause = panel.querySelector<HTMLButtonElement>('#replay-pause')!
  const back = panel.querySelector<HTMLButtonElement>('#replay-back')!
  link.textContent = ui.history
  back.textContent = ui.rounds
  panel.querySelector('#replay-bet-label')!.textContent = ui.totalBet
  panel.querySelector('#replay-win-label')!.textContent = ui.win

  let replay: ReturnType<typeof playReplay> | undefined
  let visit = 0
  const images: HTMLImageElement[] = []
  for (let i = 0; i < math.grid.rows * math.grid.reels; i++) {
    images.push(grid.appendChild(new Image()))
  }

  /** Created by AA-100. */
  function close() {
    visit++
    replay?.close()
    replay = undefined
    title.textContent = ui.menu
    history.hidden = screen.hidden = true
    menu.hidden = false
    list.replaceChildren()
  }
  panel.addEventListener('close', close)

  /** Created by AA-100. */
  function showList(rounds: RoundSummary[]) {
    list.textContent = rounds.length ? '' : ui.historyEmpty
    for (const [index, round] of rounds.entries()) {
      const button = document.createElement('button')
      const number = ui.record.replace('{number}', String(rounds.length - index))
      button.textContent = `${number} · ${ui.totalBet} ${format(round.totalBet)} · ${ui.win} ${format(round.totalWin)}`
      // Callback created by AA-100.
      bindButton(button, () => { void read(round.id) })
      list.append(button)
    }
  }

  /** Created by AA-100. Modified by AA-103, AA-114, AA-143. */
  async function read(roundId?: string) {
    const current = ++visit
    replay?.close()
    replay = undefined
    menu.hidden = screen.hidden = true
    history.hidden = list.hidden = false
    title.textContent = ui.history
    list.textContent = ui.historyLoading
    try {
      const data = await loadHistory({ sessionId, roundId }, request)
      if (current !== visit || !panel.open) return
      if ('expired' in data) {
        panel.close()
        return expire()
      }
      if ('rounds' in data) return showList(data.rounds)
      title.textContent = ui.replay
      list.hidden = true
      screen.hidden = false
      pause.hidden = false
      pause.textContent = ui.pause
      panel.querySelector('#replay-bet')!.textContent = format(data.steps[0].round.totalBet)
      replay = playReplay(clock, data.steps, { currency, settings }, {
        win, message,
        /** Created by AA-100. Modified by AA-114. */
        paint(window) {
          for (const [i, image] of images.entries()) {
            const id = window[i % math.grid.reels][Math.floor(i / math.grid.reels)]
            // Callback created by AA-100.
            const symbol = math.symbols.find(item => item.id === id)!
            image.alt = symbol.name
            image.src = symbolArt(symbol.asset)
          }
        },
        /** Created by AA-100. */
        highlight(cells) {
          for (const [i, image] of images.entries()) image.classList.toggle('winner', cells.has(i))
        },
        /** Created by AA-100. */
        describe({ spin, round }, multiplier, awarded) {
          const feature = round.freeSpins
          stage.textContent = ui.paidSpin
          if (feature) {
            const hud = hudValues({ ...feature, multiplier, awarded: awarded ?? feature.awarded })
            const label = spin.type === 'base' ? ui.paidSpin : ui.freeSpins
            stage.textContent = `${label} · ${hud.count} · ${hud.multiplier}`
          }
        },
        /** Created by AA-100. */
        done() {
          title.textContent = ui.replayDone
          pause.hidden = true
        },
      }, play)
    } catch {
      if (current !== visit) return
      screen.hidden = true
      list.hidden = false
      list.textContent = strings.errors.history
    }
  }

  // Callback created by AA-100.
  bindButton(link, () => { void read() })
  // Callback created by AA-100.
  bindButton(back, () => { void read() })
  // Callback created by AA-100.
  bindButton(pause, () => { pause.textContent = replay?.togglePause() ? ui.resume : ui.pause })
}

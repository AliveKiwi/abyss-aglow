import { loadBaseArtwork, loadOnce } from './app/assets'
import { createPixiApp, mountStage } from './app/stage'
import { getGameTitle } from './app/title'
import { connectVisibility } from './app/visibility'
import { bigWinSounds, connectMixer, type Sound } from './audio/mixer'
import { openAudio } from './audio/output'
import { createAutoplay } from './controls/autoplay'
import { createBetControl } from './controls/bet'
import { connectHistory } from './controls/history-view'
import { connectInfo } from './controls/info'
import { createMenu } from './controls/menu'
import { connectPreferences, createPreferences } from './controls/preferences'
import { createTurbo } from './controls/turbo'
import strings from './data/strings.en.json' with { type: 'json' }
import { createLureFlight } from './deep-dive/collect-view'
import { createHudControls } from './deep-dive/hud-controls'
import { createHudLayer } from './deep-dive/hud-view'
import { createIntroLayer } from './deep-dive/intro-view'
import { createTransitionLayer } from './deep-dive/transition-view'
import { createReef } from './effects/reef'
import { connectReduced } from './motion/reduced'
import { createMotionClock } from './motion/clock'
import { createReelMotion } from './reels/start'
import { createReelWindow } from './reels/window'
import { connectSpin } from './round/request'
import { showBalance } from './session/balance'
import { createMoneyFormatter } from './session/money'
import { loadSession, practiceSession } from './session/load'
import { createWelcome, resumeRoute } from './session/resume'
import { createBigWin } from './wins/big-win'
import { createBigWinLayer } from './wins/big-win-view'
import { createWinCounter } from './wins/counter'

document.title = getGameTitle()
const mixer = connectMixer(document, openAudio)
const visibility = connectVisibility(document, mixer)
const { play, musicLevel, music, prepare } = mixer
const debug = new URLSearchParams(location.search).get('debug') === '1'
// Start with the player's choices. QA toggles stay in this document.
const testPreferences = debug ? {
  /** Created by AA-143. */
  getItem(key: string) { return localStorage.getItem(key) },
  /** Created by AA-143. */
  setItem() {},
} : undefined
const preferences = createPreferences(mixer, testPreferences)
let mounted = false

const view = {
  label: document.getElementById('balance-label')!,
  amount: document.getElementById('balance-amount')!,
  progress: document.querySelector<HTMLProgressElement>('#artwork-progress')!,
}

// Callback created by AA-012. Modified by AA-049, AA-051, AA-052, AA-053, AA-054, AA-055, AA-059, AA-063, AA-066, AA-068, AA-069, AA-071, AA-073, AA-074, AA-077, AA-078, AA-079, AA-080, AA-082, AA-083, AA-086, AA-087, AA-088, AA-091, AA-093, AA-094, AA-095, AA-096, AA-098, AA-100, AA-103, AA-104, AA-107, AA-114, AA-143, AA-144.
void showBalance(view, async report => {
  const qa = debug ? (await import('./qa/panel')).createQA() : undefined
  const session = loadSession(practiceSession, qa?.request)

  try {
    await loadBaseArtwork(report)
  } catch (error) {
    console.error(error)
    return { status: 'error', message: strings.errors.artwork }
  }

  const result = await session
  if (result.status === 'ready') {
    const reels = await createReelWindow()
    const clock = createMotionClock(qa?.rate)
    const reduced = connectReduced(document.querySelector<HTMLButtonElement>('#menu-reduced')!, testPreferences)
    const reef = await createReef(reels, clock, reduced)
    reels.effects = reef
    const overlay = await createBigWinLayer(reduced)
    const controls = document.getElementById('game')!
    const intro = await createIntroLayer(controls)
    const water = await createTransitionLayer(controls)
    const hud = await createHudLayer(clock, createHudControls(controls))
    const flight = await createLureFlight(hud.lures)
    const motion = createReelMotion(clock, reels, { play, reduced })
    if (resumeRoute(result.session.round).scene === 'freeSpins') {
      try {
        await Promise.all([water.load(), hud.load(), flight.load()])
      } catch (error) {
        console.error(error)
        return { status: 'error', message: strings.errors.artwork }
      }
    }
    await mountStage(document.getElementById('stage')!,
      // Callback created by AA-051. Modified by AA-059, AA-073, AA-078, AA-079, AA-080, AA-107.
      () => createPixiApp(reels, clock, visibility, hud, overlay, intro, water))
    mounted = true
    // Keep the base game playable if a celebration image cannot load.
    // Callback created by AA-114.
    const winLayer = loadOnce(() =>
      // Callback created by AA-087.
      overlay.load(controls).catch(error => {
        console.warn(error)
        return undefined
      }))
    /** Wait for the cues without letting a missing sound hide the prize. Created by AA-114. */
    async function loadCelebration(sounds: readonly Sound[]) {
      const [layer] = await Promise.all([winLayer(), Promise.allSettled(sounds.map(prepare))])
      return layer
    }
    // Callback created by AA-073. Modified by AA-087, AA-114.
    const bigWinReady = loadOnce(async () => {
      const layer = await loadCelebration(bigWinSounds)
      return layer && createBigWin(clock, play, layer)
    })
    const bet = createBetControl({
      label: document.getElementById('bet-label')!,
      amount: document.getElementById('bet-amount')!,
      minus: document.querySelector<HTMLButtonElement>('#bet-minus')!,
      plus: document.querySelector<HTMLButtonElement>('#bet-plus')!,
    }, result.session)
    document.getElementById('win-label')!.textContent = strings.ui.win
    const menuButton = document.querySelector<HTMLButtonElement>('#menu')!
    const panel = document.querySelector<HTMLDialogElement>('#options')!
    menuButton.ariaLabel = strings.ui.menu
    document.getElementById('menu-title')!.textContent = strings.ui.menu
    document.getElementById('menu-close')!.textContent = strings.ui.close
    connectPreferences(controls, preferences)
    const info = connectInfo(controls, bet, createMoneyFormatter(result.session.currency))
    const presentation = connectSpin({
      visibility, replaying: qa?.replaying,
      autoplay: createAutoplay(clock, result.session.settings.autoplayAllowed, { root: controls, currency: result.session.currency }),
      menu: createMenu(menuButton, panel, info),
      turbo: createTurbo(document.querySelector<HTMLButtonElement>('#turbo')!, result.session.settings.quickSpinAllowed),
      motion,
      collect: {
        clock, play, cells: reels.cells, meter: hud.meter, draw: flight.draw,
        bump: hud.bump, whenLanded: motion.whenLanded,
      },
      button: document.querySelector<HTMLButtonElement>('#spin')!,
      keys: document.body,
      amount: view.amount,
      win: document.getElementById('win-amount')!,
      message: document.getElementById('spin-message')!,
      paint: reels.paint,
      highlight: reels.highlights.show,
      counter: createWinCounter(clock, play),
      /** Created by AA-073. Modified by AA-074, AA-114. */
      async bigWin(amount, totalBet, show) {
        const present = await bigWinReady()
        if (present) await present(amount, totalBet, show)
        else show(amount)
      },
      cycle: { clock, reels, play },
      trigger: { clock, play, highlights: reels.highlights },
      welcome: createWelcome(controls.querySelector<HTMLDialogElement>('#welcome')!),
      intro: { ...intro.view, musicLevel },
      outro: {
        button: document.querySelector<HTMLButtonElement>('#feature-outro')!,
        play, musicLevel,
        maximum: {
          clock,
          // Callback created by AA-114.
          load: () => loadCelebration(['max_win']),
        },
        /** Created by AA-086. Modified by AA-088. */
        open(title, amount, caption) {
          document.getElementById('outro-title')!.textContent = title
          document.getElementById('outro-amount')!.textContent = amount
          document.getElementById('outro-caption')!.textContent = caption
          document.getElementById('outro-continue')!.textContent = strings.ui.continue
        },
      },
      transition: {
        reels, clock, music, play, reduced, draw: water.draw, hud: hud.view,
        /** Created by AA-079. Modified by AA-080, AA-082, AA-114. */
        async prepare() {
          try {
            await Promise.all([
              intro.prepare(), water.load(), hud.load(), flight.load(),
              prepare('fs_intro_dive'), prepare('mus_freespins_loop'),
            ])
            return true
          } catch (error) {
            // A failed download cannot undo a confirmed spin. Leave the award pending on its original screen.
            console.warn(error)
            return false
          }
        },
      },
      // Callback created by AA-068. Modified by AA-144.
      showLines: (lines, winners) => {
        reef.win(lines, winners)
        return reels.lines.show(clock, lines, winners)
      },
    }, result.session, bet, qa?.request)
    connectHistory(panel, clock, result.session, play, presentation.expire, qa?.request)
    qa?.attach(clock, bet, presentation)
  }
  return result
// A failed startup has no stage to release the visibility listener.
// Callback created by AA-107.
}).finally(() => {
  if (!mounted) visibility.dispose()
})

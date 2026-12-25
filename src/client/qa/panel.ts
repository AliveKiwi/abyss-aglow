import deck from 'virtual:abyss-clips'
import type { createBetControl } from '../controls/bet'
import type { createMotionClock } from '../motion/clock'
import type { connectSpin } from '../round/request'
import { createMoneyFormatter } from '../session/money'
import { createSandbox } from './session'
import './panel.css'

const slot = 'abyss.qa.1'

/** Created by AA-143. Modified by AA-144. */
export function createQA() {
  let snapshot: string | undefined
  try { snapshot = sessionStorage.getItem(slot) ?? undefined } catch { /* Private browsing. */ }
  const lab = createSandbox(deck, snapshot)
  const money = createMoneyFormatter(deck.init.currency)
  let speed = 1
  const drawer = document.createElement('aside')
  drawer.id = 'qa'
  drawer.ariaLabel = 'Abyss debug controls'
  drawer.innerHTML = `
    <header><strong><i></i> Abyss QA</strong><span id="qa-fps">– FPS</span>
      <button id="qa-hide" aria-label="Hide QA">×</button></header>
    <div class="qa-scroll">
      <div class="qa-state"><b id="qa-phase">Loading…</b><span>Sandbox · test credits</span></div>
      <h2>Playback speed</h2><div id="qa-speed"></div>
      <h2>Force a result</h2><div class="qa-grid" id="qa-base"></div>
      <h2>Win celebrations</h2><div class="qa-grid" id="qa-tiers"></div>
      <h2>Deep Dive</h2><div class="qa-grid" id="qa-free"></div>
      <section><h2>Round inspector</h2>
        <output id="qa-summary">Pick a result to play it immediately.</output>
        <div class="qa-grid"><button id="qa-replay" disabled>Replay last</button>
          <button id="qa-copy" disabled>Copy JSON</button></div>
        <details><summary>Round JSON</summary><pre id="qa-data"></pre></details>
      </section>
      <details><summary>Network simulation</summary>
        <label>Latency <output id="qa-ms">0 ms</output>
          <input id="qa-delay" type="range" min="0" max="3000" value="0" step="100"></label>
        <div class="qa-grid" id="qa-faults"></div>
        <p>Applies once. Use New session after an invalid reply.</p>
      </details>
      <details><summary>Request log</summary><pre id="qa-log"></pre></details>
      <p id="qa-note">Only this tab changes. Spin repeats the selected result.</p>
    </div>
    <footer><button id="qa-reset">New session</button><a href="/">Exit sandbox ↗</a></footer>`
  const toggle = document.createElement('button')
  toggle.id = 'qa-open'
  toggle.textContent = 'QA · Sandbox'
  document.body.append(drawer, toggle)
  /** Created by AA-143. */
  function get(id: string) { return drawer.querySelector<HTMLElement>('#qa-' + id)! }
  const note = get('note')
  const replay = drawer.querySelector<HTMLButtonElement>('#qa-replay')!
  const copy = drawer.querySelector<HTMLButtonElement>('#qa-copy')!
  const spin = document.querySelector<HTMLButtonElement>('#spin')!
  const game = document.getElementById('game')!

  /** Created by AA-143. */
  function fit() {
    game.style.transformOrigin = 'left center'
    game.style.transform = !drawer.hidden && innerWidth >= 1000
      ? 'scale(' + (1 - 334 / innerWidth) + ')' : ''
  }
  /** Created by AA-143. */
  function show(open: boolean) {
    drawer.hidden = !open
    toggle.hidden = open
    fit()
  }
  // Callbacks created by AA-143.
  get('hide').onclick = () => show(false)
  // Callback created by AA-143.
  toggle.onclick = () => show(true)
  window.addEventListener('resize', fit)
  show(true)
  // Callback created by AA-143.
  get('reset').onclick = () => {
    try { sessionStorage.removeItem(slot) } catch { /* In-memory only. */ }
    location.reload()
  }

  /** Created by AA-143. */
  function button(group: string, title: string, action: () => void) {
    const el = document.createElement('button')
    el.textContent = title
    el.onclick = action
    get(group).append(el)
    return el
  }
  /** Created by AA-143. */
  function choose(parent: HTMLElement, active?: HTMLElement) {
    for (const el of parent.querySelectorAll('button')) el.ariaPressed = String(el === active)
  }
  for (const value of [0.25, 0.5, 1, 2, 4]) {
    // Callback created by AA-143.
    const el = button('speed', value + '×', () => {
      speed = value
      choose(get('speed'), el)
    })
    el.ariaPressed = String(value === speed)
  }
  const delay = drawer.querySelector<HTMLInputElement>('#qa-delay')!
  // Callback created by AA-143.
  delay.oninput = () => {
    lab.latency = delay.valueAsNumber
    get('ms').textContent = lab.latency + ' ms'
  }
  const faults = { request: 'Drop request', answer: 'Drop reply', slow: 'Delay +2.5s', corrupt: 'Invalid reply' }
  for (const key of Object.keys(faults) as (keyof typeof faults)[]) {
    // Callback created by AA-143.
    const el = button('faults', faults[key], () => {
      lab.fault = lab.fault === key ? undefined : key
      choose(get('faults'), lab.fault ? el : undefined)
    })
  }

  // Callback created by AA-143.
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(get('data').textContent!)
      copy.textContent = 'Copied ✓'
    } catch {
      drawer.querySelector('details')!.open = true
      copy.textContent = 'Select JSON'
      window.getSelection()?.selectAllChildren(get('data'))
    }
  }
  /** Created by AA-143. */
  function inspect() {
    try { sessionStorage.setItem(slot, lab.save()) } catch { note.textContent = 'Tab storage unavailable. Reload resets this sandbox.' }
    const current = lab.current
    if (!current) return
    const { round, spin } = current.steps.at(-1)!
    const feature = round.freeSpins
    get('summary').textContent = (current.replay ? 'Replay' : current.id) + '  ·  ' +
      money(round.totalBet) + ' → ' + money(round.totalWin) +
      (feature ? '  ·  ' + feature.played + '/' + feature.awarded : '') +
      '\nStops   ' + spin.stops.join('  ') + '    ' + spin.multiplier + '×'
    get('data').textContent = JSON.stringify(current, null, 2)
    copy.disabled = false
    copy.textContent = 'Copy JSON'
  }
  // Callback created by AA-143.
  lab.changed = () => {
    choose(get('faults'))
    get('log').textContent = lab.log.join('\n')
    inspect()
  }
  inspect()

  /** Created by AA-143. */
  function attach(clock: ReturnType<typeof createMotionClock>, bet: ReturnType<typeof createBetControl>,
    presentation: ReturnType<typeof connectSpin>) {
    const results = new Map<string, HTMLButtonElement>()
    /** Created by AA-143. */
    function play(key?: string) {
      if (spin.disabled || presentation.phase !== 'idle') return
      if (key) lab.select(key)
      else bet.restore(lab.replay())
      for (const [id, el] of results) el.ariaPressed = String(id === (key ?? lab.current?.key))
      if (innerWidth < 1000) show(false)
      spin.click()
    }
    for (const { key, label, steps } of deck.clips) {
      const group = steps.length > 1 ? 'free' : ['big', 'mega', 'epic'].includes(key) ? 'tiers' : 'base'
      // Callback created by AA-143.
      const el = button(group, label, () => play(key))
      el.dataset.scene = key
      results.set(key, el)
      if (group === 'tiers') {
        const { totalWin, totalBet } = steps[0].round
        el.appendChild(document.createElement('small')).textContent = totalWin / totalBet + '×'
      }
    }
    // Callback created by AA-143.
    replay.onclick = () => play()
    let frames = 0
    let start = performance.now()
    let previous = ''
    let wasIdle = false
    let hadReplay = false
    /** Created by AA-143. */
    function update() {
      const phase = presentation.phase
      const idle = phase === 'idle' && !spin.disabled
      if (phase !== previous || idle !== wasIdle || lab.canReplay !== hadReplay) {
        previous = phase
        wasIdle = idle
        hadReplay = lab.canReplay
        get('phase').textContent = idle ? 'Ready' : phase.replace(/([A-Z])/g, ' $1')
        for (const result of results.values()) result.disabled = !idle
        replay.disabled = !idle || !lab.canReplay
      }
      frames++
      const now = performance.now()
      if (now - start >= 750) {
        get('fps').textContent = Math.round(1000 * frames / (now - start)) + ' FPS'
        frames = 0
        start = now
      }
    }
    update()
    clock.onFrame(update)
  }
  return { attach, request: lab.request, replaying: lab.replaying,
    /** Created by AA-143. */
    rate: () => speed,
  }
}

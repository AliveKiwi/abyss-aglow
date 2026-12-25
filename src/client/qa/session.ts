import type { ReplayStep } from '../../protocol/history'
import type { InitReply } from '../../protocol/init'
import type { SavedRound } from '../../protocol/round'

export type Deck = {
  init: InitReply
  clips: { key: string, label: string, steps: ReplayStep[] }[]
}
type RecordRef = { key: string, bet: number, id: string, index: number, replay: boolean }
type State = { balance: number, serial: number, rounds: RecordRef[], active?: RecordRef, current?: RecordRef }
type Fault = 'request' | 'answer' | 'slow' | 'corrupt' | undefined

/** Scale money only. Reel stops, paytable credits, counters and multipliers do not change. Created by AA-143. */
function displayStep(step: ReplayStep, { id, bet }: RecordRef): ReplayStep {
  const { round, spin } = structuredClone(step)
  round.id = id
  round.lineBet = bet
  round.totalBet *= bet
  round.totalWin *= bet
  if (round.freeSpins) round.freeSpins.featureWin *= bet
  spin.win *= bet
  if (spin.type === 'free' && spin.uncappedWin !== undefined) spin.uncappedWin *= bet
  for (const line of spin.lineWins) line.amount *= bet
  if (spin.scatter) spin.scatter.amount *= bet
  return { round, spin }
}

/** A closed transport with no network fallback, shared guest ID or writable server state. Created by AA-143. Modified by AA-144. */
export function createSandbox(deck: Deck, snapshot?: string) {
  // Callback created by AA-143.
  const clips = new Map(deck.clips.map(c => [c.key, c]))
  const initial: State = { balance: deck.init.balance, serial: 0, rounds: [] }
  let state = initial
  let selected = 'line'
  let repeating = false
  let last: { id: string, reply: unknown } | undefined
  const log: string[] = []
  if (snapshot) {
    try {
      const restored: State = JSON.parse(snapshot)
      if (Number.isSafeInteger(restored.balance) && restored.balance >= 0 && Array.isArray(restored.rounds)
        && Number.isSafeInteger(restored.serial) && restored.rounds.length <= 20 &&
        // Callback created by AA-143.
        [restored.active, restored.current, ...restored.rounds].every(ref => !ref ||
          (clips.get(ref.key)?.steps[ref.index] && deck.init.bet.lineBetLevels.includes(ref.bet)))) state = restored
    } catch { /* A stale test snapshot must never open the real game. */ }
  }

  /** Created by AA-143. */
  function steps(ref: RecordRef) {
    // Callback created by AA-143.
    return clips.get(ref.key)!.steps.slice(0, ref.index + 1).map(step => displayStep(step, ref))
  }

  /** Created by AA-143. */
  function startup() {
    let round: SavedRound | null = null
    if (state.active) {
      const sequence = steps(state.active)
      // Callback created by AA-143.
      round = { ...sequence.at(-1)!.round, spins: sequence.map(s => s.spin) }
    }
    return { ...deck.init, balance: state.balance, round }
  }

  /** Created by AA-143. */
  function notice(line: string) {
    log.unshift(line)
    if (log.length > 24) log.pop()
    lab.changed()
  }

  /** Created by AA-143. */
  function apply(path: string, data: { requestId: string, lineBet: number, roundId?: string }) {
    const { lineBet, requestId, roundId } = data
    if (path === '/api/spin') {
      if (state.active || !deck.init.bet.lineBetLevels.includes(lineBet)) throw Error('Invalid QA turn')
      const stake = deck.init.bet.lines * lineBet
      if (!repeating && stake > state.balance) return { error: { code: 'INSUFFICIENT_FUNDS' }, balance: state.balance }
      if (!repeating) state.balance -= stake
      state.active = { key: selected, bet: lineBet, id: 'qa-' + ++state.serial, replay: repeating, index: 0 }
      repeating = false
    } else {
      if (!state.active || roundId !== state.active.id) throw Error('Unknown QA round')
      const record = state.active
      const complete = clips.get(record.key)!.steps[record.index].round.complete
      if (path === '/api/ack' && complete) {
        state.active = undefined
        return { requestId, balance: state.balance }
      }
      if (path !== '/api/freespin' || complete) throw Error('Unexpected QA action')
      record.index++
    }
    const current = state.current = { ...state.active }
    const { round, spin } = displayStep(clips.get(current.key)!.steps[current.index], current)
    if (round.complete) {
      if (!current.replay) {
        state.balance += round.totalWin
        state.rounds.unshift(current)
        state.rounds.length = Math.min(20, state.rounds.length)
      }
      if (round.acknowledged) state.active = undefined
    }
    return { requestId, balance: state.balance, round, spin }
  }

  /** Created by AA-143. */
  async function request(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const path = String(input)
    if (path === '/api/init') return Response.json(startup())
    const data = JSON.parse(String(init?.body ?? '{}'))
    if (path === '/api/history') {
      // Callback created by AA-143.
      const match = state.rounds.find(r => r.id === data.roundId)
      if (data.roundId) return match ? Response.json({ steps: steps(match) }) : new Response(null, { status: 404 })
      // Callback created by AA-143.
      return Response.json({ rounds: state.rounds.map(r => steps(r).at(-1)!.round) })
    }
    if (!['/api/spin', '/api/freespin', '/api/ack'].includes(path) || !data.requestId) throw Error('Unknown QA request')
    const fault = lab.fault
    lab.fault = undefined
    const wait = lab.latency + (fault === 'slow' ? 2500 : 0)
    // Callback created by AA-143.
    if (wait) await new Promise(resolve => setTimeout(resolve, wait))
    if (fault === 'request') {
      notice('Request dropped · retry pending')
      throw new TypeError('Simulated lost request')
    }
    const retry = last?.id === data.requestId
    if (!retry) last = { id: data.requestId, reply: apply(path, data) }
    notice(retry ? 'Retry · same receipt' : path.slice(5) + ' · ' + (state.current?.key ?? '') + ' · ' + (state.balance / 100).toFixed(2))
    if (fault === 'answer') {
      notice('Reply dropped · retry pending')
      throw new TypeError('Simulated lost reply')
    }
    if (fault === 'corrupt') {
      notice('Invalid reply · reset to continue')
      return Response.json({ requestId: 'invalid' })
    }
    return Response.json(last!.reply)
  }

  const lab = {
    log, request, latency: 0, fault: undefined as Fault,
    /** Created by AA-143. */
    changed() {},
    /** Created by AA-143. */
    select(key: string) {
      if (!clips.has(key)) throw Error('Unknown QA scenario')
      selected = key
      repeating = false
    },
    /** Created by AA-143. */
    replay() {
      const lastRound = state.rounds[0]
      if (!lastRound || state.active) return
      selected = lastRound.key
      repeating = true
      return lastRound.bet
    },
    /** Created by AA-143. */
    get current() {
      const ref = state.current
      return ref && { ...ref, steps: steps(ref), balance: state.balance }
    },
    /** Created by AA-143. */
    get canReplay() { return !!state.rounds.length && !state.active },
    /** Created by AA-144. */
    replaying() { return repeating },
    /** Created by AA-143. */
    save() { return JSON.stringify(state) },
  }
  return lab
}

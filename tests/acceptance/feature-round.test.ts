import { mkdtempDisposableSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { expect, test } from 'vitest'
import type { InitReply } from '../../src/protocol/init'
import type { FreeSpin, PaidSpin } from '../../src/protocol/round'
import { createTestGameServer } from '../../src/server/http/forced-stops'
import { listenForTest, post } from '../../src/server/http/test-listener'
import { readRoundLog } from '../../src/server/storage/round-log'
import { createSqliteSessionStore } from '../../src/server/storage/sqlite'
import { initReply } from '../fixtures/init'
import { postJson } from '../fixtures/post-json'
import vectors from '../fixtures/test-vectors.json' with { type: 'json' }

const startup = { sessionToken: 'feature-round', gameId: 'abyss-aglow', clientVersion: '1.0.0' }
const script = vectors.rounds[1]
const { spins, freeSpinsPlayed, totalWin } = script.expect
const lineBet = 5
const totalBet = 20 * lineBet
const paidWin = spins[0].win * lineBet
const roundWin = totalWin * lineBet

/** Created by AA-046. */
function withAmount(award: { pay: number, multipliedPay?: number }) {
  return { ...award, amount: (award.multipliedPay ?? award.pay) * lineBet }
}

/** Created by AA-046. */
function expectedSpin(index: number) {
  // The script lists awards in credits. The HTTP reply adds amounts in cents.
  const { type, stops, window, lineWins, scatter, multiplier, win, freeSpinsAwarded } = spins[index]
  return {
    type, stops, window, multiplier, freeSpinsAwarded, win: win * lineBet,
    lineWins: lineWins.map(withAmount), scatter: scatter && withAmount(scatter),
    ...(index > 0 && { index, multiplierBefore: spins[index - 1].multiplier }),
  }
}

// Created by AA-046.
test('a dropped final reply survives restart and the round pays once over HTTP', async ({ onTestFailed }) => {
  let step = '/init opening session'
  // Callback created by AA-046.
  onTestFailed(() => console.error(`Feature round failed at ${step}`))

  using folder = mkdtempDisposableSync(join(tmpdir(), 'abyss-'))
  const path = join(folder.path, 'session.sqlite')
  let opened: InitReply
  let last
  const history: (PaidSpin | FreeSpin)[] = []
  {
    using db = new DatabaseSync(path)
    await using server = createTestGameServer(createSqliteSessionStore(db))
    const origin = await listenForTest(server)
    opened = await postJson(origin, '/init', startup)
    expect(opened).toStrictEqual({ ...initReply, sessionId: expect.stringMatching(/\S/) })
    const { sessionId } = opened
    const afterStake = opened.balance - totalBet

    step = '/spin trigger'
    const paid = await postJson(origin, '/spin', {
      sessionId, requestId: 'paid', lineBet, force: { stops: script.baseStops },
    })
    expect(paid).toMatchObject({
      requestId: 'paid', balance: afterStake, spin: expectedSpin(0),
      round: {
        id: expect.stringMatching(/\S/), lineBet, totalBet, totalWin: paidWin,
        complete: false, acknowledged: false, capped: false,
        freeSpins: { awarded: 10, played: 0, remaining: 10, multiplier: 1, featureWin: 0 },
      },
    })
    history.push(paid.spin)
    const roundId: string = paid.round.id
    let featureWin = 0
    let awarded = spins[0].freeSpinsAwarded
    for (let index = 1; index < freeSpinsPlayed; index++) {
      const requestId = `free-${index}`
      step = `/freespin ${index}`
      const reply = await postJson(origin, '/freespin', {
        sessionId, roundId, requestId, force: { stops: script.freeSpinStops[index - 1] },
      })
      const expected = spins[index]
      featureWin += expected.win * lineBet
      awarded += expected.freeSpinsAwarded
      expect(reply).toMatchObject({
        requestId, balance: afterStake, spin: expectedSpin(index),
        round: {
          id: roundId, lineBet, totalBet, totalWin: paidWin + featureWin,
          complete: false, acknowledged: false, capped: false,
          freeSpins: {
            awarded, played: index, remaining: expected.freeSpinsRemaining,
            multiplier: expected.multiplier, featureWin,
          },
        },
      })
      history.push(reply.spin)
    }

    step = `/freespin ${freeSpinsPlayed} dropped reply`
    last = {
      sessionId, roundId, requestId: `free-${freeSpinsPlayed}`,
      force: { stops: script.freeSpinStops[freeSpinsPlayed - 1] },
    }
    // Wait for the server to finish, then lose the body without reading the result.
    const dropped = await post(origin, '/freespin', last)
    expect(dropped.status).toBe(200)
    await dropped.body!.cancel()
  }

  step = '/init after restart'
  using reopened = new DatabaseSync(path)
  await using restarted = createTestGameServer(createSqliteSessionStore(reopened))
  const origin = await listenForTest(restarted)
  const recovered = await postJson(origin, '/init', startup)
  const balance = opened.balance - totalBet + roundWin
  expect(recovered.balance).toBe(balance)
  expect(recovered.sessionId).toBe(opened.sessionId)
  expect(recovered.round).toMatchObject({
    id: last.roundId, lineBet, totalBet, totalWin: roundWin, complete: true, acknowledged: false, capped: false,
    freeSpins: {
      played: 20, remaining: 0, awarded: 20, multiplier: 14, featureWin: roundWin - paidWin,
    },
  })
  expect(recovered.round.spins).toHaveLength(spins.length)

  step = `/freespin ${freeSpinsPlayed} retry`
  const retry = await postJson(origin, '/freespin', last)
  expect(retry).toMatchObject({ requestId: last.requestId, balance, spin: expectedSpin(freeSpinsPlayed) })
  history.push(retry.spin)
  expect(recovered.round).toStrictEqual({ ...retry.round, spins: history })

  step = '/ack dismissal'
  const seen = { sessionId: opened.sessionId, roundId: last.roundId, requestId: 'seen' }
  expect(await postJson(origin, '/ack', seen)).toStrictEqual({ requestId: 'seen', balance })
  step = '/init after dismissal'
  expect(await postJson(origin, '/init', startup)).toStrictEqual({ ...opened, balance })

  step = 'saved spin history'
  const log = readRoundLog(reopened, opened.sessionId, last.roundId)
  // Callback created by AA-046.
  expect(log.map(entry => entry.spin)).toStrictEqual(history)
})

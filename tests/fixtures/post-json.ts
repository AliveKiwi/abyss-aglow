import { expect } from 'vitest'
import type { InitRequest } from '../../src/protocol/init'
import type { AckRequest, FreeSpinRequest, SpinRequest } from '../../src/protocol/spin'
import { post } from '../../src/server/http/test-listener'

type TestStops = { force?: { stops: number[] } }
type Requests = {
  '/init': InitRequest
  '/spin': SpinRequest & TestStops
  '/freespin': FreeSpinRequest & TestStops
  '/ack': AckRequest
}

/** Created by AA-030. Modified by AA-046. */
export async function postJson<Path extends keyof Requests>(origin: string, path: Path, body: Requests[Path]) {
  const response = await post(origin, path, body)
  expect(response.status, path).toBe(200)
  expect(response.headers.get('content-type'), path).toContain('application/json')
  return response.json()
}

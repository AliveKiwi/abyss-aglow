/** Created by AA-028. Modified by AA-041. */
export function trackBalance(session: { balance: number }) {
  const writes: number[] = []
  let balance = session.balance
  Object.defineProperty(session, 'balance', {
    /** Created by AA-028. */
    get: () => balance,
    /** Created by AA-028. */
    set(value: number) {
      writes.push(value)
      balance = value
    },
  })
  return writes
}

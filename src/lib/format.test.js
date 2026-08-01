// Unit tests for the pure money/format helpers. These back the dollar payout
// preview, the loss→invested split, and the growth projection, so correctness
// matters. Run with `npm test` (Node's built-in runner).

import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  formatUSD,
  payoutDollars,
  profitDollars,
  lossSplit,
  futureValue,
  priceToMultiplier,
  marketStatus,
  isMarketClosed,
} from './format.js'

test('formatUSD renders cents and tolerates bad input', () => {
  assert.equal(formatUSD(42), '$42.00')
  assert.equal(formatUSD(42.5), '$42.50')
  assert.equal(formatUSD(undefined), '$0.00') // guarded — no throw
  assert.equal(formatUSD(null), '$0.00')
})

test('payout/profit dollars are stake × (1/price), minus the stake for profit', () => {
  assert.equal(payoutDollars(100, 0.25), 400) // 4× at 25%
  assert.equal(profitDollars(100, 0.25), 300)
  assert.equal(payoutDollars(80, 0.48), 166.67) // rounded to cents
  assert.equal(priceToMultiplier(0), 0) // guarded — no divide-by-zero
})

test('lossSplit routes stake minus the fee', () => {
  assert.deepEqual(lossSplit(100), { routed: 95, fee: 5 })
  assert.deepEqual(lossSplit(80), { routed: 76, fee: 4 })
  // The two halves always reconstruct the stake.
  const { routed, fee } = lossSplit(37.5)
  assert.equal(routed + fee, 37.5)
})

test('futureValue compounds yearly and handles bad input', () => {
  assert.equal(futureValue(100, 0.07, 0), 100)
  assert.equal(futureValue(1000, 0.07, 10), 1967.15) // 1000 × 1.07^10
  assert.equal(futureValue(undefined, 0.07, 10), 0) // guarded
})

test('marketStatus is date-driven', () => {
  const iso = (offsetDays) => {
    const d = new Date()
    d.setHours(12, 0, 0, 0)
    d.setDate(d.getDate() + offsetDays)
    return d.toISOString().slice(0, 10)
  }
  assert.equal(marketStatus(iso(30)), 'open')
  assert.equal(marketStatus(iso(2)), 'closing-soon')
  assert.equal(marketStatus(iso(-1)), 'closed')
  assert.equal(isMarketClosed(iso(-1)), true)
  assert.equal(isMarketClosed(iso(10)), false)
})

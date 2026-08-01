import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeFinnhubQuote, normalizeSymbol } from './stocks.js'

test('stock symbols are normalized and validated at the boundary', () => {
  assert.equal(normalizeSymbol(' vti '), 'VTI')
  assert.equal(normalizeSymbol('BRK.B'), 'BRK.B')
  assert.equal(normalizeSymbol('bad ticker'), null)
  assert.equal(normalizeSymbol(''), null)
})

test('Finnhub quotes require a real price and timestamp', () => {
  assert.deepEqual(normalizeFinnhubQuote('VTI', {
    c: 310.25, d: 1.2, dp: 0.39, h: 311, l: 307, o: 308, pc: 309.05, t: 1785542400,
  }), {
    symbol: 'VTI',
    price: 310.25,
    change: 1.2,
    changePercent: 0.39,
    high: 311,
    low: 307,
    open: 308,
    previousClose: 309.05,
    asOf: '2026-08-01T00:00:00.000Z',
  })
  assert.equal(normalizeFinnhubQuote('NOPE', { c: 0, t: 1785542400 }), null)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { handleRequest } from './index.js'

test('server-side quote proxy uses its secret without returning it', async () => {
  const seen = []
  const response = await handleRequest(
    new Request('https://upside.test/api/quotes?symbols=AAPL,VTI'),
    { FINNHUB_API_KEY: 'hidden-key' },
    async (url, init) => {
      seen.push({ url, token: init.headers['X-Finnhub-Token'] })
      return Response.json({ c: 200, t: 1785542400 })
    },
  )
  assert.equal(response.status, 200)
  assert.deepEqual(seen.map(({ token }) => token), ['hidden-key', 'hidden-key'])
  assert.equal((await response.text()).includes('hidden-key'), false)
})

test('sports proxy injects TheSportsDB secret only into the upstream request', async () => {
  let upstream
  const response = await handleRequest(
    new Request('https://upside.test/api/sports/sportsdb?operation=eventsnextleague&id=4460'),
    { THESPORTSDB_API_KEY: 'hidden-key' },
    async (url) => {
      upstream = url
      return Response.json({ events: [] })
    },
  )
  assert.equal(response.status, 200)
  assert.match(upstream, /\/hidden-key\/eventsnextleague\.php/)
  assert.equal((await response.text()).includes('hidden-key'), false)
})

test('proxy rejects malformed and oversized public requests', async () => {
  const invalidSports = await handleRequest(new Request('https://upside.test/api/sports/espn?path=https://evil.test&dates=today'), {})
  const tooManyQuotes = await handleRequest(new Request(`https://upside.test/api/quotes?symbols=${Array.from({ length: 11 }, (_, i) => `A${i}`).join(',')}`), { FINNHUB_API_KEY: 'x' })
  assert.equal(invalidSports.status, 400)
  assert.equal(tooManyQuotes.status, 400)
})

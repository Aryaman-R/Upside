import test from 'node:test'
import assert from 'node:assert/strict'
import {
  americanOddsProbability,
  marketsFromEspnEvent,
  marketFromSportsDbEvent,
} from './sports.js'

const source = { sport: 'Basketball', league: 'NBA', provider: 'espn', path: 'basketball/nba' }

function espnEvent(overrides = {}) {
  return {
    id: 'event-1',
    name: 'Away at Home',
    date: '2026-08-01T19:00:00Z',
    status: { type: { state: 'pre', completed: false, detail: 'Scheduled' } },
    competitions: [{
      id: 'competition-1',
      date: '2026-08-01T19:00:00Z',
      status: { type: { state: 'pre', completed: false, detail: 'Scheduled' } },
      competitors: [
        { id: 'home', homeAway: 'home', team: { displayName: 'Home' }, score: '0' },
        { id: 'away', homeAway: 'away', team: { displayName: 'Away' }, score: '0' },
      ],
      odds: [{ moneyline: { home: { close: { odds: '-150' } }, away: { close: { odds: '+130' } } } }],
    }],
    ...overrides,
  }
}

test('American odds convert to implied probabilities', () => {
  assert.equal(americanOddsProbability(-150), 0.6)
  assert.equal(americanOddsProbability(200), 1 / 3)
  assert.equal(americanOddsProbability('bad'), null)
})

test('ESPN matchup becomes a market with normalized live odds', () => {
  const [market] = marketsFromEspnEvent(espnEvent(), source, '2026-08-01T00:00:00Z')
  assert.equal(market.id, 'live-espn-competition-1')
  assert.equal(market.outcomes.length, 2)
  assert.ok(Math.abs(market.outcomes.reduce((sum, outcome) => sum + outcome.price, 0) - 1) < 0.0001)
  assert.equal(market.winnerOutcomeId, null)
})

test('ESPN final score identifies the official winning outcome', () => {
  const event = espnEvent()
  event.status.type = { state: 'post', completed: true, detail: 'Final' }
  event.competitions[0].status.type = event.status.type
  event.competitions[0].competitors[1].winner = true
  const [market] = marketsFromEspnEvent(event, source)
  assert.equal(market.state, 'post')
  assert.equal(market.winnerOutcomeId, 'away')
})

test('TheSportsDB final score identifies the official winner', () => {
  const market = marketFromSportsDbEvent({
    idEvent: '42',
    strTimestamp: '2026-08-01T19:00:00',
    strStatus: 'FT',
    strHomeTeam: 'Home',
    strAwayTeam: 'Away',
    idHomeTeam: 'home',
    idAwayTeam: 'away',
    intHomeScore: '2',
    intAwayScore: '3',
  }, { sport: 'Cricket', league: 'IPL', provider: 'sportsdb' })
  assert.equal(market.state, 'post')
  assert.equal(market.winnerOutcomeId, 'away')
})

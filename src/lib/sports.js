const ESPN_BASE = 'https://site.api.espn.com/apis/site/v2/sports'
const SPORTS_DB_BASE = 'https://www.thesportsdb.com/api/v1/json'

export const SPORTS_SOURCES = [
  { sport: 'American Football', league: 'NFL', provider: 'espn', path: 'football/nfl', draw: true, drawPrice: 0.02 },
  { sport: 'Basketball', league: 'NBA', provider: 'espn', path: 'basketball/nba' },
  { sport: 'Basketball', league: 'WNBA', provider: 'espn', path: 'basketball/wnba' },
  { sport: 'Baseball', league: 'MLB', provider: 'espn', path: 'baseball/mlb' },
  { sport: 'Ice Hockey', league: 'NHL', provider: 'espn', path: 'hockey/nhl' },
  { sport: 'Soccer', league: 'Premier League', provider: 'espn', path: 'soccer/eng.1', draw: true },
  { sport: 'Soccer', league: 'Champions League', provider: 'espn', path: 'soccer/uefa.champions', draw: true },
  { sport: 'Tennis', league: 'ATP', provider: 'espn', path: 'tennis/atp' },
  { sport: 'Tennis', league: 'WTA', provider: 'espn', path: 'tennis/wta' },
  { sport: 'Golf', league: 'PGA Tour', provider: 'espn', path: 'golf/pga', tournament: true },
  { sport: 'MMA', league: 'UFC', provider: 'espn', path: 'mma/ufc', draw: true, drawPrice: 0.03 },
  { sport: 'Cricket', league: 'Indian Premier League', provider: 'sportsdb', leagueId: '4460', draw: true },
  { sport: 'Rugby', league: 'English Premiership Rugby', provider: 'sportsdb', leagueId: '4414', draw: true },
  { sport: 'Volleyball', league: 'Italian Volleyball League', provider: 'sportsdb', leagueId: '4544' },
  { sport: 'Motorsport', league: 'Formula 1', provider: 'sportsdb', leagueId: '4370', completion: true },
]

export const SPORT_FILTERS = ['All', ...new Set(SPORTS_SOURCES.map(({ sport }) => sport))]

const finishedStatuses = new Set(['FT', 'AET', 'AOT', 'AP', 'AW'])
const canceledStatuses = new Set(['CANC', 'POST', 'ABD'])

function dateKey(date) {
  return new Date(date).toISOString().slice(0, 10).replaceAll('-', '')
}

function competitorName(competitor) {
  return competitor.team?.displayName || competitor.athlete?.displayName || competitor.displayName || 'Unknown'
}

function normalizedPrices(values) {
  const valid = values.map((value) => (Number.isFinite(value) && value > 0 ? value : 1))
  const total = valid.reduce((sum, value) => sum + value, 0)
  return valid.map((value) => Math.max(0.02, Math.min(0.98, value / total)))
}

export function americanOddsProbability(value) {
  const odds = Number(value)
  if (!Number.isFinite(odds) || odds === 0) return null
  return odds > 0 ? 100 / (odds + 100) : -odds / (-odds + 100)
}

function espnPrices(competition, competitors, source) {
  const moneyline = competition.odds?.[0]?.moneyline
  const values = competitors.map((competitor) => {
    const side = competitor.homeAway === 'home' ? moneyline?.home : moneyline?.away
    return americanOddsProbability(side?.close?.odds)
  })
  if (source.draw) {
    values.push(americanOddsProbability(moneyline?.draw?.close?.odds) || source.drawPrice || 0.2)
  }
  return normalizedPrices(values)
}

function scoreLabel(competitors, state) {
  if (state === 'pre') return null
  return competitors.map((competitor) => `${competitorName(competitor)} ${competitor.score ?? '–'}`).join(' · ')
}

function completionMarket({ id, name, date, state, detail, source, receivedAt, winnerOutcomeId = state === 'post' ? 'yes' : null }) {
  const completed = state === 'post'
  return {
    id,
    sourceEventId: id.split('-').at(-1),
    provider: source.provider,
    providerPath: source.path,
    category: 'Sports',
    sport: source.sport,
    league: source.league,
    question: `Will ${name} finish as scheduled?`,
    closeDate: date,
    eventDate: date,
    volume: 0,
    state,
    statusDetail: detail,
    updatedAt: receivedAt,
    winnerOutcomeId: completed ? winnerOutcomeId : null,
    outcomes: [
      { id: 'yes', label: 'Yes', price: 0.95 },
      { id: 'no', label: 'No', price: 0.05 },
    ],
  }
}

function tournamentMarket(event, competition, source, receivedAt) {
  const competitors = competition.competitors || []
  const featured = competitors[0]
  if (!featured) return null
  const completed = Boolean(competition.status?.type?.completed || event.status?.type?.completed)
  const winner = completed ? competitors.find((competitor) => competitor.winner) : null
  const featuredId = String(featured.id)
  return {
    id: `live-espn-${competition.id || event.id}`,
    sourceEventId: String(event.id),
    provider: 'espn',
    providerPath: source.path,
    category: 'Sports',
    sport: source.sport,
    league: source.league,
    question: `Will ${competitorName(featured)} win ${event.name}?`,
    closeDate: competition.date || event.date,
    eventDate: competition.date || event.date,
    volume: 0,
    state: competition.status?.type?.state || event.status?.type?.state || 'pre',
    statusDetail: competition.status?.type?.detail || event.status?.type?.detail,
    score: scoreLabel(competitors.slice(0, 3), competition.status?.type?.state),
    updatedAt: receivedAt,
    winnerOutcomeId: completed ? (String(winner?.id) === featuredId ? featuredId : 'field') : null,
    outcomes: [
      { id: featuredId, label: competitorName(featured), price: 0.12 },
      { id: 'field', label: 'The field', price: 0.88 },
    ],
  }
}

export function marketsFromEspnEvent(event, source, receivedAt = new Date().toISOString()) {
  const markets = []
  for (const competition of event.competitions || []) {
    const competitors = competition.competitors || []
    if (source.tournament && competitors.length > 2) {
      const market = tournamentMarket(event, competition, source, receivedAt)
      if (market) markets.push(market)
      continue
    }
    if (competitors.length !== 2) continue

    const state = competition.status?.type?.state || event.status?.type?.state || 'pre'
    const completed = Boolean(competition.status?.type?.completed || event.status?.type?.completed)
    const draw = Boolean(source.draw)
    const prices = espnPrices(competition, competitors, source)
    let winnerOutcomeId = null
    if (completed) {
      const winner = competitors.find((competitor) => competitor.winner)
      winnerOutcomeId = winner ? String(winner.id) : draw ? 'draw' : null
    }
    const outcomes = competitors.map((competitor, index) => ({
      id: String(competitor.id),
      label: competitorName(competitor),
      price: prices[index],
    }))
    if (draw) outcomes.push({ id: 'draw', label: 'Draw', price: prices.at(-1) })

    markets.push({
      id: `live-espn-${competition.id || event.id}`,
      sourceEventId: String(event.id),
      provider: 'espn',
      providerPath: source.path,
      category: 'Sports',
      sport: source.sport,
      league: source.league,
      question: draw
        ? `What will the result be: ${competitors.map(competitorName).join(', ')}, or draw?`
        : `Who will win: ${competitors.map(competitorName).join(' or ')}?`,
      closeDate: competition.date || event.date,
      eventDate: competition.date || event.date,
      volume: 0,
      state,
      statusDetail: competition.status?.type?.detail || event.status?.type?.detail,
      score: scoreLabel(competitors, state),
      updatedAt: receivedAt,
      winnerOutcomeId,
      outcomes,
    })
  }

  if (markets.length === 0 && source.completion) {
    const race = event.competitions?.find((competition) => competition.type?.abbreviation === 'Race')
    const state = race?.status?.type?.state || event.status?.type?.state || 'pre'
    markets.push(completionMarket({
      id: `live-espn-${race?.id || event.id}`,
      name: event.name,
      date: race?.date || event.date,
      state,
      detail: race?.status?.type?.detail || event.status?.type?.detail,
      source,
      receivedAt,
    }))
  }
  return markets
}

export function marketFromSportsDbEvent(event, source, receivedAt = new Date().toISOString()) {
  const timestamp = event.strTimestamp || (event.dateEvent ? `${event.dateEvent}T${event.strTime || '00:00:00'}` : null)
  if (!timestamp) return null
  const date = timestamp.endsWith('Z') ? timestamp : `${timestamp}Z`
  const completed = finishedStatuses.has(event.strStatus)
  const canceled = canceledStatuses.has(event.strStatus)
  const hasTeams = Boolean(event.strHomeTeam && event.strAwayTeam)
  if (!hasTeams) {
    if (!source.completion) return null
    return completionMarket({
      id: `live-sportsdb-${event.idEvent}`,
      name: event.strEvent,
      date,
      state: completed || canceled ? 'post' : event.strStatus && event.strStatus !== 'NS' ? 'in' : 'pre',
      detail: event.strStatus || 'Scheduled',
      source,
      receivedAt,
      winnerOutcomeId: canceled ? 'no' : completed ? 'yes' : null,
    })
  }

  const homeScore = Number(event.intHomeScore)
  const awayScore = Number(event.intAwayScore)
  const draw = Boolean(source.draw)
  const outcomes = [
    { id: String(event.idHomeTeam || 'home'), label: event.strHomeTeam, price: draw ? 0.4 : 0.5 },
    { id: String(event.idAwayTeam || 'away'), label: event.strAwayTeam, price: draw ? 0.4 : 0.5 },
  ]
  if (draw) outcomes.push({ id: 'draw', label: 'Draw', price: 0.2 })
  let winnerOutcomeId = null
  if (completed && Number.isFinite(homeScore) && Number.isFinite(awayScore)) {
    winnerOutcomeId = homeScore === awayScore ? (draw ? 'draw' : null) : homeScore > awayScore ? outcomes[0].id : outcomes[1].id
  }
  const state = completed ? 'post' : event.strStatus && event.strStatus !== 'NS' ? 'in' : 'pre'
  return {
    id: `live-sportsdb-${event.idEvent}`,
    sourceEventId: String(event.idEvent),
    provider: 'sportsdb',
    category: 'Sports',
    sport: source.sport,
    league: source.league,
    question: draw
      ? `What will the result be: ${event.strHomeTeam}, ${event.strAwayTeam}, or draw?`
      : `Who will win: ${event.strHomeTeam} or ${event.strAwayTeam}?`,
    closeDate: date,
    eventDate: date,
    volume: 0,
    state,
    statusDetail: event.strStatus || 'Scheduled',
    score: state === 'pre' ? null : `${event.strHomeTeam} ${event.intHomeScore ?? '–'} · ${event.strAwayTeam} ${event.intAwayScore ?? '–'}`,
    updatedAt: receivedAt,
    winnerOutcomeId,
    outcomes,
  }
}

async function getJson(url, signal) {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`${response.status} from sports data provider`)
  return response.json()
}

export async function fetchSportsMarkets(openPositions = [], signal) {
  const now = new Date()
  const start = new Date(now.getTime() - 24 * 60 * 60 * 1000)
  const end = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000)
  const requests = SPORTS_SOURCES.map((source) => {
    const url = source.provider === 'espn'
      ? `${ESPN_BASE}/${source.path}/scoreboard?dates=${dateKey(start)}-${dateKey(end)}&limit=100`
      : `${SPORTS_DB_BASE}/${import.meta.env.VITE_THESPORTSDB_KEY || '123'}/eventsnextleague.php?id=${source.leagueId}`
    return getJson(url, signal).then((data) => ({ data, source, pinnedMarketId: null }))
  })

  for (const position of openPositions) {
    if (!position.provider || !position.sourceEventId) continue
    const source = SPORTS_SOURCES.find(({ provider, path, sport }) =>
      provider === position.provider && (path ? path === position.providerPath : sport === position.sport))
    if (!source) continue
    const url = source.provider === 'espn'
      ? `${ESPN_BASE}/${source.path}/scoreboard?dates=${dateKey(position.eventDate)}&limit=100`
      : `${SPORTS_DB_BASE}/${import.meta.env.VITE_THESPORTSDB_KEY || '123'}/lookupevent.php?id=${position.sourceEventId}`
    requests.push(getJson(url, signal).then((data) => ({ data, source, pinnedMarketId: position.marketId })))
  }

  const settled = await Promise.allSettled(requests)
  const successful = settled.filter(({ status }) => status === 'fulfilled')
  if (successful.length === 0) throw settled[0]?.reason || new Error('Sports data is unavailable')

  const receivedAt = new Date().toISOString()
  const byId = new Map()
  for (const { value: { data, source, pinnedMarketId } } of successful) {
    let markets = source.provider === 'espn'
      ? (data.events || []).flatMap((event) => marketsFromEspnEvent(event, source, receivedAt))
      : (data.events || []).map((event) => marketFromSportsDbEvent(event, source, receivedAt)).filter(Boolean)
    markets = pinnedMarketId
      ? markets.filter(({ id }) => id === pinnedMarketId)
      : markets.filter(({ state }) => state !== 'post').slice(0, 8)
    for (const market of markets) byId.set(market.id, market)
  }
  return [...byId.values()].sort((a, b) => new Date(a.eventDate) - new Date(b.eventDate))
}

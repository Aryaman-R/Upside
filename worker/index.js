const ESPN_BASE = 'https://site.api.espn.com/apis/site/v2/sports'
const SPORTS_DB_BASE = 'https://www.thesportsdb.com/api/v1/json'
const SYMBOL = /^[A-Z][A-Z0-9.-]{0,9}$/
const ESPN_PATH = /^[a-z0-9.-]+\/[a-z0-9.-]+$/
const ESPN_DATES = /^\d{8}(?:-\d{8})?$/

function json(data, init = {}) {
  const headers = new Headers(init.headers)
  headers.set('content-type', 'application/json; charset=utf-8')
  headers.set('x-content-type-options', 'nosniff')
  return new Response(JSON.stringify(data), { ...init, headers })
}

async function providerJson(url, init, fetchImpl) {
  const response = await fetchImpl(url, init)
  if (!response.ok) throw new Error(`Provider returned ${response.status}`)
  return response.json()
}

async function quotes(url, env, fetchImpl) {
  if (!env.FINNHUB_API_KEY) return json({ error: 'Market data is not configured' }, { status: 503 })
  const symbols = [...new Set((url.searchParams.get('symbols') || '').split(',').map((value) => value.trim().toUpperCase()).filter(Boolean))]
  if (symbols.length === 0 || symbols.length > 10 || symbols.some((symbol) => !SYMBOL.test(symbol))) {
    return json({ error: 'Provide 1 to 10 valid symbols' }, { status: 400 })
  }
  const results = await Promise.all(symbols.map(async (symbol) => ({
    symbol,
    data: await providerJson(`https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}`, {
      headers: { 'X-Finnhub-Token': env.FINNHUB_API_KEY },
    }, fetchImpl),
  })))
  return json({ quotes: results }, { headers: { 'cache-control': 'private, no-store' } })
}

async function sports(url, env, fetchImpl) {
  const provider = url.pathname.split('/').at(-1)
  let upstream
  if (provider === 'espn') {
    const path = url.searchParams.get('path') || ''
    const dates = url.searchParams.get('dates') || ''
    if (!ESPN_PATH.test(path) || !ESPN_DATES.test(dates)) return json({ error: 'Invalid sports request' }, { status: 400 })
    upstream = `${ESPN_BASE}/${path}/scoreboard?dates=${dates}&limit=100`
  } else if (provider === 'sportsdb') {
    if (!env.THESPORTSDB_API_KEY) return json({ error: 'Sports data is not configured' }, { status: 503 })
    const operation = url.searchParams.get('operation')
    const id = url.searchParams.get('id') || ''
    if (!['eventsnextleague', 'lookupevent'].includes(operation) || !/^\d+$/.test(id)) {
      return json({ error: 'Invalid sports request' }, { status: 400 })
    }
    upstream = `${SPORTS_DB_BASE}/${env.THESPORTSDB_API_KEY}/${operation}.php?id=${id}`
  } else {
    return json({ error: 'Unknown sports provider' }, { status: 404 })
  }
  const data = await providerJson(upstream, undefined, fetchImpl)
  return json(data, { headers: { 'cache-control': 'public, max-age=15, s-maxage=30' } })
}

export async function handleRequest(request, env, fetchImpl = fetch) {
  if (request.method !== 'GET') return json({ error: 'Method not allowed' }, { status: 405, headers: { allow: 'GET' } })
  const url = new URL(request.url)
  try {
    if (url.pathname === '/api/quotes') return await quotes(url, env, fetchImpl)
    if (url.pathname === '/api/sports/espn' || url.pathname === '/api/sports/sportsdb') return await sports(url, env, fetchImpl)
    return env.ASSETS ? env.ASSETS.fetch(request) : json({ error: 'Not found' }, { status: 404 })
  } catch (error) {
    console.error('Upstream data request failed', error instanceof Error ? error.message : error)
    return json({ error: 'Live data is temporarily unavailable' }, { status: 502 })
  }
}

export default {
  fetch(request, env) {
    return handleRequest(request, env)
  },
}

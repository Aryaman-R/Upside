export function normalizeSymbol(value) {
  const symbol = String(value || '').trim().toUpperCase()
  return /^[A-Z][A-Z0-9.-]{0,9}$/.test(symbol) ? symbol : null
}

export function normalizeFinnhubQuote(symbol, data) {
  const price = Number(data?.c)
  const timestamp = Number(data?.t)
  if (!(price > 0) || !(timestamp > 0)) return null
  return {
    symbol,
    price,
    change: Number(data.d) || 0,
    changePercent: Number(data.dp) || 0,
    high: Number(data.h) || price,
    low: Number(data.l) || price,
    open: Number(data.o) || price,
    previousClose: Number(data.pc) || price,
    asOf: new Date(timestamp * 1000).toISOString(),
  }
}

export async function fetchStockQuotes(requestedSymbols, signal) {
  const symbols = [...new Set(requestedSymbols.map(normalizeSymbol).filter(Boolean))]
  if (symbols.length === 0) return {}
  if (symbols.length > 10) throw new Error('Track up to 10 assets at a time')

  const response = await fetch(`/api/quotes?symbols=${symbols.map(encodeURIComponent).join(',')}`, { signal })
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || `Quote service returned ${response.status}`)
  const { quotes = [] } = await response.json()
  const results = quotes.map(({ symbol, data }) => normalizeFinnhubQuote(symbol, data))
  return Object.fromEntries(results.filter(Boolean).map((quote) => [quote.symbol, quote]))
}

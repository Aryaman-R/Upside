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

  if (isSupabaseConfigured) {
    const { data, error } = await supabase.functions.invoke('market-data', { body: { symbols } })
    if (error) throw error
    return Object.fromEntries((data.quotes || []).map((quote) => [quote.symbol, quote]))
  }

  const apiKey = import.meta.env.VITE_FINNHUB_API_KEY
  if (!apiKey) throw new Error('Add Supabase market-data or VITE_FINNHUB_API_KEY to load real quotes')
  const results = await Promise.all(symbols.map(async (symbol) => {
    const response = await fetch(`https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}`, {
      headers: { 'X-Finnhub-Token': apiKey },
      signal,
    })
    if (!response.ok) throw new Error(`Quote service returned ${response.status}`)
    return normalizeFinnhubQuote(symbol, await response.json())
  }))
  return Object.fromEntries(results.filter(Boolean).map((quote) => [quote.symbol, quote]))
}
import { supabase, isSupabaseConfigured } from './supabase.js'

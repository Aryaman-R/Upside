const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function symbol(value: unknown): string | null {
  const normalized = String(value || '').trim().toUpperCase()
  return /^[A-Z][A-Z0-9.-]{0,9}$/.test(normalized) ? normalized : null
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405, headers: corsHeaders })

  try {
    const requested = (await request.json()).symbols
    const symbols = [...new Set(
      (Array.isArray(requested) ? requested : []).map(symbol).filter((value): value is string => Boolean(value)),
    )]
    if (symbols.length === 0 || symbols.length > 10) {
      return Response.json({ error: 'Provide 1–10 valid US ticker symbols' }, { status: 400, headers: corsHeaders })
    }
    const apiKey = Deno.env.get('FINNHUB_API_KEY')
    if (!apiKey) return Response.json({ error: 'Quote service is not configured' }, { status: 503, headers: corsHeaders })

    const quotes = (await Promise.all(symbols.map(async (ticker) => {
      const response = await fetch(`https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(ticker)}`, {
        headers: { 'X-Finnhub-Token': apiKey },
      })
      if (!response.ok) return null
      const data = await response.json()
      if (!(data.c > 0) || !(data.t > 0)) return null
      return {
        symbol: ticker,
        price: data.c,
        change: data.d || 0,
        changePercent: data.dp || 0,
        high: data.h || data.c,
        low: data.l || data.c,
        open: data.o || data.c,
        previousClose: data.pc || data.c,
        asOf: new Date(data.t * 1000).toISOString(),
      }
    }))).filter(Boolean)

    return Response.json({ quotes }, {
      headers: { ...corsHeaders, 'Cache-Control': 'public, max-age=15', 'Content-Type': 'application/json' },
    })
  } catch {
    return Response.json({ error: 'Invalid request' }, { status: 400, headers: corsHeaders })
  }
})

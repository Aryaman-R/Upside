import { useState } from 'react'
import { Link } from 'react-router-dom'
import Card from '../components/ui/Card.jsx'
import Button from '../components/ui/Button.jsx'
import Badge from '../components/ui/Badge.jsx'
import PageHeader from '../components/ui/PageHeader.jsx'
import StatTile from '../components/ui/StatTile.jsx'
import { useApp } from '../context/AppContext.jsx'
import { formatDateTime, formatUSD } from '../lib/format.js'
import { fetchStockQuotes, normalizeSymbol } from '../lib/stocks.js'

const SUGGESTIONS = ['VTI', 'SPY', 'QQQ', 'AAPL', 'MSFT', 'NVDA', 'AMZN', 'TSLA']

export default function RothIra() {
  const {
    destinations, ira, stockQuotes, stockStatus, stockError,
    iraMarketValue, iraGain, dispatch, refreshStocks,
  } = useApp()
  const [symbol, setSymbol] = useState('VTI')
  const [amount, setAmount] = useState('')
  const [preview, setPreview] = useState(null)
  const [lookupStatus, setLookupStatus] = useState('idle')
  const [lookupError, setLookupError] = useState(null)
  const roth = destinations.find(({ kind }) => kind === 'roth_ira')

  async function lookup(ticker = symbol) {
    const normalized = normalizeSymbol(ticker)
    setPreview(null)
    setLookupError(null)
    if (!normalized) {
      setLookupError('Enter a valid US ticker, such as VTI or AAPL')
      return
    }
    setSymbol(normalized)
    setLookupStatus('loading')
    try {
      const quote = (await fetchStockQuotes([normalized]))[normalized]
      if (!quote) throw new Error(`No current quote found for ${normalized}`)
      setPreview(quote)
      setLookupStatus('live')
    } catch (error) {
      setLookupError(error.message)
      setLookupStatus('error')
    }
  }

  function buy() {
    const dollars = Number(amount)
    if (!preview || !(dollars > 0 && dollars <= ira.cash)) return
    dispatch({
      type: 'BUY_IRA_ASSET',
      payload: { symbol: preview.symbol, amount: dollars, price: preview.price },
    })
    setAmount('')
    setPreview(null)
  }

  if (!roth) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Simulated investing" title="Roth IRA" subtitle="Build a portfolio with real market quotes and simulated dollars." />
        <Card className="space-y-3 text-center">
          <p className="font-semibold text-slate-100">Connect a simulated Roth IRA first</p>
          <p className="text-sm text-slate-400">Once connected, redirected losses become cash you can invest in stocks or ETFs.</p>
          <Link to="/connect"><Button>Connect Roth IRA</Button></Link>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Simulated investing"
        title="Roth IRA"
        subtitle="Choose real stocks or ETFs. Quotes update live; trades and every dollar remain a simulation."
      />

      <Card className="border-brand-500/25 bg-brand-500/[0.06] text-sm text-slate-300">
        Market prices are real data from Finnhub. This is not a brokerage account, no order is submitted, and no real money moves.
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatTile label="Portfolio value" value={iraMarketValue} format={formatUSD} icon="trendingUp" animate />
        <StatTile label="Available cash" value={ira.cash} format={formatUSD} icon="coins" animate />
        <StatTile
          label="Market return"
          value={iraGain}
          format={formatUSD}
          icon={iraGain >= 0 ? 'trendingUp' : 'trendingDown'}
          tone={iraGain >= 0 ? 'positive' : 'negative'}
          animate
        />
      </div>

      <Card className="space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-100">Choose a stock or ETF</h2>
          <p className="text-sm text-slate-400">Enter any US-listed ticker, check its current quote, then invest available IRA cash.</p>
        </div>
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(event) => { event.preventDefault(); lookup() }}
        >
          <label className="flex-1 text-sm text-slate-300">
            Ticker
            <input
              value={symbol}
              onChange={(event) => { setSymbol(event.target.value.toUpperCase()); setPreview(null) }}
              maxLength={10}
              autoCapitalize="characters"
              className="input mt-1 w-full uppercase"
              placeholder="VTI"
            />
          </label>
          <Button type="submit" className="self-end" disabled={lookupStatus === 'loading'}>
            {lookupStatus === 'loading' ? 'Checking…' : 'Get live quote'}
          </Button>
        </form>
        <div className="flex flex-wrap gap-2" aria-label="Popular ticker suggestions">
          {SUGGESTIONS.map((ticker) => (
            <button
              key={ticker}
              type="button"
              onClick={() => lookup(ticker)}
              className="rounded-lg border border-white/10 px-2.5 py-1 text-xs text-slate-300 hover:border-brand-400/50 hover:text-brand-200"
            >
              {ticker}
            </button>
          ))}
        </div>
        {lookupError && <p role="alert" className="text-sm text-amber-300">{lookupError}</p>}
        {preview && (
          <div className="grid gap-3 rounded-xl border border-brand-500/20 bg-brand-500/[0.05] p-4 sm:grid-cols-[1fr_10rem_auto] sm:items-end">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-lg font-bold text-slate-50">{preview.symbol}</p>
                <Badge tone="win">Live</Badge>
              </div>
              <p className="text-2xl font-extrabold tabular-nums text-brand-200">{formatUSD(preview.price)}</p>
              <p className={preview.change >= 0 ? 'text-xs text-emerald-300' : 'text-xs text-rose-300'}>
                {preview.change >= 0 ? '+' : ''}{formatUSD(preview.change)} ({preview.changePercent.toFixed(2)}%) today
              </p>
            </div>
            <label className="text-sm text-slate-300">
              Amount
              <div className="relative mt-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">$</span>
                <input
                  type="number"
                  min="1"
                  max={ira.cash}
                  step="0.01"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  className="input w-full pl-7"
                />
              </div>
            </label>
            <Button onClick={buy} disabled={!(Number(amount) > 0 && Number(amount) <= ira.cash)}>Buy</Button>
          </div>
        )}
      </Card>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-100">Holdings</h2>
          {ira.holdings.length > 0 && (
            <Button size="sm" variant="ghost" onClick={refreshStocks} disabled={stockStatus === 'loading'}>Refresh quotes</Button>
          )}
        </div>
        {stockError && <p role="alert" className="text-sm text-amber-300">{stockError}</p>}
        {ira.holdings.length === 0 ? (
          <Card className="text-sm text-slate-400">No holdings yet. Look up a ticker above and invest some of your simulated Roth IRA cash.</Card>
        ) : (
          <Card padding="none" className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/5 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">Asset</th><th className="px-3 py-3 text-right">Shares</th>
                  <th className="px-3 py-3 text-right">Price</th><th className="px-3 py-3 text-right">Value</th><th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {ira.holdings.map((holding) => {
                  const quote = stockQuotes[holding.symbol]
                  const price = quote?.price || holding.averageCost
                  const value = holding.shares * price
                  const gain = value - holding.costBasis
                  return (
                    <tr key={holding.symbol}>
                      <td className="px-4 py-3"><span className="font-bold text-slate-100">{holding.symbol}</span>{quote && <Badge className="ml-2" tone="win">Live</Badge>}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-slate-300">{holding.shares.toFixed(6)}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-slate-300">{formatUSD(price)}</td>
                      <td className="px-3 py-3 text-right"><p className="font-semibold tabular-nums text-slate-100">{formatUSD(value)}</p><p className={gain >= 0 ? 'text-xs text-emerald-300' : 'text-xs text-rose-300'}>{gain >= 0 ? '+' : ''}{formatUSD(gain)}</p></td>
                      <td className="px-4 py-3 text-right"><Button size="sm" variant="ghost" disabled={!quote} onClick={() => dispatch({ type: 'SELL_IRA_ASSET', payload: { symbol: holding.symbol, price: quote.price } })}>Sell all</Button></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </Card>
        )}
        {Object.values(stockQuotes)[0]?.asOf && <p className="text-xs text-slate-500">Quotes as of {formatDateTime(Object.values(stockQuotes)[0].asOf)}.</p>}
      </section>
    </div>
  )
}

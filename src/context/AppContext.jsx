import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { loadState, saveState } from '../lib/storage.js'
import { getMarketById as getStaticMarketById } from '../data/markets.js'
import { fetchSportsMarkets } from '../lib/sports.js'
import { fetchStockQuotes } from '../lib/stocks.js'
import { dayKey } from '../lib/format.js'
import { useAuth } from './AuthContext.jsx'
import { pullState, pushState } from '../lib/cloudSync.js'
import {
  reducer,
  createInitialState,
  migrateState,
  inCooloff,
  stakeRemainingToday,
  stakedToday,
  defaultDestination,
  SCHEMA_VERSION,
} from './reducer.js'

/**
 * AppContext is the single source of truth for everything the user does:
 *   - their play-points balance and open/closed positions
 *   - the "Money Kept" savings tracker (redirected gambling impulses)
 *   - the urge-intervention journal
 *   - self-imposed responsible-gambling limits (stake cap, cool-off)
 *   - the social graph (friends, groups, challenges)
 *
 * All state mutation lives in ./reducer.js (a pure, unit-tested module). This
 * file is just the React glue: hydration, persistence, and derived values.
 */

export { SCHEMA_VERSION }

// Round dollars to cents so summed derived values never show float drift.
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100

const AppStateContext = createContext(null)

export function AppProvider({ children }) {
  // Hydrate from localStorage if present, else use the seeded initial state.
  const [state, dispatch] = useReducer(reducer, undefined, () => {
    const loaded = loadState()
    return loaded ? migrateState(loaded) : createInitialState()
  })
  const [sportsMarkets, setSportsMarkets] = useState([])
  const [sportsStatus, setSportsStatus] = useState('loading')
  const [sportsError, setSportsError] = useState(null)
  const [sportsRefresh, setSportsRefresh] = useState(0)
  const [stockQuotes, setStockQuotes] = useState({})
  const [stockStatus, setStockStatus] = useState('idle')
  const [stockError, setStockError] = useState(null)
  const [stockRefresh, setStockRefresh] = useState(0)

  // Persist on every change (optional convenience — see lib/storage.js).
  useEffect(() => {
    saveState(state)
  }, [state])

  // Advance the engagement streak once per app load (no-op if already today).
  useEffect(() => {
    dispatch({ type: 'CHECK_IN' })
  }, [])

  // Real schedules and scores stay ephemeral; only the user's simulated
  // positions are persisted. Final provider results settle matching positions.
  useEffect(() => {
    const controller = new AbortController()
    let active = true
    async function refresh() {
      if (sportsMarkets.length === 0) setSportsStatus('loading')
      try {
        const markets = await fetchSportsMarkets(
          state.positions.filter((position) => position.status === 'open' && position.provider),
          controller.signal,
        )
        if (!active) return
        setSportsMarkets(markets)
        setSportsStatus('live')
        setSportsError(null)
      } catch (error) {
        if (!active || error.name === 'AbortError') return
        setSportsStatus('error')
        setSportsError(error.message)
      }
    }
    refresh()
    const timer = setInterval(refresh, 60_000)
    const onVisibility = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      active = false
      controller.abort()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.positions, sportsRefresh])

  useEffect(() => {
    for (const market of sportsMarkets) {
      if (!market.winnerOutcomeId) continue
      if (!state.positions.some((position) => position.marketId === market.id && position.status === 'open')) continue
      dispatch({
        type: 'RESOLVE_MARKET',
        payload: { marketId: market.id, winningOutcomeId: market.winnerOutcomeId },
      })
    }
  }, [sportsMarkets, state.positions])

  const heldSymbols = state.ira.holdings.map(({ symbol }) => symbol).sort().join(',')
  useEffect(() => {
    if (!heldSymbols) {
      setStockQuotes({})
      setStockStatus('idle')
      setStockError(null)
      return undefined
    }
    const controller = new AbortController()
    let active = true
    async function refresh() {
      setStockStatus((status) => status === 'live' ? 'refreshing' : 'loading')
      try {
        const quotes = await fetchStockQuotes(heldSymbols.split(','), controller.signal)
        if (!active) return
        setStockQuotes(quotes)
        setStockStatus('live')
        setStockError(null)
      } catch (error) {
        if (!active || error.name === 'AbortError') return
        setStockStatus('error')
        setStockError(error.message)
      }
    }
    refresh()
    const timer = setInterval(refresh, 30_000)
    return () => {
      active = false
      controller.abort()
      clearInterval(timer)
    }
  }, [heldSymbols, stockRefresh])

  // --- Cloud sync (optional, offline-first) --------------------------------
  // 'local' (signed out / not configured) | 'syncing' | 'synced' | 'error'.
  const { configured, user } = useAuth()
  const [syncStatus, setSyncStatus] = useState('local')
  // Tracks which user we've started / finished the initial pull for, so the
  // debounced push never fires before the pull has reconciled state.
  const syncRef = useRef({ startedFor: null, readyFor: null })

  // On sign-in: pull the cloud snapshot if it exists, else upload the current
  // local state ("claim local progress"). Cloud wins on subsequent logins.
  useEffect(() => {
    if (!configured || !user) {
      syncRef.current = { startedFor: null, readyFor: null }
      setSyncStatus('local')
      return undefined
    }
    if (syncRef.current.startedFor === user.id) return undefined
    syncRef.current.startedFor = user.id
    let cancelled = false
    setSyncStatus('syncing')
    ;(async () => {
      try {
        const remote = await pullState(user.id)
        if (cancelled) return
        if (remote?.state && remote.state.__v != null) {
          dispatch({ type: 'HYDRATE', payload: { state: remote.state } })
        } else {
          await pushState(user.id, state) // first sign-in: claim local progress
        }
        if (!cancelled) {
          syncRef.current.readyFor = user.id
          setSyncStatus('synced')
        }
      } catch (err) {
        console.warn('[upside] cloud pull failed:', err)
        if (!cancelled) setSyncStatus('error')
      }
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configured, user])

  // While signed in, push state changes to the cloud (debounced).
  useEffect(() => {
    if (!configured || !user || syncRef.current.readyFor !== user.id) return undefined
    const t = setTimeout(async () => {
      try {
        await pushState(user.id, state)
        setSyncStatus('synced')
      } catch (err) {
        console.warn('[upside] cloud push failed:', err)
        setSyncStatus('error')
      }
    }, 800)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, user, configured])

  // Derived values used across pages, memoized for cheap re-use.
  const derived = useMemo(() => {
    const openPositions = state.positions.filter((p) => p.status === 'open')
    const settledPositions = state.positions.filter((p) => p.status !== 'open')
    // Dollars currently locked in open predictions.
    const atStake = round2(openPositions.reduce((sum, p) => sum + p.stake, 0))
    const savingsProgress = Math.min(
      1,
      state.savings.goal ? state.savings.total / state.savings.goal : 0,
    )
    const totalGames = state.stats.wins + state.stats.losses
    const winRate = totalGames ? state.stats.wins / totalGames : 0
    const canClaimDaily = state.lastAllowanceClaim !== dayKey()

    const dest = defaultDestination(state)
    const fundingConnected = Boolean(state.funding?.connected)
    const hasDestination = state.destinations.length > 0
    // The user has finished linking accounts once they can both fund and route.
    const accountsConnected = fundingConnected && hasDestination
    const iraMarketValue = round2(state.ira.cash + state.ira.holdings.reduce((sum, holding) =>
      sum + holding.shares * (stockQuotes[holding.symbol]?.price || holding.averageCost), 0))
    const iraGain = round2(iraMarketValue - state.ira.contributions)
    const investedCurrentValue = round2(state.savings.total - state.ira.contributions + iraMarketValue)
    // Everything the user is worth on Upside, including current IRA prices.
    const netWorth = round2(state.balance + investedCurrentValue)

    return {
      openPositions,
      settledPositions,
      atStake,
      savingsProgress,
      winRate,
      canClaimDaily,
      defaultDest: dest,
      fundingConnected,
      hasDestination,
      accountsConnected,
      netWorth,
      iraMarketValue,
      iraGain,
      investedCurrentValue,
      cooloffActive: inCooloff(state),
      stakeRemaining: stakeRemainingToday(state),
      stakedToday: stakedToday(state),
    }
  }, [state, stockQuotes])

  // Helper to check whether a market is resolved (so the UI can disable it).
  const isMarketResolved = (marketId) => Boolean(state.resolvedMarkets[marketId])
  const getMarketById = (marketId) =>
    sportsMarkets.find((market) => market.id === marketId) || getStaticMarketById(marketId)

  const value = useMemo(
    () => ({
      ...state,
      ...derived,
      dispatch,
      isMarketResolved,
      getMarketById,
      sportsMarkets,
      sportsStatus,
      sportsError,
      refreshSports: () => setSportsRefresh((value) => value + 1),
      stockQuotes,
      stockStatus,
      stockError,
      refreshStocks: () => setStockRefresh((value) => value + 1),
      syncStatus,
      cloudConfigured: configured,
      cloudUser: user,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, derived, syncStatus, configured, user, sportsMarkets, sportsStatus, sportsError, stockQuotes, stockStatus, stockError],
  )

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
}

/** Access the global app state + dispatch. Must be used under <AppProvider>. */
export function useApp() {
  const ctx = useContext(AppStateContext)
  if (!ctx) throw new Error('useApp must be used within <AppProvider>')
  return ctx
}

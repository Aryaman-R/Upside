import { Routes, Route, Navigate } from 'react-router-dom'
import { Suspense, lazy } from 'react'
import Layout from './components/layout/Layout.jsx'
import Dashboard from './pages/Dashboard.jsx'

// Route pages are code-split so the initial JS bundle stays small and first
// paint is fast. The landing Dashboard is eager (no fallback flash on load);
// every other page loads on demand. The guided tour re-measures its anchors on
// an interval, so it tolerates the brief lazy-load when it navigates.
const Markets = lazy(() => import('./pages/Markets.jsx'))
const Portfolio = lazy(() => import('./pages/Portfolio.jsx'))
const Insights = lazy(() => import('./pages/Insights.jsx'))
const Social = lazy(() => import('./pages/Social.jsx'))
const Leaderboard = lazy(() => import('./pages/Leaderboard.jsx'))
const MoneyKept = lazy(() => import('./pages/MoneyKept.jsx'))
const ConnectAccounts = lazy(() => import('./pages/ConnectAccounts.jsx'))
const Settings = lazy(() => import('./pages/Settings.jsx'))
const Plus = lazy(() => import('./pages/Plus.jsx'))

// Brief, unobtrusive placeholder while a route chunk loads.
function PageFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <svg className="h-6 w-6 animate-spin text-brand-400" viewBox="0 0 24 24" fill="none" aria-hidden>
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
        <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </div>
  )
}

// Top-level app shell + client-side routes. All state lives in <AppProvider>
// (mounted in main.jsx), so pages just read/dispatch via the useApp() hook.
export default function App() {
  return (
    <Layout>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/markets" element={<Markets />} />
          <Route path="/portfolio" element={<Portfolio />} />
          <Route path="/insights" element={<Insights />} />
          <Route path="/social" element={<Social />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/money-kept" element={<MoneyKept />} />
          <Route path="/connect" element={<ConnectAccounts />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/plus" element={<Plus />} />
          {/* Unknown routes fall back to the dashboard. */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Layout>
  )
}

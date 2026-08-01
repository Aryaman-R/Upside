import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/layout/Layout.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Markets from './pages/Markets.jsx'
import Portfolio from './pages/Portfolio.jsx'
import Leaderboard from './pages/Leaderboard.jsx'
import MoneyKept from './pages/MoneyKept.jsx'
import Insights from './pages/Insights.jsx'
import Settings from './pages/Settings.jsx'
import Plus from './pages/Plus.jsx'
import Social from './pages/Social.jsx'
import ConnectAccounts from './pages/ConnectAccounts.jsx'
import RothIra from './pages/RothIra.jsx'

// Top-level app shell + client-side routes. All state lives in <AppProvider>
// (mounted in main.jsx), so pages just read/dispatch via the useApp() hook.
export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/markets" element={<Markets />} />
        <Route path="/sports" element={<Markets sportsOnly />} />
        <Route path="/portfolio" element={<Portfolio />} />
        <Route path="/insights" element={<Insights />} />
        <Route path="/social" element={<Social />} />
        <Route path="/leaderboard" element={<Leaderboard />} />
        <Route path="/money-kept" element={<MoneyKept />} />
        <Route path="/connect" element={<ConnectAccounts />} />
        <Route path="/roth-ira" element={<RothIra />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/plus" element={<Plus />} />
        {/* Unknown routes fall back to the dashboard. */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  )
}

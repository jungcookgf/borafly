import { useEffect } from 'react'
import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { StoreProvider, useStore } from './lib/store'
import { SyncProvider, useSync } from './lib/sync'
import { checkScheduleReminders } from './lib/notify'
import { loadGoogleScript } from './lib/google'
import { Icon, type IconName } from './components/Icon'
import { Toaster } from './components/ui'
import Home from './screens/Home'
import Study from './screens/Study'
import Courses from './screens/Courses'
import CourseDetail from './screens/CourseDetail'
import Calendar from './screens/Calendar'
import Schedule from './screens/Schedule'
import Settings from './screens/Settings'
import IdCardEditor from './screens/IdCardEditor'
import Onboarding from './screens/Onboarding'

const TABS: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Home', icon: 'home' },
  { to: '/study', label: 'Study', icon: 'book' },
  { to: '/courses', label: 'Courses', icon: 'folder' },
  { to: '/calendar', label: 'Calendar', icon: 'calendar' },
  { to: '/schedule', label: 'Schedule', icon: 'schedule' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
]

function TabBar() {
  return (
    <nav className="tabbar">
      {TABS.map((t) => (
        <NavLink key={t.to} to={t.to} end={t.to === '/'} className={({ isActive }) => (isActive ? 'on' : '')}>
          <Icon name={t.icon} size={22} stroke={1.7} className="tab-ic" />
          <span>{t.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}

function Background() {
  const { state } = useStore()
  // class reminders while the app is open
  useEffect(() => {
    checkScheduleReminders(state)
    const t = window.setInterval(() => checkScheduleReminders(state), 30_000)
    return () => window.clearInterval(t)
  }, [state])
  // load Google sign-in early so the popup opens straight from a tap (Safari needs that)
  useEffect(() => {
    loadGoogleScript().catch(() => {})
  }, [])
  return null
}

function ScrollTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

function SyncChip() {
  const { meta, status, error, syncNow } = useSync()
  if (!meta.enabled) return null
  if (status === 'needs-tap' && meta.dirty)
    return (
      <button className="sync-chip" onClick={() => syncNow(true)}>
        <Icon name="sync" size={16} stroke={2} /> Tap to save to Google
      </button>
    )
  if (status === 'error')
    return (
      <button className="sync-chip err" onClick={() => syncNow(true)} title={error}>
        <Icon name="warning" size={16} stroke={2} /> Sync failed · retry
      </button>
    )
  return null
}

function Shell() {
  const { state } = useStore()
  if (!state.settings.onboarded) return <Onboarding />
  return (
    <>
      <ScrollTop />
      <Background />
      <main className="app">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/study" element={<Study />} />
          <Route path="/courses" element={<Courses />} />
          <Route path="/courses/:id" element={<CourseDetail />} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/schedule" element={<Schedule />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/settings/id-card" element={<IdCardEditor />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      <TabBar />
      <SyncChip />
    </>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <SyncProvider>
          <Shell />
        </SyncProvider>
        <Toaster />
      </HashRouter>
    </StoreProvider>
  )
}

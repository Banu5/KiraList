import { useEffect, useLayoutEffect, useState } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { useLenis } from 'lenis/react'
import { useStore } from '@/store/useStore'
import { ScrollTrigger } from '@/lib/gsap'
import { accentFor } from '@/lib/constants'
import { SmoothScroll } from '@/components/fx/SmoothScroll'
import { Cursor } from '@/components/fx/Cursor'
import { InkBurst } from '@/components/fx/InkBurst'
import { Toasts } from '@/components/fx/Toasts'
import { AchievementReveal } from '@/components/fx/AchievementReveal'
import { IntroLoader } from '@/components/fx/IntroLoader'
import ClickSpark from '@/components/bits/ClickSpark'
import { Sidebar } from '@/components/layout/Sidebar'
import { Topbar } from '@/components/layout/Topbar'
import { MobileNav } from '@/components/layout/MobileNav'
import { CommandPalette } from '@/components/layout/CommandPalette'
import { TaskDrawer } from '@/components/tasks/TaskDrawer'
import { QuickAdd } from '@/components/tasks/QuickAdd'
import { usePointerGlow } from '@/components/kit'
import { InvitePrompt } from '@/components/account/InvitePrompt'
import { UnsentPrompt } from '@/components/account/useSignOut'
import { openCloud, useCloud } from '@/cloud/useCloud'
import { FocusTicker } from '@/components/fx/FocusTicker'
import Login from '@/pages/Login'
import Welcome from '@/pages/Welcome'
import Dashboard from '@/pages/Dashboard'
import TasksPage from '@/pages/Tasks'
import Kanban from '@/pages/Kanban'
import CalendarPage from '@/pages/Calendar'
import Boards from '@/pages/Boards'
import Projects from '@/pages/Projects'
import ProjectDetail from '@/pages/ProjectDetail'
import Goals from '@/pages/Goals'
import Focus from '@/pages/Focus'
import Analytics from '@/pages/Analytics'
import ActivityPage from '@/pages/Activity'
import SettingsPage from '@/pages/Settings'
import NotFound from '@/pages/NotFound'

/** Rendered ahead of the page, so the scroll is back at the top before the page measures itself. */
function ScrollToTop({ path }: { path: string }) {
  const lenis = useLenis()
  useLayoutEffect(() => {
    lenis?.scrollTo(0, { immediate: true, force: true })
    window.scrollTo(0, 0)
    const f = requestAnimationFrame(() => ScrollTrigger.refresh())
    return () => cancelAnimationFrame(f)
  }, [path])
  return null
}

/** Every page is already in memory, so changing page is immediate: no cover, just a short fade. */
function PageRoutes() {
  const { pathname } = useLocation()
  return (
    <>
      <ScrollToTop path={pathname} />
      <div key={pathname} className="page-in">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/tasks" element={<TasksPage mode="mine" />} />
          <Route path="/kanban" element={<Kanban />} />
          <Route path="/shared" element={<TasksPage mode="shared" />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/boards" element={<Boards />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/projects/:id" element={<ProjectDetail />} />
          <Route path="/goals" element={<Goals />} />
          <Route path="/focus" element={<Focus />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/activity" element={<ActivityPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </div>
    </>
  )
}

function Shell() {
  usePointerGlow()
  // these two fill the screen exactly, so they carry no bottom padding on laptops
  const fitted = ['/', '/kanban'].includes(useLocation().pathname)
  return (
    <div className="relative">
      <Sidebar />
      <div className="app-main min-h-[100dvh]">
        <Topbar />
        <main id="main" className={fitted ? 'relative pb-32 md:pb-16 fit:pb-0' : 'relative pb-32 md:pb-16'}>
          <PageRoutes />
        </main>
      </div>
      <MobileNav />
      <FocusTicker />
      <TaskDrawer />
      <QuickAdd />
      <CommandPalette />
      <InvitePrompt />
      <UnsentPrompt />
    </div>
  )
}

export default function App() {
  const phase = useCloud(s => s.phase)
  const inside = phase === 'device' || phase === 'ready'
  const me = useStore(s => (inside ? s.currentUser : null))
  const prefs = useStore(s => s.prefs)
  const accent = useStore(s => (inside && s.currentUser ? s.users[s.currentUser]?.accent : undefined))
  const [intro, setIntro] = useState(() => !sessionStorage.getItem('kl-intro'))

  useEffect(() => {
    const el = document.documentElement
    el.dataset.user = me ?? 'banis'
    el.dataset.motion = prefs.motion
    const a = accent ? accentFor(accent) : null
    if (a) {
      el.style.setProperty('--accent', a.color)
      el.style.setProperty('--accent-soft', a.soft)
      el.style.setProperty('--accent-deep', a.deep)
      el.style.setProperty('--on-accent', a.id === 'crimson' ? '#ffffff' : '#0b0b0d') // whichever reads best on it
    } else ['--accent', '--accent-soft', '--accent-deep', '--on-accent'].forEach(v => el.style.removeProperty(v))
  }, [me, prefs.motion, accent])

  useEffect(() => { void openCloud() }, [])
  useEffect(() => { requestAnimationFrame(() => ScrollTrigger.refresh()) }, [me])

  return (
    <SmoothScroll>
      <ClickSpark sparkColor={['#d4162c', '#ebe4d6']} sparkCount={9} sparkRadius={22} sparkSize={9} duration={480} shape="streak">
        {me ? <Shell key={me} /> : inside ? <Login /> : <Welcome />}
      </ClickSpark>
      {intro && <IntroLoader onDone={() => { sessionStorage.setItem('kl-intro', '1'); setIntro(false) }} />}
      <Cursor />
      <InkBurst />
      <Toasts />
      <AchievementReveal />
    </SmoothScroll>
  )
}

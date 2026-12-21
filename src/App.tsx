import { useEffect, useRef, useState } from 'react'
import { Route, Routes, useLocation, type Location } from 'react-router-dom'
import { useLenis } from 'lenis/react'
import { useStore } from '@/store/useStore'
import { ScrollTrigger, reducedMotion } from '@/lib/gsap'
import { ROUTE_TITLES, accentFor } from '@/lib/constants'
import { SmoothScroll } from '@/components/fx/SmoothScroll'
import { Cursor } from '@/components/fx/Cursor'
import { InkBurst } from '@/components/fx/InkBurst'
import { Toasts } from '@/components/fx/Toasts'
import { AchievementReveal } from '@/components/fx/AchievementReveal'
import { IntroLoader } from '@/components/fx/IntroLoader'
import { PageTransition, type TransitionHandle, type Variant } from '@/components/fx/PageTransition'
import ClickSpark from '@/components/bits/ClickSpark'
import { Sidebar } from '@/components/layout/Sidebar'
import { Topbar } from '@/components/layout/Topbar'
import { MobileNav } from '@/components/layout/MobileNav'
import { CommandPalette } from '@/components/layout/CommandPalette'
import { TaskDrawer } from '@/components/tasks/TaskDrawer'
import { QuickAdd } from '@/components/tasks/QuickAdd'
import { usePointerGlow } from '@/components/kit'
import { FocusTicker } from '@/components/fx/FocusTicker'
import Login from '@/pages/Login'
import Dashboard from '@/pages/Dashboard'
import TasksPage from '@/pages/Tasks'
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

const VARIANTS: Variant[] = ['panels', 'ink', 'page']
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)

function TransitionRoutes() {
  const location = useLocation()
  const [display, setDisplay] = useState<Location>(location)
  const pt = useRef<TransitionHandle>(null)
  const lenis = useLenis()

  useEffect(() => {
    if (location.pathname === display.pathname) { setDisplay(location); return }
    const reset = () => { lenis?.scrollTo(0, { immediate: true, force: true }); window.scrollTo(0, 0) }
    if (reducedMotion()) { setDisplay(location); reset(); return }
    const key = '/' + (location.pathname.split('/')[1] ?? '')
    const meta = ROUTE_TITLES[key] ?? { title: 'KiraList', kanji: '記' }
    const v = VARIANTS[hash(key) % VARIANTS.length]
    let cancelled = false
    ;(async () => {
      await pt.current!.cover(v, meta.title, meta.kanji)
      if (cancelled) return
      setDisplay(location)
      reset()
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
      ScrollTrigger.refresh()
      await pt.current!.reveal(v)
    })()
    return () => { cancelled = true }
  }, [location])

  return (
    <>
      <PageTransition ref={pt} />
      <Routes location={display}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/tasks" element={<TasksPage mode="mine" />} />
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
    </>
  )
}

function Shell() {
  usePointerGlow()
  const home = useLocation().pathname === '/'
  return (
    <div className="relative">
      <Sidebar />
      <div className="app-main min-h-[100dvh]">
        <Topbar />
        <main id="main" className={home ? 'relative pb-32 md:pb-16 fit:pb-0' : 'relative pb-32 md:pb-16'}>
          <TransitionRoutes />
        </main>
      </div>
      <MobileNav />
      <FocusTicker />
      <TaskDrawer />
      <QuickAdd />
      <CommandPalette />
    </div>
  )
}

export default function App() {
  const me = useStore(s => s.currentUser)
  const prefs = useStore(s => s.prefs)
  const accent = useStore(s => (s.currentUser ? s.users[s.currentUser]?.accent : undefined))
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
    } else ['--accent', '--accent-soft', '--accent-deep'].forEach(v => el.style.removeProperty(v))
  }, [me, prefs.motion, accent])

  useEffect(() => { requestAnimationFrame(() => ScrollTrigger.refresh()) }, [me])

  return (
    <SmoothScroll>
      <ClickSpark sparkColor={['#d4162c', '#ebe4d6']} sparkCount={9} sparkRadius={22} sparkSize={9} duration={480} shape="streak">
        {me ? <Shell key={me} /> : <Login />}
      </ClickSpark>
      {intro && <IntroLoader onDone={() => { sessionStorage.setItem('kl-intro', '1'); setIntro(false) }} />}
      <Cursor />
      <InkBurst />
      <Toasts />
      <AchievementReveal />
    </SmoothScroll>
  )
}

import { LayoutDashboard, NotebookPen, Users, CalendarDays, Columns3, Network, FolderKanban, Target, Crosshair, ChartSpline, ScrollText, Settings } from 'lucide-react'

export const NAV = [
  { group: 'Notebook', items: [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, kanji: '帳' },
    { to: '/tasks', label: 'All Tasks', icon: NotebookPen, kanji: '記' },
    { to: '/kanban', label: 'Kanban', icon: Columns3, kanji: '板' },
    { to: '/shared', label: 'Shared Tasks', icon: Users, kanji: '契' },
    { to: '/calendar', label: 'Calendar', icon: CalendarDays, kanji: '暦' },
    { to: '/boards', label: 'Investigation', icon: Network, kanji: '盤' },
  ] },
  { group: 'Plans', items: [
    { to: '/projects', label: 'Projects', icon: FolderKanban, kanji: '計' },
    { to: '/goals', label: 'Goals', icon: Target, kanji: '誓' },
    { to: '/focus', label: 'Focus Mode', icon: Crosshair, kanji: '集' },
  ] },
  { group: 'Insight', items: [
    { to: '/analytics', label: 'Analytics', icon: ChartSpline, kanji: '析' },
    { to: '/activity', label: 'Activity', icon: ScrollText, kanji: '跡' },
    { to: '/settings', label: 'Settings', icon: Settings, kanji: '設' },
  ] },
]
export const FLAT_NAV = NAV.flatMap(g => g.items)

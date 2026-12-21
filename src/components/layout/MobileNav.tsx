import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { LayoutDashboard, NotebookPen, CalendarDays, Menu, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useUI } from '@/store/useUI'
import { NAV } from './nav'
import { Sheet } from '@/components/kit'

export function MobileNav() {
  const openQuickAdd = useUI(s => s.openQuickAdd)
  const [more, setMore] = useState(false)
  const loc = useLocation()
  const items = [
    { to: '/', label: 'Home', icon: LayoutDashboard },
    { to: '/tasks', label: 'Tasks', icon: NotebookPen },
    null,
    { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  ]
  return (
    <>
      <nav className="fixed inset-x-3 bottom-3 z-40 flex h-[70px] items-center justify-around rounded-[26px] border border-white/10 bg-ink-900/90 px-2 shadow-[0_20px_50px_-10px_rgba(0,0,0,0.9)] backdrop-blur-xl md:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }} aria-label="Main">
        {items.map((it, i) => it ? (
          <NavLink key={it.to} to={it.to} end={it.to === '/'} className={({ isActive }) => cn('flex min-w-[64px] flex-col items-center gap-1 rounded-2xl py-1.5 text-[15px] font-semibold transition-colors', isActive ? 'text-bone-50' : 'text-bone-400')}>
            {({ isActive }) => (<><it.icon size={22} style={{ color: isActive ? 'var(--accent-soft)' : undefined }} />{it.label}</>)}
          </NavLink>
        ) : (
          <button key={i} onClick={() => openQuickAdd()} aria-label="Write a task" className="-mt-7 grid h-16 w-16 place-items-center rounded-full text-[color:var(--on-accent)] shadow-[0_14px_30px_-8px_var(--accent)] transition-transform active:scale-90" style={{ background: 'var(--accent)' }}>
            <Plus size={28} strokeWidth={2.6} />
          </button>
        ))}
        <button onClick={() => setMore(true)} className="flex min-w-[64px] flex-col items-center gap-1 py-1.5 text-[15px] font-semibold text-bone-400"><Menu size={22} />More</button>
      </nav>
      <Sheet open={more} onOpenChange={setMore} title="All pages">
        <div className="flex-1 overflow-y-auto p-6 pt-16" data-lenis-prevent>
          {NAV.map(g => (
            <div key={g.group} className="mb-6">
              <p className="mb-2 text-sm font-bold text-bone-500">{g.group}</p>
              <div className="grid grid-cols-2 gap-2">
                {g.items.map(it => (
                  <NavLink key={it.to} to={it.to} onClick={() => setMore(false)} className={cn('flex min-h-[64px] items-center gap-3 rounded-2xl border px-4 font-semibold', loc.pathname === it.to ? 'border-[color:var(--accent)] bg-white/[0.05]' : 'border-white/10')}>
                    <it.icon size={20} />{it.label}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Sheet>
    </>
  )
}

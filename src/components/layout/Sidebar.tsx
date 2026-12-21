import { useEffect, useLayoutEffect, useRef } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Tooltip } from 'radix-ui'
import { cn } from '@/lib/utils'
import { gsap } from '@/lib/gsap'
import { useStore } from '@/store/useStore'
import { mine, isOverdue, isDueToday, sharedOnly } from '@/lib/tasks'
import { NAV } from './nav'
import { Logo, Sigil } from '@/components/brand/Logo'
import { Avatar } from '@/components/kit'
import { UserMenu } from './UserMenu'

export function Sidebar() {
  const loc = useLocation()
  const me = useStore(s => s.currentUser)!
  const user = useStore(s => s.users[me])
  const tasks = useStore(s => s.tasks)
  const listRef = useRef<HTMLDivElement>(null)
  const hl = useRef<HTMLDivElement>(null)
  const urgentMine = mine(tasks, me).filter(t => t.status !== 'done' && (isOverdue(t) || isDueToday(t))).length
  const openShared = sharedOnly(tasks).filter(t => t.status !== 'done').length
  const counts: Record<string, number> = { '/tasks': urgentMine, '/shared': openShared }

  const active = '/' + (loc.pathname.split('/')[1] ?? '')
  useLayoutEffect(() => {
    const list = listRef.current
    const target = list?.querySelector<HTMLElement>(`[data-path="${active}"]`)
    if (!list || !target || !hl.current) { gsap.to(hl.current, { opacity: 0 }); return }
    gsap.to(hl.current, { y: target.offsetTop, height: target.offsetHeight, opacity: 1, duration: 0.35, ease: 'ink' })
  }, [active])

  // the rows move when the window changes size, so the highlight follows them without a glide
  useEffect(() => {
    const list = listRef.current
    if (!list) return
    const ro = new ResizeObserver(() => {
      const target = list.querySelector<HTMLElement>('[aria-current="page"]')
      if (target && hl.current) gsap.set(hl.current, { y: target.offsetTop, height: target.offsetHeight })
    })
    ro.observe(list)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const ctx = gsap.context(() => gsap.fromTo('.sb-item', { x: -24, opacity: 0 }, { x: 0, opacity: 1, stagger: 0.035, duration: 0.8, delay: 0.2, ease: 'ink', clearProps: 'transform,opacity' }), listRef)
    return () => ctx.revert()
  }, [])

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[92px] flex-col border-r border-white/[0.06] bg-ink-950/90 backdrop-blur-xl md:flex xl:w-[var(--sidebar-w)]">
      <div className="flex h-[var(--topbar-h)] items-center px-6 xl:px-6">
        <NavLink to="/" className="hidden xl:block" aria-label="KiraList home"><Logo size={30} /></NavLink>
        <NavLink to="/" className="mx-auto grid h-11 w-11 place-items-center rounded-xl border border-white/10 bg-ink-900 xl:hidden" aria-label="KiraList home"><Sigil size={28} /></NavLink>
      </div>
      <Tooltip.Provider delayDuration={150}>
        <nav ref={listRef} className="no-scrollbar relative flex-1 overflow-y-auto px-3 pb-4 pt-2 xl:px-4" data-lenis-prevent aria-label="Main">
          <div ref={hl} className="pointer-events-none absolute left-3 right-3 top-0 rounded-2xl opacity-0 xl:left-4 xl:right-4" style={{ background: 'linear-gradient(100deg, color-mix(in oklab, var(--accent) 22%, transparent), color-mix(in oklab, var(--accent) 6%, transparent))', boxShadow: 'inset 0 0 0 1px color-mix(in oklab, var(--accent) 30%, transparent)' }} />
          {NAV.map(g => (
            <div key={g.group} className="mb-3 xl:mb-4">
              <p className="sb-item mb-2 hidden px-3 text-xs font-bold text-bone-500 xl:block">{g.group}</p>
              {g.items.map(it => {
                const isActive = it.to === active
                const Icon = it.icon
                const c = counts[it.to]
                return (
                  <Tooltip.Root key={it.to}>
                    <Tooltip.Trigger asChild>
                      <NavLink
                        to={it.to}
                        end={it.to === '/'}
                        data-path={it.to}
                        className={cn('sb-item group relative flex h-[46px] items-center gap-3.5 rounded-2xl px-3 transition-colors duration-300 justify-center xl:justify-start', isActive ? 'text-bone-50' : 'text-bone-300 hover:text-bone-50')}
                      >
                        <span className="relative grid h-9 w-9 shrink-0 place-items-center">
                          <Icon size={21} strokeWidth={1.8} className="transition-transform duration-500 ease-[var(--ease-snap)] group-hover:-rotate-6 group-hover:scale-110" style={{ color: isActive ? 'var(--accent-soft)' : undefined }} />
                          {c > 0 && <span className="absolute -right-1 -top-1 grid h-[22px] min-w-[22px] place-items-center rounded-full px-1 text-[15px] font-bold leading-none text-[color:var(--on-accent)] xl:hidden" style={{ background: 'var(--accent)' }}>{c}</span>}
                        </span>
                        <span className="hidden text-base font-semibold transition-transform duration-500 ease-[var(--ease-ink)] group-hover:translate-x-1 xl:inline">{it.label}</span>
                        <span className="ml-auto hidden items-center gap-2 xl:flex">
                          {c > 0 && <span className="grid h-7 min-w-7 place-items-center rounded-full px-2 text-sm font-bold tabular" style={{ background: 'color-mix(in oklab, var(--accent) 20%, transparent)', color: 'var(--accent-soft)' }}>{c}</span>}
                          <span className={cn('t-jp text-lg transition-all duration-500', isActive ? 'translate-x-0 opacity-100' : 'translate-x-3 opacity-0 group-hover:translate-x-0 group-hover:opacity-60')} style={{ color: 'var(--accent-soft)' }}>{it.kanji}</span>
                        </span>
                      </NavLink>
                    </Tooltip.Trigger>
                    <Tooltip.Portal>
                      <Tooltip.Content side="right" sideOffset={12} className="k-pop z-[60] rounded-lg border border-white/10 bg-ink-800 px-3 py-2 text-sm font-semibold text-bone-50 shadow-xl xl:hidden">
                        {it.label}
                      </Tooltip.Content>
                    </Tooltip.Portal>
                  </Tooltip.Root>
                )
              })}
            </div>
          ))}
        </nav>
      </Tooltip.Provider>
      <div className="border-t border-white/[0.06] p-3 xl:p-4">
        <UserMenu side="top" align="start">
          <button className="group flex w-full items-center justify-center gap-3 rounded-2xl p-2 text-left transition-colors hover:bg-white/[0.04] xl:justify-start" data-cursor>
            <Avatar id={me} size={44} ring />
            <span className="hidden min-w-0 xl:block">
              <span className="block font-bold text-bone-50">{user.name}</span>
              <span className="t-hand block truncate text-xl leading-tight text-bone-400">{user.motto || 'Write your fate.'}</span>
            </span>
          </button>
        </UserMenu>
      </div>
    </aside>
  )
}

import { useEffect, useMemo, useRef } from 'react'
import { addDays, differenceInCalendarDays, eachDayOfInterval, format, isToday, isWeekend, startOfDay, subDays } from 'date-fns'
import { useStore } from '@/store/useStore'
import { PRIORITY } from '@/lib/constants'
import { isOverdue } from '@/lib/tasks'
import { cn } from '@/lib/utils'
import { gsap, useGSAP, reducedMotion } from '@/lib/gsap'
import type { Task } from '@/types'
import { useOpenTask } from '@/components/tasks/TaskBits'
import { EmptyState } from '@/components/kit'

const DAY = 58

export function TimelineView({ tasks }: { tasks: Task[] }) {
  const projects = useStore(s => s.projects)
  const open = useOpenTask()
  const scroller = useRef<HTMLDivElement>(null)
  const ref = useRef<HTMLDivElement>(null)
  const start = subDays(startOfDay(new Date()), 10)
  const end = addDays(startOfDay(new Date()), 45)
  const days = eachDayOfInterval({ start, end })
  const dated = tasks.filter(t => t.dueDate && new Date(t.dueDate) >= start && new Date(t.dueDate) <= end)

  const groups = useMemo(() => {
    const g = new Map<string, Task[]>()
    for (const t of dated) {
      const k = t.projectId ?? 'none'
      g.set(k, [...(g.get(k) ?? []), t])
    }
    return [...g.entries()].sort((a, b) => (a[0] === 'none' ? 1 : b[0] === 'none' ? -1 : 0))
  }, [dated])

  const hasDated = dated.length > 0
  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = 7 * DAY
  }, [hasDated])

  // drag to pan
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    let down = false, sx = 0, sl = 0
    const d = (e: PointerEvent) => { if ((e.target as Element).closest('button')) return; down = true; sx = e.clientX; sl = el.scrollLeft; el.style.cursor = 'grabbing' }
    const m = (e: PointerEvent) => { if (down) el.scrollLeft = sl - (e.clientX - sx) }
    const u = () => { down = false; el.style.cursor = '' }
    el.addEventListener('pointerdown', d); window.addEventListener('pointermove', m); window.addEventListener('pointerup', u)
    return () => { el.removeEventListener('pointerdown', d); window.removeEventListener('pointermove', m); window.removeEventListener('pointerup', u) }
  }, [hasDated])

  useGSAP(() => {
    if (reducedMotion() || !ref.current) return
    gsap.from(ref.current.querySelectorAll('.tl-bar'), { scaleX: 0, transformOrigin: '0% 50%', duration: 0.4, stagger: 0.015, ease: 'ink' })
    gsap.from(ref.current.querySelector('.tl-today'), { scaleY: 0, transformOrigin: '50% 0%', duration: 0.4, ease: 'quill' })
  }, { scope: ref, dependencies: [tasks.length] })

  if (!dated.length) return <EmptyState title="No dates written" body="Give your tasks deadlines and they will line up here like a story told in order." />

  const x = (iso: string) => differenceInCalendarDays(new Date(iso), start) * DAY
  const todayX = differenceInCalendarDays(new Date(), start) * DAY + DAY / 2

  return (
    <div ref={ref} className="overflow-hidden rounded-[24px] border border-white/[0.07] bg-ink-900/40">
      <div ref={scroller} className="relative overflow-x-auto cursor-grab select-none" data-lenis-prevent-touch>
        <div className="relative" style={{ width: days.length * DAY + 260 }}>
          {/* header */}
          <div className="sticky top-0 z-20 flex border-b border-white/[0.07] bg-ink-900/95 backdrop-blur">
            <div className="sticky left-0 z-10 w-[260px] shrink-0 border-r border-white/[0.07] bg-ink-900 px-5 py-3 font-bold text-bone-300">Task</div>
            {days.map(d => (
              <div key={d.toISOString()} className={cn('shrink-0 border-r border-white/[0.04] py-2 text-center', isWeekend(d) && 'bg-white/[0.015]')} style={{ width: DAY }}>
                {d.getDate() === 1 || d.getTime() === start.getTime() ? <p className="text-xs font-bold text-[color:var(--accent-soft)]">{format(d, 'MMM')}</p> : <p className="text-xs text-transparent">.</p>}
                <p className={cn('text-base font-bold tabular', isToday(d) ? 'text-[color:var(--accent-soft)]' : 'text-bone-200')}>{format(d, 'd')}</p>
                <p className="text-xs text-bone-500">{format(d, 'EEEEE')}</p>
              </div>
            ))}
          </div>
          {/* body */}
          <div className="relative">
            <div className="tl-today pointer-events-none absolute bottom-0 top-0 z-10 w-[2px]" style={{ left: 260 + todayX, background: 'var(--accent)', boxShadow: '0 0 18px var(--accent)' }} />
            {groups.map(([pid, list]) => {
              const p = projects.find(x => x.id === pid)
              return (
                <div key={pid}>
                  <div className="flex border-b border-white/[0.05] bg-white/[0.02]">
                    <div className="sticky left-0 z-10 flex w-[260px] shrink-0 items-center gap-2 border-r border-white/[0.07] bg-ink-850 px-5 py-2.5">
                      {p && <span className="t-jp text-lg text-[color:var(--accent-soft)]">{p.kanji}</span>}
                      <span className="truncate font-bold text-bone-100">{p?.name ?? 'Unfiled'}</span>
                    </div>
                    <div className="relative flex-1">
                      {p?.milestones.filter(m => new Date(m.date) >= start && new Date(m.date) <= end).map(m => (
                        <span key={m.id} title={m.title} className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rotate-45 border-2" style={{ left: x(m.date) + DAY / 2, borderColor: 'var(--color-gold-400)', background: m.done ? 'var(--color-gold-400)' : 'transparent' }} />
                      ))}
                    </div>
                  </div>
                  {list.map(t => {
                    const s = t.startDate && new Date(t.startDate) < new Date(t.dueDate!) ? t.startDate : subDays(new Date(t.dueDate!), 1).toISOString()
                    const left = Math.max(0, x(s))
                    const width = Math.max(DAY * 0.9, x(t.dueDate!) + DAY - left)
                    const c = PRIORITY[t.priority].color
                    const over = isOverdue(t)
                    return (
                      <div key={t.id} className="group flex border-b border-white/[0.04] hover:bg-white/[0.02]">
                        <button onClick={() => open(t.id)} className="sticky left-0 z-10 w-[260px] shrink-0 truncate border-r border-white/[0.07] bg-ink-900 px-5 py-3 text-left font-semibold text-bone-100 hover:text-bone-50">{t.title}</button>
                        <div className="relative h-[58px] flex-1">
                          <button onClick={() => open(t.id)} className="tl-bar absolute top-1/2 flex h-10 -translate-y-1/2 items-center gap-2 overflow-hidden rounded-xl border px-3 text-left text-sm font-bold transition-[transform,box-shadow] duration-300 hover:-translate-y-[60%] hover:shadow-[0_14px_30px_-12px_rgba(0,0,0,0.9)]"
                            style={{ left, width, borderColor: over ? '#e5384b' : `${c}88`, background: t.status === 'done' ? 'rgba(235,228,214,0.05)' : `linear-gradient(90deg, ${c}33, ${c}14)`, color: t.status === 'done' ? '#857d70' : '#f4efe5' }}>
                            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c }} />
                            <span className={cn('truncate', t.status === 'done' && 'line-through')}>{t.title}</span>
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )
            })}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap gap-5 border-t border-white/[0.07] px-5 py-3 text-sm text-bone-400">
        <span className="inline-flex items-center gap-2"><span className="h-3 w-[2px]" style={{ background: 'var(--accent)' }} />Today</span>
        <span className="inline-flex items-center gap-2"><span className="h-3 w-3 rotate-45 border-2 border-gold-400" />Milestone</span>
        <span>Drag sideways to travel through time.</span>
      </div>
    </div>
  )
}

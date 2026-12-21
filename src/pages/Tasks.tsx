import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { List, Columns3, CalendarDays, GanttChart, Crosshair, Network, Search, X, SlidersHorizontal, Plus } from 'lucide-react'
import { useStore, other } from '@/store/useStore'
import { useUI } from '@/store/useUI'
import { gsap, Flip, reducedMotion } from '@/lib/gsap'
import { IMG, PRIORITIES, PRIORITY, STATUS, STATUSES, CATEGORIES, categoryName } from '@/lib/constants'
import { sharedOnly, whose, groupByDue, byPriority, byDue, isOverdue, type Whose } from '@/lib/tasks'
import { cn } from '@/lib/utils'
import type { Priority, Status, Task, UserId } from '@/types'
import { PageHero } from '@/components/kit/PageHero'
import { Avatar, EmptyState, PriorityTag } from '@/components/kit'
import { TaskRow } from '@/components/tasks/TaskBits'
import { WhoseFilter } from '@/components/tasks/Pick'
import { KanbanView } from '@/components/views/KanbanView'
import { TimelineView } from '@/components/views/TimelineView'
import { SingleView } from '@/components/views/SingleView'
import { CalendarView } from '@/components/views/CalendarView'
import { InvestigationBoard } from '@/components/views/InvestigationBoard'

const VIEWS = [
  { id: 'list', label: 'List', icon: List },
  { id: 'board', label: 'Kanban', icon: Columns3 },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'timeline', label: 'Timeline', icon: GanttChart },
  { id: 'focus', label: 'Focus', icon: Crosshair },
  { id: 'case', label: 'Investigation', icon: Network },
] as const
type ViewId = typeof VIEWS[number]['id']
type Sort = 'due' | 'priority' | 'created' | 'title'
type Group = 'due' | 'priority' | 'status' | 'project'

function Tabs({ view, setView }: { view: ViewId; setView: (v: ViewId) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const ind = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const b = ref.current?.querySelector<HTMLElement>(`[data-v="${view}"]`)
    if (b && ind.current) gsap.to(ind.current, { x: b.offsetLeft, width: b.offsetWidth, duration: 0.6, ease: 'ink' })
  }, [view])
  return (
    <div ref={ref} role="tablist" aria-label="Task views" className="relative flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-white/10 bg-ink-900/60 p-1.5" data-lenis-prevent-touch>
      <div ref={ind} className="pointer-events-none absolute bottom-1.5 left-0 top-1.5 rounded-xl" style={{ background: 'color-mix(in oklab, var(--accent) 20%, transparent)', boxShadow: 'inset 0 0 0 1px color-mix(in oklab, var(--accent) 40%, transparent)' }} />
      {VIEWS.map(v => (
        <button key={v.id} data-v={v.id} role="tab" aria-selected={view === v.id} onClick={() => setView(v.id)}
          className={cn('relative z-10 flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl px-4 font-semibold transition-colors', view === v.id ? 'text-bone-50' : 'text-bone-400 hover:text-bone-100')}>
          <v.icon size={18} />{v.label}
        </button>
      ))}
    </div>
  )
}

/** All Tasks is everything you can see. Shared Tasks leaves out your personal ones. */
export default function TasksPage({ mode }: { mode: 'all' | 'shared' }) {
  const me = useStore(s => s.currentUser)!
  const users = useStore(s => s.users)
  const all = useStore(s => s.tasks)
  const projects = useStore(s => s.projects)
  const openQuickAdd = useUI(s => s.openQuickAdd)
  const [params, setParams] = useSearchParams()
  const ALIAS: Record<string, ViewId> = { kanban: 'board', investigation: 'case', board: 'board', case: 'case', list: 'list', calendar: 'calendar', timeline: 'timeline', focus: 'focus' }
  const view: ViewId = ALIAS[params.get('view') ?? ''] ?? 'list'
  const setView = (v: ViewId) => { const p = new URLSearchParams(params); p.set('view', v); setParams(p, { replace: true, preventScrollReset: true }) }
  const [q, setQ] = useState('')
  const [prio, setPrio] = useState<Priority[]>([])
  const [status, setStatus] = useState<Status | 'open' | 'all'>('open')
  const [who, setWho] = useState<Whose>('all')
  const [cat, setCat] = useState('')
  const [tag, setTag] = useState('')
  const [sort, setSort] = useState<Sort>('due')
  const [group, setGroup] = useState<Group>('due')
  const [showFilters, setShowFilters] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)

  const pool = whose(all, me, 'all')
  const base = useMemo(() => { const w = whose(all, me, who); return mode === 'shared' ? sharedOnly(w) : w }, [all, me, who, mode])
  const allTags = [...new Set(base.flatMap(t => t.tags))].sort()

  const filtered = useMemo(() => {
    let r = base
    if (q) r = r.filter(t => (t.title + ' ' + t.description + ' ' + t.tags.join(' ')).toLowerCase().includes(q.toLowerCase()))
    if (prio.length) r = r.filter(t => prio.includes(t.priority))
    if (status === 'open') r = r.filter(t => t.status !== 'done')
    else if (status !== 'all') r = r.filter(t => t.status === status)
    if (cat) r = r.filter(t => t.category === cat)
    if (tag) r = r.filter(t => t.tags.includes(tag))
    const s = [...r]
    if (sort === 'due') s.sort((a, b) => byDue(a, b) || byPriority(a, b))
    if (sort === 'priority') s.sort((a, b) => byPriority(a, b) || byDue(a, b))
    if (sort === 'created') s.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    if (sort === 'title') s.sort((a, b) => a.title.localeCompare(b.title))
    return s
  }, [base, q, prio, status, cat, tag, sort])

  // Flip the list when filters change so rows glide instead of jumping
  const flipState = useRef<Flip.FlipState | null>(null)
  const capture = () => { if (listRef.current && !reducedMotion()) flipState.current = Flip.getState(listRef.current.querySelectorAll('.task-row')) }
  useLayoutEffect(() => {
    if (!flipState.current) return
    Flip.from(flipState.current, { duration: 0.6, ease: 'ink', absolute: false, onEnter: els => gsap.fromTo(els, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.5 }), onLeave: els => gsap.to(els, { opacity: 0, duration: 0.25 }) })
    flipState.current = null
  }, [filtered])
  const f = <T,>(fn: (v: T) => void) => (v: T) => { capture(); fn(v) }

  const groups: [string, Task[]][] = useMemo(() => {
    if (group === 'due') return Object.entries(groupByDue(filtered)).filter(([, v]) => v.length)
    if (group === 'priority') return PRIORITIES.map(p => [PRIORITY[p].label, filtered.filter(t => t.priority === p)] as [string, Task[]]).filter(([, v]) => v.length)
    if (group === 'status') return STATUSES.map(s => [STATUS[s].label, filtered.filter(t => t.status === s)] as [string, Task[]]).filter(([, v]) => v.length)
    const byP = new Map<string, Task[]>()
    filtered.forEach(t => { const k = projects.find(p => p.id === t.projectId)?.name ?? 'No project'; byP.set(k, [...(byP.get(k) ?? []), t]) })
    return [...byP.entries()]
  }, [filtered, group, projects])

  const open = base.filter(t => t.status !== 'done')
  const overdue = base.filter(isOverdue).length
  const o = other(me)
  const preset = who === 'personal' ? { scope: 'personal' as const } : who === 'theirs' ? { assignees: [o] } : undefined
  const carry = (u: UserId) => sharedOnly(pool).filter(t => t.status !== 'done').filter(t => t.assignees.includes(u)).length
  const activeFilters = prio.length + (cat ? 1 : 0) + (tag ? 1 : 0) + (status !== 'open' ? 1 : 0)

  return (
    <div>
      {mode === 'all' ? (
        <PageHero variant="wide" title="All Tasks" kanji="記" note={`${open.length} unwritten, ${overdue} overdue`} img={IMG.notebook_white_ink} imgClass="grade-mono opacity-60">
          <button className="btn btn-primary" onClick={() => openQuickAdd()}><Plus size={19} />Write a task</button>
        </PageHero>
      ) : (
        <PageHero variant="split" title="Shared Tasks" kanji="契" note="the pact between two hands" img={IMG.tokyo_fog} imgClass="grade-warm">
          <div className="flex flex-wrap items-center gap-6">
            {([me, o] as UserId[]).map(u => (
              <div key={u} className="flex items-center gap-3">
                <Avatar id={u} size={52} ring />
                <div><p className="t-num text-4xl text-bone-50">{carry(u)}</p><p className="text-sm text-bone-400">carried by {users[u].name}</p></div>
              </div>
            ))}
            <button className="btn btn-primary" onClick={() => openQuickAdd({ scope: 'shared', assignees: ['banis', 'hex'] })}><Plus size={19} />Shared task</button>
          </div>
        </PageHero>
      )}

      <div className="mx-auto max-w-[1400px] px-5 md:px-10">
        <div className="flex flex-wrap items-center gap-3 py-4">
          <Tabs view={view} setView={setView} />
          <WhoseFilter value={who} onChange={f(setWho)} personal={mode === 'all'} className="w-full sm:w-auto" />
          <div className="relative ml-auto min-w-[220px] flex-1 md:max-w-[340px] md:flex-none">
            <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-bone-400" />
            <input value={q} onChange={e => f(setQ)(e.target.value)} placeholder="Filter by words or tags" className="field pl-11" aria-label="Filter tasks" />
          </div>
          <button className={cn('btn', showFilters && 'border-white/30')} onClick={() => setShowFilters(s => !s)} aria-expanded={showFilters}>
            <SlidersHorizontal size={18} />Filters{activeFilters ? <span className="grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[15px] font-bold text-[color:var(--on-accent)]" style={{ background: 'var(--accent)' }}>{activeFilters}</span> : null}
          </button>
        </div>

        {showFilters && (
          <div className="mb-6 grid gap-5 rounded-[22px] border border-white/[0.08] bg-ink-900/60 p-5 md:grid-cols-2 xl:grid-cols-4" style={{ animation: 'pop-in 0.4s var(--ease-ink)' }}>
            <div className="md:col-span-2">
              <span className="label">Priority</span>
              <div className="flex flex-wrap gap-2">
                {PRIORITIES.map(p => (
                  <button key={p} onClick={() => f(setPrio)(prio.includes(p) ? prio.filter(x => x !== p) : [...prio, p])} className={cn('flex min-h-[44px] items-center gap-2 rounded-xl border px-3 font-semibold transition-all', prio.includes(p) ? 'border-white/30 bg-white/[0.07]' : 'border-white/10 text-bone-300')}>
                    <PriorityTag p={p} />
                  </button>
                ))}
              </div>
            </div>
            <label><span className="label">Status</span>
              <select className="field" value={status} onChange={e => f(setStatus)(e.target.value as Status | 'open' | 'all')}>
                <option value="open">Open tasks</option><option value="all">Everything</option>
                {STATUSES.map(s => <option key={s} value={s}>{STATUS[s].label}</option>)}
              </select>
            </label>
            <label><span className="label">Category</span>
              <select className="field" value={cat} onChange={e => f(setCat)(e.target.value)}><option value="">All categories</option>{CATEGORIES.map(c => <option key={c} value={c}>{categoryName(c)}</option>)}</select>
            </label>
            <label><span className="label">Tag</span>
              <select className="field" value={tag} onChange={e => f(setTag)(e.target.value)}><option value="">All tags</option>{allTags.map(t => <option key={t} value={t}>#{t}</option>)}</select>
            </label>
            <label><span className="label">Sort by</span>
              <select className="field" value={sort} onChange={e => f(setSort)(e.target.value as Sort)}><option value="due">Deadline</option><option value="priority">Priority</option><option value="created">Newest first</option><option value="title">Title</option></select>
            </label>
            <label><span className="label">Group list by</span>
              <select className="field" value={group} onChange={e => f(setGroup)(e.target.value as Group)}><option value="due">When it is due</option><option value="priority">Priority</option><option value="status">Status</option><option value="project">Project</option></select>
            </label>
            {activeFilters > 0 && (
              <button className="btn btn-ghost justify-self-start md:col-span-2 xl:col-span-4" onClick={() => { capture(); setPrio([]); setStatus('open'); setCat(''); setTag('') }}><X size={18} />Clear filters</button>
            )}
          </div>
        )}

        <div key={view} className="pb-10 pt-2" style={{ animation: 'page-in 0.16s ease-out' }}>
          {view === 'list' && (
            <div ref={listRef}>
              {groups.length === 0 && <EmptyState title="Nothing matches" body="No task fits these filters. Loosen them, or write a new one." action={<button className="btn btn-primary" onClick={() => openQuickAdd(preset)}>Write a task</button>} />}
              {groups.map(([g, list]) => (
                <section key={g} className="mb-10">
                  <div className="mb-2 flex items-baseline gap-4 border-b border-white/[0.07] pb-3">
                    <h2 className={cn('text-2xl font-bold tracking-tight', g === 'Overdue' ? 'text-blood-400' : 'text-bone-50')}>{g}</h2>
                    <span className="text-base font-semibold text-bone-400">{list.length} {list.length === 1 ? 'task' : 'tasks'}</span>
                  </div>
                  <div>{list.map(t => <TaskRow key={t.id} task={t} showScope={mode === 'all'} />)}</div>
                </section>
              ))}
            </div>
          )}
          {view === 'board' && <KanbanView tasks={filtered.concat(status === 'open' ? base.filter(t => t.status === 'done').slice(0, 8) : [])} preset={preset} />}
          {view === 'calendar' && <CalendarView tasks={filtered} withEvents={false} />}
          {view === 'timeline' && <TimelineView tasks={filtered} />}
          {view === 'focus' && <SingleView tasks={filtered} />}
          {view === 'case' && <InvestigationBoard tasks={filtered} />}
        </div>
      </div>
    </div>
  )
}

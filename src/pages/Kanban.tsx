import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search } from 'lucide-react'
import { useStore } from '@/store/useStore'
import { PRIORITIES, PRIORITY } from '@/lib/constants'
import { mine, sharedOnly } from '@/lib/tasks'
import { cn } from '@/lib/utils'
import type { Priority } from '@/types'
import { KanbanView } from '@/components/views/KanbanView'

const SCOPES = [
  { id: 'all', label: 'All' },
  { id: 'mine', label: 'Mine' },
  { id: 'shared', label: 'Shared' },
] as const
type ScopeId = typeof SCOPES[number]['id']

/** Finished cards leave the board after a week, so Done never fills up. */
const DONE_DAYS = 7

/** The board as its own section: it fills the screen on laptops, and long columns scroll on their own. */
export default function Kanban() {
  const me = useStore(s => s.currentUser)!
  const tasks = useStore(s => s.tasks)
  const [params, setParams] = useSearchParams()
  const scope: ScopeId = SCOPES.find(s => s.id === params.get('show'))?.id ?? 'all'
  const setScope = (s: ScopeId) => { const p = new URLSearchParams(params); if (s === 'all') p.delete('show'); else p.set('show', s); setParams(p, { replace: true, preventScrollReset: true }) }
  const [q, setQ] = useState('')
  const [prio, setPrio] = useState<Priority | ''>('')

  const list = useMemo(() => {
    const visible = scope === 'mine' ? mine(tasks, me).filter(t => t.scope === 'personal')
      : scope === 'shared' ? sharedOnly(tasks)
      : [...new Map([...mine(tasks, me), ...sharedOnly(tasks)].map(t => [t.id, t])).values()]
    const since = Date.now() - DONE_DAYS * 864e5
    const words = q.trim().toLowerCase()
    return visible.filter(t =>
      (t.status !== 'done' || (!!t.completedAt && new Date(t.completedAt).getTime() > since))
      && (!prio || t.priority === prio)
      && (!words || `${t.title} ${t.description} ${t.tags.join(' ')}`.toLowerCase().includes(words)))
  }, [tasks, me, scope, q, prio])

  return (
    <div className="mx-auto flex max-w-[1800px] flex-col gap-5 px-4 pb-6 pt-2 md:px-8 fit:h-[calc(100dvh-var(--topbar-h))]">
      <header className="flex shrink-0 flex-wrap items-center gap-3">
        <div className="w-full pr-3 sm:mr-auto sm:w-auto">
          <h1 className="t-gothic text-[clamp(42px,3.8vw,56px)] text-bone-50">Kanban</h1>
          <p className="mt-1 text-base font-medium text-bone-400">Drag a card to change its status.</p>
        </div>
        <div role="group" aria-label="Whose tasks" className="flex w-full gap-1 rounded-2xl border border-white/10 bg-ink-900/60 p-1.5 sm:w-auto">
          {SCOPES.map(s => (
            <button key={s.id} aria-pressed={scope === s.id} onClick={() => setScope(s.id)}
              className={cn('min-h-[40px] flex-1 rounded-xl px-4 font-semibold transition-colors sm:flex-none', scope === s.id ? 'text-bone-50' : 'text-bone-400 hover:text-bone-100')}
              style={scope === s.id ? { background: 'color-mix(in oklab, var(--accent) 20%, transparent)', boxShadow: 'inset 0 0 0 1px color-mix(in oklab, var(--accent) 40%, transparent)' } : undefined}>
              {s.label}
            </button>
          ))}
        </div>
        <div className="relative min-w-0 flex-1 sm:w-[210px] sm:flex-none">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-bone-400" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Filter cards" aria-label="Filter cards" className="field pl-11" />
        </div>
        <select className="field w-[150px] shrink-0 sm:w-[160px]" value={prio} onChange={e => setPrio(e.target.value as Priority | '')} aria-label="Filter by priority">
          <option value="">Any priority</option>
          {PRIORITIES.map(p => <option key={p} value={p}>{PRIORITY[p].label}</option>)}
        </select>
      </header>
      <div className="min-h-0 flex-1">
        <KanbanView tasks={list} scope={scope === 'shared' ? 'shared' : 'personal'} fill />
      </div>
    </div>
  )
}

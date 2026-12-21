import { useMemo, useState } from 'react'
import { addDays, format, isToday, isTomorrow } from 'date-fns'
import { useStore } from '@/store/useStore'
import { IMG, USERS_META } from '@/lib/constants'
import { mine, sharedOnly } from '@/lib/tasks'
import { cn } from '@/lib/utils'
import { PageHero } from '@/components/kit/PageHero'
import { Reveal, SectionTitle } from '@/components/kit'
import { CalendarView, expand } from '@/components/views/CalendarView'
import { useOpenTask } from '@/components/tasks/TaskBits'
import { StatusDot, signalOf } from '@/components/tasks/StatusDot'

export default function CalendarPage() {
  const me = useStore(s => s.currentUser)!
  const users = useStore(s => s.users)
  const tasks = useStore(s => s.tasks)
  const events = useStore(s => s.events)
  const open = useOpenTask()
  const [scope, setScope] = useState<'all' | 'mine' | 'shared'>('all')
  const visible = useMemo(() => {
    const m = mine(tasks, me)
    if (scope === 'mine') return m.filter(t => t.scope === 'personal')
    if (scope === 'shared') return sharedOnly(tasks)
    return [...new Map([...m, ...sharedOnly(tasks)].map(t => [t.id, t])).values()]
  }, [tasks, me, scope])
  const upcoming = expand(events.filter(e => e.owner === me || e.scope === 'shared'), new Date(), addDays(new Date(), 21)).slice(0, 8)
  const deadlines = visible.filter(t => t.status !== 'done' && t.dueDate && new Date(t.dueDate) > new Date() && new Date(t.dueDate) < addDays(new Date(), 10)).sort((a, b) => a.dueDate!.localeCompare(b.dueDate!)).slice(0, 6)
  const when = (iso: string) => { const d = new Date(iso); return isToday(d) ? 'Today' : isTomorrow(d) ? 'Tomorrow' : format(d, 'EEE d MMM') }

  return (
    <div>
      <PageHero variant="center" title="Calendar" kanji="暦" note="every hour has a name" img={IMG.tokyo_alley} imgClass="grade-warm">
        <div className="flex justify-center gap-2" role="tablist" aria-label="Whose calendar">
          {(['all', 'mine', 'shared'] as const).map(s => (
            <button key={s} role="tab" aria-selected={scope === s} onClick={() => setScope(s)} className={cn('btn whitespace-nowrap max-sm:px-4', scope === s && 'btn-primary')}>{s === 'all' ? 'Everything' : s === 'mine' ? 'Only mine' : 'Shared'}</button>
          ))}
        </div>
      </PageHero>
      <div className="mx-auto grid max-w-[1400px] gap-10 px-5 pb-10 md:px-10 2xl:grid-cols-[1fr_340px]">
        <Reveal kind="blur"><CalendarView tasks={visible} /></Reveal>
        <aside className="space-y-10">
          <div>
            <SectionTitle title="Upcoming" kanji="次" />
            <ul className="mt-6 space-y-2">
              {upcoming.length === 0 && <li className="text-bone-400">No events in the next three weeks.</li>}
              {upcoming.map(e => (
                <li key={e.occ} className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-ink-900/50 p-3 transition-transform duration-300 hover:-translate-y-0.5">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl text-center leading-none" style={{ background: e.scope === 'shared' ? 'rgba(235,228,214,0.1)' : `${USERS_META[e.owner].color}22`, color: e.scope === 'shared' ? '#ebe4d6' : USERS_META[e.owner].soft }}>
                    <span><span className="block text-lg font-bold tabular">{format(new Date(e.start), 'd')}</span><span className="block text-xs font-semibold">{format(new Date(e.start), 'MMM')}</span></span>
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-bone-50">{e.title}</span>
                    <span className="block text-sm text-bone-400">{when(e.start)}{e.allDay ? ', all day' : `, ${format(new Date(e.start), 'HH:mm')}`}{e.scope === 'shared' ? ' · shared' : ` · ${users[e.owner].name}`}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <SectionTitle title="Deadlines" kanji="刻" />
            <ul className="mt-6 space-y-1">
              {deadlines.length === 0 && <li className="text-bone-400">Nothing due in the next ten days.</li>}
              {deadlines.map(t => (
                <li key={t.id}><button onClick={() => open(t.id)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-white/[0.04]">
                  <StatusDot s={signalOf(t)} />
                  <span className="min-w-0 flex-1 truncate font-semibold text-bone-100">{t.title}</span>
                  <span className="shrink-0 text-sm text-bone-400">{when(t.dueDate!)}</span>
                </button></li>
              ))}
            </ul>
          </div>
          <div className="flex flex-wrap gap-4 text-sm text-bone-400">
            <span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded" style={{ background: USERS_META.banis.color }} />{users.banis.name}</span>
            <span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded" style={{ background: USERS_META.hex.color }} />{users.hex.name}</span>
            <span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded bg-bone-100" />Shared</span>
          </div>
        </aside>
      </div>
    </div>
  )
}

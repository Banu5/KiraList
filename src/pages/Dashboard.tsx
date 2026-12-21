import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { addDays, format, formatDistanceToNowStrict, isSameDay, isToday, isTomorrow, startOfDay, startOfWeek, subDays } from 'date-fns'
import { ArrowUpRight, Pause, Play, Plus, RotateCcw, Users } from 'lucide-react'
import { useStore, other } from '@/store/useStore'
import { useUI } from '@/store/useUI'
import { useTimer, remainingMs } from '@/store/useTimer'
import { gsap, useGSAP, reducedMotion } from '@/lib/gsap'
import { IMG, USERS_META } from '@/lib/constants'
import { useCloud } from '@/cloud/useCloud'
import { InviteShare } from '@/components/account/parts'
import { mine, visibleTo, isOverdue, isDueToday, greeting, byPriority, byDue, dueLabel, fmtMins } from '@/lib/tasks'
import { cn } from '@/lib/utils'
import type { Task } from '@/types'
import { Avatar, InkCheck, InkProgress, PriorityTag } from '@/components/kit'
import { useOpenTask, useSeal } from '@/components/tasks/TaskBits'
import { durFor, fmtClock } from '@/components/fx/FocusTicker'

/* ---------- shared pieces ---------- */

function heroImage(h: number) {
  if (h >= 5 && h < 12) return IMG.cologne
  if (h >= 12 && h < 18) return IMG.library_ladder
  if (h >= 18 && h < 21) return IMG.tokyo_neon_red
  return IMG.tokyo_rain_lamp
}

function useNow(every = 60000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const i = setInterval(() => setNow(new Date()), every); return () => clearInterval(i) }, [every])
  return now
}

const timeOf = (iso: string) => (format(new Date(iso), 'HH:mm') === '00:00' ? '' : format(new Date(iso), 'HH:mm'))

function Widget({ title, kanji, action, className, children }: { title: string; kanji: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className={cn('dw @container flex min-h-0 flex-col overflow-hidden rounded-[22px] border border-white/[0.07] bg-ink-900/80 backdrop-blur-md', className)}>
      <header className="flex shrink-0 items-center justify-between gap-3 px-5 pb-2 pt-4">
        <h2 className="flex min-w-0 items-center gap-2.5 text-lg font-bold text-bone-50">
          <span className="t-jp text-xl leading-none text-[color:var(--accent-soft)]" aria-hidden>{kanji}</span>
          <span className="truncate">{title}</span>
        </h2>
        {action}
      </header>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </section>
  )
}

/** Jump to the full page. In a narrow widget only the arrow shows, so the title keeps its room. */
function WidgetLink({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to} aria-label={`Open ${children}`} title={children} className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold text-bone-300 transition-colors hover:bg-white/[0.06] hover:text-bone-50">
      <span className="hidden @min-[300px]:inline">{children}</span><ArrowUpRight size={17} />
    </Link>
  )
}

/** Long lists scroll inside their widget, so the dashboard itself never has to. */
function ScrollArea({ children, className }: { children: ReactNode; className?: string }) {
  return <div data-lenis-prevent className={cn('dw-scroll max-h-[min(60dvh,440px)] min-h-0 flex-1 overflow-y-auto fit:max-h-none', className)}>{children}</div>
}

function EmptyNote({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="grid h-full min-h-[120px] place-content-center px-4 py-6 text-center">
      <p className="text-lg font-bold text-bone-100">{title}</p>
      <p className="mx-auto mt-1 max-w-[32ch] text-base text-bone-400 pretty">{body}</p>
      {action}
    </div>
  )
}

function GroupLabel({ children, tone = 'text-bone-400' }: { children: ReactNode; tone?: string }) {
  return <p className={cn('px-2.5 pb-1 pt-2.5 text-sm font-bold', tone)}>{children}</p>
}

/** One compact task line: tick it off right here, or click to open the full page. */
function MiniTask({ task, late = false, showDue = false }: { task: Task; late?: boolean; showDue?: boolean }) {
  const seal = useSeal()
  const open = useOpenTask()
  const projects = useStore(s => s.projects)
  const done = task.status === 'done'
  const project = projects.find(p => p.id === task.projectId)
  const when = late ? `Late · ${dueLabel(task.dueDate)}` : showDue ? dueLabel(task.dueDate) : task.dueDate ? timeOf(task.dueDate) : ''
  const meta = [when, project?.name].filter(Boolean).join(' · ')
  return (
    <div
      role="button" tabIndex={0} data-cursor
      onClick={() => open(task.id)}
      onKeyDown={e => { if (e.key === 'Enter') open(task.id) }}
      className="group flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-white/[0.045]"
    >
      <InkCheck checked={done} size={26} label={`Complete ${task.title}`} onChange={(v, el) => seal(task, v, el)} />
      <div className="min-w-0 flex-1">
        <p className={cn('truncate text-base font-semibold leading-snug', done ? 'text-bone-500 line-through decoration-[color:var(--accent)]' : 'text-bone-50')}>{task.title}</p>
        <p className="flex min-w-0 items-center gap-2 text-sm font-medium">
          <PriorityTag p={task.priority} />
          {meta && <span className={cn('truncate', late ? 'text-blood-400' : 'text-bone-400')}>{meta}</span>}
        </p>
      </div>
      {task.scope === 'shared' && (task.assignees.length === 1
        ? <Avatar id={task.assignees[0]} size={24} />
        : <span className="t-jp shrink-0 text-lg leading-none text-gold-400" title="Shared by both of you">契</span>)}
    </div>
  )
}

/* ---------- header: greeting and the four numbers that matter ---------- */

function Header() {
  const me = useStore(s => s.currentUser)!
  const user = useStore(s => s.users[me])
  const tasks = useStore(s => s.tasks)
  const focus = useStore(s => s.focus)
  const weekStartsOn = useStore(s => s.prefs.weekStartsOn)
  const now = useNow()
  const my = mine(tasks, me)
  const weekStart = startOfWeek(now, { weekStartsOn })
  const sealedWeek = my.filter(t => t.completedAt && t.completedBy === me && new Date(t.completedAt) >= weekStart).length
  const open = my.filter(t => t.status !== 'done').length
  const late = my.filter(isOverdue).length
  const focusToday = focus.filter(f => f.user === me && f.kind === 'focus' && isToday(new Date(f.startedAt))).reduce((a, f) => a + f.minutes, 0)

  const stats: { label: string; to: string; value: ReactNode; tone?: string }[] = [
    { label: 'Sealed this week', to: '/analytics', value: sealedWeek },
    { label: 'Open tasks', to: '/tasks', value: open },
    { label: 'Late', to: '/tasks', value: late, tone: late ? 'text-blood-400' : undefined },
    { label: 'Focus today', to: '/focus', value: fmtMins(focusToday) },
  ]

  return (
    <header className="flex shrink-0 flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="dh-in min-w-0">
        <p className="text-base font-semibold text-bone-300">{format(now, 'EEEE, d MMMM')}</p>
        <h1 className="mt-1 flex flex-wrap items-baseline gap-x-3 leading-none">
          <span className="text-[clamp(24px,2.2vw,30px)] font-bold tracking-tight text-bone-100">{greeting(now)},</span>
          <span className="t-gothic text-[clamp(46px,4.4vw,64px)] text-bone-50" style={{ textShadow: '0 10px 40px rgba(0,0,0,0.6)' }}>{user.name}</span>
        </h1>
      </div>
      <nav aria-label="At a glance" className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:flex">
        {stats.map(s => (
          <Link key={s.label} to={s.to} className="dh-in group rounded-2xl border border-white/[0.07] bg-ink-900/70 px-4 py-2.5 backdrop-blur-md transition-colors hover:border-white/20 lg:min-w-[124px]">
            <span className={cn('t-num block text-[28px]', s.tone ?? 'text-bone-50')}>{s.value}</span>
            <span className="mt-1 block text-sm font-semibold text-bone-400 transition-colors group-hover:text-bone-200">{s.label}</span>
          </Link>
        ))}
      </nav>
    </header>
  )
}

/* ---------- today ---------- */

function QuickLine() {
  const addTask = useStore(s => s.addTask)
  const me = useStore(s => s.currentUser)!
  const toast = useUI(s => s.toast)
  const [v, setV] = useState('')
  const them = useStore(s => s.users[other(me)].name)
  const [shared, setShared] = useState(true)
  const [bad, setBad] = useState(false)
  return (
    <form
      onSubmit={e => {
        e.preventDefault()
        if (!v.trim()) { setBad(true); return }
        const t = addTask({ title: v.trim(), scope: shared ? 'shared' : 'personal', assignees: [me], dueDate: startOfDay(new Date()).toISOString() })
        toast({ kind: 'success', title: 'Written for today', body: t.title })
        setV('')
      }}
      className={cn('flex items-center gap-2 rounded-2xl border bg-ink-950/60 py-1.5 pl-4 pr-1.5 transition-colors focus-within:border-[color:var(--accent)]', bad ? 'animate-[ink-shake_0.45s] border-blood-500' : 'border-white/10')}
    >
      <input value={v} onChange={e => { setV(e.target.value); setBad(false) }} aria-invalid={bad} aria-label="New task for today"
        placeholder="Add a task" className="min-w-0 flex-1 bg-transparent py-1.5 text-base font-semibold text-bone-50 outline-none placeholder:font-medium placeholder:text-bone-500" />
      <button type="button" onClick={() => setShared(s => !s)} aria-pressed={shared} title={shared ? `${them} can see it too` : 'Only you can see it'}
        className={cn('chip shrink-0 transition-all', shared && 'border-bone-200/40 text-bone-50')} style={shared ? { background: 'linear-gradient(90deg, rgba(212,22,44,0.25), rgba(196,154,76,0.25))' } : undefined}>
        <Users size={15} />{shared ? 'Shared' : 'Personal'}
      </button>
      <button type="submit" aria-label="Add task" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[color:var(--on-accent)] transition-transform active:scale-95" style={{ background: 'var(--accent)' }}><Plus size={20} /></button>
    </form>
  )
}

function TodayWidget({ className }: { className?: string }) {
  const me = useStore(s => s.currentUser)!
  const tasks = useStore(s => s.tasks)
  const my = mine(tasks, me)
  const late = my.filter(isOverdue).sort(byDue)
  const today = my.filter(isDueToday).sort((a, b) => (a.status === 'done' ? 1 : 0) - (b.status === 'done' ? 1 : 0) || byPriority(a, b))
  const done = today.filter(t => t.status === 'done').length

  return (
    <Widget title="Today" kanji="今" className={className} action={<WidgetLink to="/tasks">All tasks</WidgetLink>}>
      <div className="px-4"><QuickLine /></div>
      <div className="flex items-center gap-3 px-5 pb-1 pt-3">
        <InkProgress value={today.length ? done / today.length : 0} height={6} className="flex-1" />
        <span className="shrink-0 text-sm font-semibold text-bone-300"><span className="t-num text-base text-bone-50">{done}</span> of <span className="t-num text-base text-bone-50">{today.length}</span> sealed</span>
      </div>
      <ScrollArea className="px-2 pb-5">
        {late.length > 0 && (
          <>
            <GroupLabel tone="text-blood-400">Late · {late.length}</GroupLabel>
            {late.map(t => <MiniTask key={t.id} task={t} late />)}
            <GroupLabel>Due today</GroupLabel>
          </>
        )}
        {today.map(t => <MiniTask key={t.id} task={t} />)}
        {late.length === 0 && today.length === 0 && <EmptyNote title="Nothing due today" body="Add something above, or enjoy the quiet." />}
        {late.length > 0 && today.length === 0 && <p className="px-2.5 py-1.5 text-base text-bone-400">Nothing else is due today.</p>}
      </ScrollArea>
    </Widget>
  )
}

/* ---------- focus ---------- */

function FocusWidget({ className }: { className?: string }) {
  const me = useStore(s => s.currentUser)!
  const user = useStore(s => s.users[me])
  const tasks = useStore(s => s.tasks)
  const focus = useStore(s => s.focus)
  const t = useTimer()
  const [, tick] = useState(0)
  useEffect(() => {
    if (!t.running) return
    const i = setInterval(() => tick(x => x + 1), 500)
    return () => clearInterval(i)
  }, [t.running])

  const dur = durFor(t.mode, user.focusMinutes, user.breakMinutes)
  const left = remainingMs(t)
  const progress = Math.min(1, Math.max(0, 1 - left / dur))
  const color = t.mode === 'focus' ? 'var(--accent)' : '#c49a4c'
  const current = tasks.find(x => x.id === t.taskId)
  const todayMin = focus.filter(f => f.user === me && f.kind === 'focus' && isToday(new Date(f.startedAt))).reduce((a, f) => a + f.minutes, 0)
  const C = 2 * Math.PI * 44
  const toggle = () => (t.running ? t.pause() : t.start(dur))

  return (
    <Widget title="Focus" kanji="集" className={className} action={<WidgetLink to="/focus">Focus mode</WidgetLink>}>
      <div className="flex flex-1 flex-col items-center justify-center gap-2.5 px-5 pb-3">
        <div className="relative aspect-square w-[clamp(92px,13dvh,168px)] shrink-0">
          <div className="pointer-events-none absolute -inset-[18%] rounded-full transition-opacity duration-700" style={{ opacity: t.running ? 1 : 0.55, background: `radial-gradient(closest-side, color-mix(in oklab, ${color} 30%, transparent), transparent)` }} />
          <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden>
            <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(235,228,214,0.1)" strokeWidth="3" />
            <circle cx="50" cy="50" r="44" fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * progress} style={{ transition: 'stroke-dashoffset 0.5s linear' }} />
          </svg>
          <div className="absolute inset-0 grid place-content-center text-center">
            <span className="t-num text-[clamp(24px,3.2dvh,36px)] text-bone-50" role="timer" aria-live="off">{fmtClock(left)}</span>
            <span className="mt-1 text-sm font-semibold text-bone-400">{t.mode === 'focus' ? 'Focus' : t.mode === 'short' ? 'Short break' : 'Long break'}</span>
          </div>
        </div>
        {current && <p className="max-w-full truncate text-sm font-semibold text-bone-300">On: <span className="text-bone-100">{current.title}</span></p>}
        <div className="flex items-center gap-2">
          <button className="btn btn-primary h-11 min-w-[124px] rounded-full" onClick={toggle}>{t.running ? <><Pause size={18} />Pause</> : <><Play size={18} />{progress > 0.001 ? 'Resume' : 'Begin'}</>}</button>
          <button className="btn btn-icon h-11 w-11 rounded-full" aria-label="Reset timer" onClick={() => t.reset(dur)}><RotateCcw size={18} /></button>
        </div>
        <div className="w-full max-w-[280px] [@media(min-width:1024px)_and_(max-height:780px)]:hidden">
          <div className="mb-1.5 flex items-baseline justify-between gap-3 whitespace-nowrap text-sm font-semibold text-bone-400">
            <span>Today</span>
            <span><span className="t-num text-base text-bone-50">{todayMin}</span> of {user.dailyFocusTarget} min</span>
          </div>
          <InkProgress value={todayMin / user.dailyFocusTarget} height={5} />
        </div>
      </div>
    </Widget>
  )
}

/* ---------- the next seven days ---------- */

type Item = { kind: 'task'; at: string; task: Task } | { kind: 'event'; at: string; id: string; title: string; allDay: boolean; shared: boolean }

function ComingUp({ className }: { className?: string }) {
  const me = useStore(s => s.currentUser)!
  const tasks = useStore(s => s.tasks)
  const events = useStore(s => s.events)
  const nav = useNavigate()
  const [sel, setSel] = useState<number | null>(null)
  const base = startOfDay(new Date())
  const days = Array.from({ length: 7 }, (_, i) => addDays(base, i + 1))
  const open = visibleTo(tasks, me).filter(t => t.status !== 'done' && t.dueDate)
  const evs = events.filter(e => e.owner === me || e.scope === 'shared')
  const itemsFor = (d: Date): Item[] => [
    ...evs.filter(e => isSameDay(new Date(e.start), d)).map(e => ({ kind: 'event' as const, at: e.allDay ? startOfDay(d).toISOString() : e.start, id: e.id, title: e.title, allDay: e.allDay, shared: e.scope === 'shared' })),
    ...open.filter(t => isSameDay(new Date(t.dueDate!), d)).map(t => ({ kind: 'task' as const, at: t.dueDate!, task: t })),
  ].sort((a, b) => a.at.localeCompare(b.at))
  const byDay = days.map(itemsFor)
  const total = byDay.reduce((a, l) => a + l.length, 0)
  const shown = sel === null ? days.map((d, i) => i) : [sel]

  return (
    <Widget title="Coming up" kanji="刻" className={className} action={<WidgetLink to="/calendar">Calendar</WidgetLink>}>
      <div role="group" aria-label="Show one day" className="grid shrink-0 grid-cols-7 gap-1 px-3 pb-1">
        {days.map((d, i) => {
          const on = sel === i
          const n = byDay[i].length
          return (
            <button key={i} aria-pressed={on} aria-label={`${format(d, 'EEEE d MMMM')}, ${n} ${n === 1 ? 'item' : 'items'}`} onClick={() => setSel(on ? null : i)}
              className={cn('flex flex-col items-center rounded-xl pb-1.5 pt-1 transition-colors', on ? 'text-[color:var(--on-accent)]' : 'text-bone-200 hover:bg-white/[0.06]')}
              style={on ? { background: 'var(--accent)' } : undefined}>
              <span className="text-sm font-semibold opacity-80">{format(d, 'EEEEEE')}</span>
              <span className="t-num text-lg">{format(d, 'd')}</span>
              <span className="mt-1 h-1.5 w-1.5 rounded-full" style={{ background: n ? (on ? 'var(--color-ink-950)' : 'var(--accent)') : 'transparent' }} />
            </button>
          )
        })}
      </div>
      <ScrollArea className="px-2 pb-5">
        {shown.map(i => {
          const items = byDay[i]
          if (!items.length && sel === null) return null
          return (
            <div key={i}>
              <GroupLabel>{isTomorrow(days[i]) ? 'Tomorrow' : format(days[i], 'EEEE d MMMM')}</GroupLabel>
              {items.length === 0 && <p className="px-2.5 py-1 text-base text-bone-500">Nothing planned.</p>}
              {items.map(it => it.kind === 'task'
                ? <MiniTask key={it.task.id} task={it.task} />
                : (
                  <button key={it.id} onClick={() => nav('/calendar')} className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-white/[0.045]">
                    <span className="t-num w-[52px] shrink-0 text-base text-bone-300">{it.allDay ? 'All day' : format(new Date(it.at), 'HH:mm')}</span>
                    <span className="min-w-0 flex-1 truncate text-base font-semibold text-bone-100">{it.title}</span>
                    {it.shared && <span className="t-jp shrink-0 text-base text-gold-400" title="Shared event">契</span>}
                  </button>
                ))}
            </div>
          )
        })}
        {sel === null && total === 0 && <EmptyNote title="A clear week" body="No deadlines or events in the next seven days." />}
      </ScrollArea>
    </Widget>
  )
}

/* ---------- the two of you ---------- */

function Together({ className }: { className?: string }) {
  const me = useStore(s => s.currentUser)!
  const users = useStore(s => s.users)
  const tasks = useStore(s => s.tasks)
  const partner = other(me)
  const theirs = mine(tasks, partner)
  const theirToday = theirs.filter(t => isDueToday(t) && t.status !== 'done').length
  const theirSealed = theirs.filter(t => t.completedAt && t.completedBy === partner && isToday(new Date(t.completedAt))).length
  const shared = tasks.filter(t => t.scope === 'shared' && t.status !== 'done').sort(byDue)
  const { phase, partner: joined } = useCloud()
  const signed = phase === 'ready' // with accounts, the partner's personal tasks are out of sight and out of the count

  return (
    <Widget title="Together" kanji="契" className={className} action={<WidgetLink to="/shared">Shared list</WidgetLink>}>
      {signed && !joined ? (
        <div className="mx-4 mb-1 shrink-0 space-y-2.5 rounded-2xl bg-white/[0.035] p-3">
          <p className="text-base font-semibold text-bone-100">{users[partner].name} has not joined yet. Send this link.</p>
          <InviteShare compact />
        </div>
      ) : <div className="mx-4 mb-1 flex shrink-0 items-center gap-3 rounded-2xl bg-white/[0.035] p-3">
        <Avatar id={partner} size={42} ring />
        <div className="min-w-0">
          <p className="truncate text-base font-bold" style={{ color: USERS_META[partner].soft }}>{users[partner].name}</p>
          <p className="truncate text-sm font-medium text-bone-300">{theirToday} due · {theirSealed} sealed today</p>
        </div>
      </div>}
      <ScrollArea className="px-2 pb-5">
        <GroupLabel>Shared and open · {shared.length}</GroupLabel>
        {shared.length === 0
          ? <p className="px-2.5 py-1 text-base text-bone-400 pretty">Nothing shared yet. Every task you write shows here, unless you make it Personal.</p>
          : shared.map(t => <MiniTask key={t.id} task={t} showDue />)}
      </ScrollArea>
    </Widget>
  )
}

/* ---------- goals ---------- */

function Promises({ className }: { className?: string }) {
  const me = useStore(s => s.currentUser)!
  const all = useStore(s => s.goals)
  const nav = useNavigate()
  const goals = all.filter(g => (g.owner === me || g.scope === 'shared') && !g.completedAt).sort((a, b) => b.progress / b.target - a.progress / a.target)
  return (
    <Widget title="Promises" kanji="誓" className={className} action={<WidgetLink to="/goals">Goals</WidgetLink>}>
      <ScrollArea className="px-5 pb-5">
        {goals.length === 0 ? (
          <EmptyNote title="No promises yet" body="A goal is a promise to yourself, or to each other." action={<button className="btn btn-sm mx-auto mt-3" onClick={() => nav('/goals')}>Make a promise</button>} />
        ) : (
          <ul className="space-y-4 pt-1">
            {goals.map(g => {
              const pct = Math.round(Math.min(1, g.progress / g.target) * 100)
              return (
                <li key={g.id}>
                  <button onClick={() => nav('/goals')} className="group w-full text-left">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-base font-semibold text-bone-100 transition-colors group-hover:text-bone-50">{g.title}</span>
                      <span className="t-num shrink-0 text-lg text-bone-50">{pct}%</span>
                    </span>
                    <InkProgress value={pct / 100} height={6} className="mt-2" color={g.scope === 'shared' ? '#ebe4d6' : 'var(--accent)'} />
                    <span className="mt-1.5 block truncate text-sm font-medium text-bone-400">{g.progress} of {g.target} {g.unit} · {g.horizon === 'long' ? 'long term' : g.horizon}{g.scope === 'shared' ? ' · shared' : ''}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </ScrollArea>
    </Widget>
  )
}

/* ---------- wide screens: the week in bars, and the latest entries ---------- */

function WeekWidget({ className }: { className?: string }) {
  const me = useStore(s => s.currentUser)!
  const tasks = useStore(s => s.tasks)
  const my = mine(tasks, me)
  const days = Array.from({ length: 7 }, (_, i) => subDays(startOfDay(new Date()), 6 - i))
  const sealedOn = (d: Date) => my.filter(t => t.completedAt && t.completedBy === me && isSameDay(new Date(t.completedAt), d)).length
  const counts = days.map(sealedOn)
  const total = counts.reduce((a, b) => a + b, 0)
  const before = my.filter(t => t.completedAt && t.completedBy === me && new Date(t.completedAt) >= subDays(days[0], 7) && new Date(t.completedAt) < days[0]).length
  const delta = total - before
  const max = Math.max(3, ...counts)
  return (
    <Widget title="Last seven days" kanji="週" className={className} action={<WidgetLink to="/analytics">Analytics</WidgetLink>}>
      <div className="flex flex-1 flex-col px-5 pb-4">
        <p className="text-base font-medium text-bone-300">
          <span className="t-num text-2xl text-bone-50">{total}</span> sealed · {delta === 0 ? (total ? 'same as the week before' : 'the first seal is waiting') : delta > 0 ? `${delta} more than the week before` : `${-delta} fewer than the week before`}
        </p>
        <div className="mt-3 flex min-h-[130px] flex-1 gap-2" role="img" aria-label={`Tasks sealed per day, oldest first: ${counts.join(', ')}`}>
          {counts.map((c, i) => (
            <div key={i} className="group flex flex-1 flex-col items-center gap-1.5" title={`${format(days[i], 'EEEE')}: ${c} sealed`}>
              <span className={cn('t-num text-sm transition-opacity', i === 6 ? 'text-bone-50' : 'text-bone-300 opacity-0 group-hover:opacity-100')}>{c}</span>
              <div className="flex w-full flex-1 items-end justify-center">
                <span className="w-full max-w-[26px] rounded-[4px] transition-[filter] group-hover:brightness-125" style={{ height: `${Math.max(3, (c / max) * 100)}%`, background: i === 6 ? 'var(--accent)' : 'rgba(235,228,214,0.3)' }} />
              </div>
              <span className={cn('text-sm font-semibold', i === 6 ? 'text-bone-50' : 'text-bone-500')}>{format(days[i], 'EEEEEE')}</span>
            </div>
          ))}
        </div>
      </div>
    </Widget>
  )
}

function LatestInk({ className }: { className?: string }) {
  const me = useStore(s => s.currentUser)!
  const users = useStore(s => s.users)
  const activity = useStore(s => s.activity)
  const items = activity.filter(a => a.user === me || a.scope === 'shared').slice(0, 14)
  return (
    <Widget title="Latest ink" kanji="筆" className={className} action={<WidgetLink to="/activity">History</WidgetLink>}>
      <ScrollArea className="px-4 pb-5">
        {items.length === 0 ? <EmptyNote title="Nothing written yet" body="What you and your partner do will show up here." /> : (
          <ul>
            {items.map(a => (
              <li key={a.id} className="flex items-start gap-3 py-2">
                <Avatar id={a.user} size={28} />
                <p className="min-w-0 flex-1 text-base leading-snug text-bone-200"><b className="font-semibold" style={{ color: USERS_META[a.user].soft }}>{users[a.user].name}</b> {a.text}</p>
                <span className="shrink-0 pt-0.5 text-sm text-bone-500">{formatDistanceToNowStrict(new Date(a.at))}</span>
              </li>
            ))}
          </ul>
        )}
      </ScrollArea>
    </Widget>
  )
}

/* ---------- page ---------- */

export default function Dashboard() {
  const root = useRef<HTMLDivElement>(null)
  const art = heroImage(new Date().getHours())

  useGSAP(() => {
    if (reducedMotion()) return
    const q = gsap.utils.selector(root)
    gsap.fromTo(q('.dh-in'), { y: 8, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3, stagger: 0.015, ease: 'ink', clearProps: 'transform,opacity' })
    gsap.fromTo(q('.dw'), { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, stagger: 0.02, ease: 'ink', clearProps: 'transform,opacity' })
  }, { scope: root })

  return (
    <div ref={root} className="relative fit:h-[calc(100dvh-var(--topbar-h))] fit:overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-[var(--topbar-h)] h-[75%] overflow-hidden">
        <img src={art} alt="" className="dash-art h-full w-full object-cover opacity-[0.22] grade" />
        <div className="absolute inset-0 bg-gradient-to-b from-ink-950/30 via-ink-950/75 to-ink-950" />
      </div>
      <div className="relative mx-auto flex h-full max-w-[1800px] flex-col gap-4 px-4 pb-6 md:px-8">
        <Header />
        <div className="grid gap-3.5 md:grid-cols-2 fit:min-h-0 fit:flex-1 fit:grid-cols-[1.3fr_1fr_1fr] fit:grid-rows-[minmax(0,1fr)_minmax(0,1fr)] fitwide:grid-cols-[1.25fr_1fr_1fr_1fr]">
          <TodayWidget className="min-h-[420px] md:col-span-2 fit:col-span-1 fit:row-span-2 fit:min-h-0" />
          <FocusWidget className="min-h-[340px] fit:col-start-2 fit:row-start-1 fit:min-h-0" />
          <ComingUp className="min-h-[340px] fit:col-start-2 fit:row-start-2 fit:min-h-0" />
          <Together className="min-h-[300px] fit:col-start-3 fit:row-start-1 fit:min-h-0" />
          <Promises className="min-h-[260px] fit:col-start-3 fit:row-start-2 fit:min-h-0" />
          <WeekWidget className="min-h-[260px] fit:hidden fitwide:col-start-4 fitwide:row-start-1 fitwide:flex" />
          <LatestInk className="min-h-[260px] fit:hidden fitwide:col-start-4 fitwide:row-start-2 fitwide:flex" />
        </div>
      </div>
    </div>
  )
}

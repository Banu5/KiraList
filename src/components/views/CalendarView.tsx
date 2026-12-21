import { useEffect, useMemo, useRef, useState } from 'react'
import { addDays, addMinutes, addMonths, addWeeks, differenceInMinutes, eachDayOfInterval, endOfDay, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, isToday, setHours, startOfDay, startOfMonth, startOfWeek, subMonths, subWeeks, subDays } from 'date-fns'
import { ChevronLeft, ChevronRight, Plus, MapPin, Repeat, Bell, Trash2 } from 'lucide-react'
import { useStore } from '@/store/useStore'
import { useUI } from '@/store/useUI'
import { gsap, reducedMotion } from '@/lib/gsap'
import { PRIORITY, USERS_META } from '@/lib/constants'
import { cn } from '@/lib/utils'
import type { CalEvent, Task, Scope, Recurrence } from '@/types'
import { Modal } from '@/components/kit'
import { DateField } from '@/components/kit/DateField'
import { useOpenTask } from '@/components/tasks/TaskBits'
import { Blink, SIGNAL, StatusDot, StatusLegend, signalOf } from '@/components/tasks/StatusDot'

type Mode = 'month' | 'week' | 'day'
export type Occ = CalEvent & { occ: string }

export function expand(events: CalEvent[], from: Date, to: Date): Occ[] {
  const out: Occ[] = []
  for (const e of events) {
    const s0 = new Date(e.start), e0 = new Date(e.end)
    const dur = e0.getTime() - s0.getTime()
    if (e.recurrence === 'none') { if (e0 >= from && s0 <= to) out.push({ ...e, occ: e.id }); continue }
    let s = s0, guard = 0
    while (s <= to && guard++ < 400) {
      const en = new Date(s.getTime() + dur)
      if (en >= from) out.push({ ...e, start: s.toISOString(), end: en.toISOString(), occ: `${e.id}@${s.toISOString()}` })
      s = e.recurrence === 'daily' ? addDays(s, 1) : e.recurrence === 'weekly' ? addWeeks(s, 1) : addMonths(s, 1)
    }
  }
  return out.sort((a, b) => a.start.localeCompare(b.start))
}

const evColor = (e: CalEvent) => (e.scope === 'shared' ? '#ebe4d6' : USERS_META[e.owner].color)

/* ---------- Event editor ---------- */
export function EventModal({ open, onOpenChange, initial }: { open: boolean; onOpenChange: (v: boolean) => void; initial?: Partial<CalEvent> & { id?: string } }) {
  const addEvent = useStore(s => s.addEvent)
  const updateEvent = useStore(s => s.updateEvent)
  const deleteEvent = useStore(s => s.deleteEvent)
  const toast = useUI(s => s.toast)
  const [f, setF] = useState({ title: '', description: '', allDay: false, start: '', end: '', scope: 'personal' as Scope, recurrence: 'none' as Recurrence, reminder: '', location: '' })
  const [bad, setBad] = useState(false)
  const loc = (iso: string) => format(new Date(iso), "yyyy-MM-dd'T'HH:mm")
  useEffect(() => {
    if (!open) return
    const s = initial?.start ? new Date(initial.start) : setHours(startOfDay(new Date()), new Date().getHours() + 1)
    const e = initial?.end ? new Date(initial.end) : addMinutes(s, 60)
    setF({ title: initial?.title ?? '', description: initial?.description ?? '', allDay: initial?.allDay ?? false, start: loc(s.toISOString()), end: loc(e.toISOString()), scope: initial?.scope ?? 'personal', recurrence: initial?.recurrence ?? 'none', reminder: initial?.reminder != null ? String(initial.reminder) : '', location: initial?.location ?? '' })
    setBad(false)
  }, [open])
  const editing = !!initial?.id
  // moving the start carries the end along, so the event keeps its length
  const moveStart = (v: string) => {
    const s = v.length === 10 ? `${v}T${f.start.slice(11)}` : v
    const length = Math.max(0, +new Date(f.end) - +new Date(f.start))
    setF({ ...f, start: s, end: loc(new Date(+new Date(s) + length).toISOString()) })
  }
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault()
    if (!f.title.trim()) { setBad(true); return }
    let s = new Date(f.start), e = new Date(f.end)
    if (e <= s) e = addMinutes(s, 30)
    if (f.allDay) { s = startOfDay(s); e = endOfDay(s) }
    const data = { title: f.title.trim(), description: f.description, allDay: f.allDay, start: s.toISOString(), end: e.toISOString(), scope: f.scope, recurrence: f.recurrence, reminder: f.reminder ? Number(f.reminder) : undefined, location: f.location || undefined }
    if (editing) { updateEvent(initial!.id!, data); toast({ kind: 'info', title: 'Event rewritten', body: data.title }) }
    else { addEvent(data); toast({ kind: 'success', title: 'Event scheduled', body: `${data.title}, ${format(s, 'EEE d MMM, HH:mm')}` }) }
    onOpenChange(false)
  }
  return (
    <Modal open={open} onOpenChange={onOpenChange} title={editing ? 'Edit event' : 'Schedule an event'}>
      <form onSubmit={submit} className="mt-6 space-y-5">
        <label className="block"><span className="label">Title</span><input autoFocus className="field text-lg" aria-invalid={bad} value={f.title} onChange={e => { setF({ ...f, title: e.target.value }); setBad(false) }} placeholder="Dinner, meeting, a quiet walk" />{bad && <span className="mt-1 block text-sm font-semibold text-blood-300">Give the event a name.</span>}</label>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className={cn(f.allDay && 'sm:col-span-2')}><span className="label">{f.allDay ? 'Day' : 'Starts'}</span><DateField label={f.allDay ? 'Day' : 'Starts'} time={!f.allDay} needsTime clearable={false} value={f.start} onChange={moveStart} /></div>
          {!f.allDay && <div><span className="label">Ends</span><DateField label="Ends" time needsTime clearable={false} min={f.start} value={f.end} onChange={v => setF({ ...f, end: v })} /></div>}
        </div>
        <label className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl border border-white/10 px-4"><input type="checkbox" className="h-5 w-5 accent-[color:var(--accent)]" checked={f.allDay} onChange={e => setF({ ...f, allDay: e.target.checked })} /><span className="font-semibold">All day</span></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><span className="label">For</span>
            <div className="grid grid-cols-2 gap-2">{(['personal', 'shared'] as Scope[]).map(s => <button type="button" key={s} onClick={() => setF({ ...f, scope: s })} className={cn('min-h-[48px] rounded-xl border font-semibold capitalize', f.scope === s ? 'border-white/30 bg-white/[0.07]' : 'border-white/10 text-bone-300')}>{s === 'personal' ? 'Just me' : 'Both of us'}</button>)}</div>
          </div>
          <label><span className="label">Repeats</span><select className="field" value={f.recurrence} onChange={e => setF({ ...f, recurrence: e.target.value as Recurrence })}><option value="none">Does not repeat</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label>
          <label><span className="label">Reminder</span><select className="field" value={f.reminder} onChange={e => setF({ ...f, reminder: e.target.value })}><option value="">None</option><option value="10">10 minutes before</option><option value="30">30 minutes before</option><option value="60">1 hour before</option><option value="1440">1 day before</option></select></label>
          <label><span className="label">Location</span><input className="field" value={f.location} onChange={e => setF({ ...f, location: e.target.value })} placeholder="Optional" /></label>
        </div>
        <label className="block"><span className="label">Notes</span><textarea className="field min-h-[90px]" value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></label>
        <div className="flex items-center gap-3 pt-2">
          {editing && <button type="button" className="btn text-blood-300" onClick={() => { deleteEvent(initial!.id!); toast({ kind: 'error', title: 'Event erased', body: f.title }); onOpenChange(false) }}><Trash2 size={18} />Delete</button>}
          <button type="button" className="btn btn-ghost ml-auto" onClick={() => onOpenChange(false)}>Cancel</button>
          <button className="btn btn-primary">{editing ? 'Save' : 'Schedule'}</button>
        </div>
      </form>
    </Modal>
  )
}

function EventDetail({ e, onEdit }: { e: Occ; onEdit: () => void }) {
  const users = useStore(s => s.users)
  return (
    <div className="space-y-4 pt-4">
      <p className="text-lg text-bone-200">{e.allDay ? format(new Date(e.start), 'EEEE d MMMM') + ', all day' : `${format(new Date(e.start), 'EEEE d MMMM, HH:mm')} to ${format(new Date(e.end), 'HH:mm')}`}</p>
      <div className="flex flex-wrap gap-2">
        <span className="chip">{e.scope === 'shared' ? 'Shared with both' : `${users[e.owner].name} only`}</span>
        {e.recurrence !== 'none' && <span className="chip capitalize"><Repeat size={14} />{e.recurrence}</span>}
        {e.reminder != null && <span className="chip"><Bell size={14} />{e.reminder >= 1440 ? '1 day' : `${e.reminder} min`} before</span>}
        {e.location && <span className="chip"><MapPin size={14} />{e.location}</span>}
      </div>
      {e.description && <p className="text-lg leading-relaxed text-bone-100">{e.description}</p>}
      <button className="btn" onClick={onEdit}>Edit event</button>
    </div>
  )
}

/* ---------- A task on the calendar: color and blink say where it stands ---------- */
function TaskChip({ t }: { t: Task }) {
  const openTask = useOpenTask()
  const sig = signalOf(t)
  const { color, label } = SIGNAL[sig]
  return (
    <button draggable onDragStart={e => e.dataTransfer.setData('text/task', t.id)} onClick={e => { e.stopPropagation(); openTask(t.id) }}
      className="cv-item relative flex min-h-[30px] w-full items-center gap-2 overflow-hidden rounded-lg border px-2 text-left text-[15px] font-semibold text-bone-50 transition-[filter,translate] duration-200 hover:-translate-y-px hover:brightness-125"
      style={{ borderColor: `${color}55`, background: `${color}14` }} title={`${t.title}. ${label}, ${PRIORITY[t.priority].label} priority`}>
      <Blink className="st-wash" style={{ color }} />
      <StatusDot s={sig} blink /><span className={cn('relative truncate', sig === 'done' && 'text-bone-300 line-through')}>{t.title}</span><span className="sr-only">, {label}</span>
    </button>
  )
}

/* ---------- The calendar ---------- */
export function CalendarView({ tasks, withEvents = true, initialMode = 'month' }: { tasks: Task[]; withEvents?: boolean; initialMode?: Mode }) {
  const me = useStore(s => s.currentUser)!
  const allEvents = useStore(s => s.events)
  const update = useStore(s => s.updateTask)
  const prefs = useStore(s => s.prefs)
  const openTask = useOpenTask()
  const [mode, setMode] = useState<Mode>(initialMode)
  const [cursor, setCursor] = useState(new Date())
  const [editor, setEditor] = useState<{ open: boolean; initial?: Partial<CalEvent> & { id?: string } }>({ open: false })
  const [detail, setDetail] = useState<Occ | null>(null)
  const body = useRef<HTMLDivElement>(null)
  const dir = useRef(0)
  const ws = prefs.weekStartsOn

  const range = useMemo(() => {
    if (mode === 'month') return { from: startOfWeek(startOfMonth(cursor), { weekStartsOn: ws }), to: endOfWeek(endOfMonth(cursor), { weekStartsOn: ws }) }
    if (mode === 'week') return { from: startOfWeek(cursor, { weekStartsOn: ws }), to: endOfWeek(cursor, { weekStartsOn: ws }) }
    return { from: startOfDay(cursor), to: endOfDay(cursor) }
  }, [mode, cursor, ws])

  const events = withEvents ? expand(allEvents.filter(e => e.owner === me || e.scope === 'shared'), range.from, range.to) : []
  const dated = tasks.filter(t => t.dueDate)
  const days = eachDayOfInterval({ start: range.from, end: range.to })

  const shownAt = useRef('')
  const step = (d: 1 | -1) => {
    dir.current = d
    setCursor(c => mode === 'month' ? (d > 0 ? addMonths(c, 1) : subMonths(c, 1)) : mode === 'week' ? (d > 0 ? addWeeks(c, 1) : subWeeks(c, 1)) : (d > 0 ? addDays(c, 1) : subDays(c, 1)))
  }
  useEffect(() => {
    // slides only when you step to another month, week or day; the first view is simply there
    if (reducedMotion() || !body.current || shownAt.current === `${mode}${+cursor}`) return
    const first = !shownAt.current
    shownAt.current = `${mode}${+cursor}`
    if (first) return
    gsap.fromTo(body.current, { x: dir.current * 24, opacity: 0 }, { x: 0, opacity: 1, duration: 0.25, ease: 'ink' })
  }, [cursor, mode])

  const title = mode === 'month' ? format(cursor, 'MMMM yyyy') : mode === 'week' ? `${format(range.from, 'd MMM')} to ${format(range.to, 'd MMM yyyy')}` : format(cursor, 'EEEE, d MMMM')

  const onDropDay = (d: Date, e: React.DragEvent) => {
    const id = e.dataTransfer.getData('text/task')
    const t = tasks.find(x => x.id === id)
    if (!t?.dueDate) return
    const old = new Date(t.dueDate)
    const next = new Date(d); next.setHours(old.getHours(), old.getMinutes())
    update(id, { dueDate: next.toISOString() }, `moved "${t.title}" to ${format(next, 'd MMM')}`)
  }

  const EventChip = ({ e }: { e: Occ }) => (
    <button onClick={ev => { ev.stopPropagation(); setDetail(e) }} className="cv-item flex min-h-[28px] w-full items-center gap-1.5 truncate rounded-lg px-2 text-left text-[15px] font-semibold text-ink-950 transition-all hover:-translate-y-px hover:brightness-110" style={{ background: evColor(e) }} title={e.title}>
      {!e.allDay && <span className="shrink-0 font-mono text-[15px] opacity-70">{format(new Date(e.start), 'HH:mm')}</span>}<span className="truncate">{e.title}</span>
    </button>
  )

  const HOURS = Array.from({ length: 18 }, (_, i) => i + 6)
  const HOUR_H = mode === 'day' ? 76 : 60

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1">
          <button className="btn btn-icon" aria-label="Previous" onClick={() => step(-1)}><ChevronLeft size={20} /></button>
          <button className="btn btn-icon" aria-label="Next" onClick={() => step(1)}><ChevronRight size={20} /></button>
          <button className="btn ml-1" onClick={() => { dir.current = 0; setCursor(new Date()) }}>Today</button>
        </div>
        <h3 className="t-gothic min-w-0 text-4xl text-bone-50 md:text-5xl">{title}</h3>
        <div className="flex w-full items-center justify-between gap-2 sm:ml-auto sm:w-auto">
          <div className="flex rounded-xl border border-white/10 p-1" role="tablist" aria-label="Calendar view">
            {(['month', 'week', 'day'] as Mode[]).map(m => (
              <button key={m} role="tab" aria-selected={mode === m} onClick={() => { dir.current = 0; setMode(m) }} className={cn('min-h-[40px] rounded-lg px-3 font-semibold capitalize sm:px-4 transition-colors', mode === m ? 'bg-white/10 text-bone-50' : 'text-bone-400 hover:text-bone-100')}>{m}</button>
            ))}
          </div>
          {withEvents && <button className="btn btn-primary" onClick={() => setEditor({ open: true, initial: { start: setHours(startOfDay(cursor), 10).toISOString() } })}><Plus size={18} />Event</button>}
        </div>
      </div>

      <div ref={body}>
        {mode === 'month' && (
          <div className="overflow-hidden rounded-[24px] border border-white/[0.08]">
            <div className="grid grid-cols-7 border-b border-white/[0.08] bg-ink-900/80">
              {days.slice(0, 7).map(d => <div key={d.toISOString()} className="py-3 text-center text-sm font-bold text-bone-400"><span className="hidden sm:inline">{format(d, 'EEEE')}</span><span className="sm:hidden">{format(d, 'EEEEE')}</span></div>)}
            </div>
            <div className="grid grid-cols-7">
              {days.map(d => {
                const dt = dated.filter(t => isSameDay(new Date(t.dueDate!), d))
                const de = events.filter(e => isSameDay(new Date(e.start), d))
                const items = de.length + dt.length
                const today = isToday(d)
                return (
                  <div key={d.toISOString()}
                    onDragOver={e => { e.preventDefault(); e.currentTarget.dataset.over = '1' }} onDragLeave={e => delete e.currentTarget.dataset.over}
                    onDrop={e => { delete e.currentTarget.dataset.over; onDropDay(d, e) }}
                    onDoubleClick={() => withEvents && setEditor({ open: true, initial: { start: setHours(d, 10).toISOString(), end: setHours(d, 11).toISOString() } })}
                    onClick={() => { if (window.innerWidth < 768) { setCursor(d); setMode('day') } }}
                    className={cn('group relative min-h-[92px] border-b border-r border-white/[0.06] p-1.5 transition-colors data-[over]:bg-[color:var(--accent)]/10 md:min-h-[132px] md:p-2', !isSameMonth(d, cursor) && 'bg-ink-950/60', 'hover:bg-white/[0.025]')}>
                    <div className="mb-1 flex items-center justify-between">
                      <button onClick={e => { e.stopPropagation(); setCursor(d); setMode('day') }} className={cn('grid h-9 w-9 place-items-center rounded-full text-base font-bold tabular transition-colors', today ? 'text-[color:var(--on-accent)]' : isSameMonth(d, cursor) ? 'text-bone-100 hover:bg-white/10' : 'text-bone-500')} style={today ? { background: 'var(--accent)' } : undefined}>{format(d, 'd')}</button>
                      {withEvents && <button aria-label={`Add event on ${format(d, 'd MMMM')}`} onClick={e => { e.stopPropagation(); setEditor({ open: true, initial: { start: setHours(d, 10).toISOString(), end: setHours(d, 11).toISOString() } }) }} className="hidden h-8 w-8 place-items-center rounded-lg text-bone-400 opacity-0 transition-opacity hover:bg-white/10 group-hover:opacity-100 md:grid"><Plus size={16} /></button>}
                    </div>
                    <div className="hidden space-y-1 md:block">
                      {de.slice(0, 2).map(e => <EventChip key={e.occ} e={e} />)}
                      {dt.slice(0, Math.max(0, 3 - Math.min(2, de.length))).map(t => <TaskChip key={t.id} t={t} />)}
                      {items > 3 && <button onClick={e => { e.stopPropagation(); setCursor(d); setMode('day') }} className="px-2 text-sm font-semibold text-bone-400 hover:text-bone-100">{items - 3} more</button>}
                    </div>
                    {items > 0 && <div className="flex flex-wrap gap-1 px-1 md:hidden">{de.slice(0, 3).map(e => <span key={e.occ} className="h-2 w-2 rounded-full" style={{ background: evColor(e) }} />)}{dt.slice(0, 3).map(t => <StatusDot key={t.id} s={signalOf(t)} blink className="st-small" />)}</div>}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {(mode === 'week' || mode === 'day') && (
          <div className="overflow-hidden rounded-[24px] border border-white/[0.08]">
            <div className="overflow-x-auto" data-lenis-prevent-touch>
              <div className={mode === 'week' ? 'min-w-[860px]' : ''}>
                <div className="grid border-b border-white/[0.08] bg-ink-900/80" style={{ gridTemplateColumns: `72px repeat(${days.length}, 1fr)` }}>
                  <div />
                  {days.map(d => (
                    <button key={d.toISOString()} onClick={() => { setCursor(d); setMode('day') }} className="py-3 text-center">
                      <p className="text-sm font-bold text-bone-400">{format(d, 'EEE')}</p>
                      <p className={cn('mx-auto mt-0.5 grid h-10 w-10 place-items-center rounded-full text-xl font-bold tabular', isToday(d) ? 'text-[color:var(--on-accent)]' : 'text-bone-100')} style={isToday(d) ? { background: 'var(--accent)' } : undefined}>{format(d, 'd')}</p>
                    </button>
                  ))}
                </div>
                {/* all day + deadlines row */}
                <div className="grid border-b border-white/[0.08] bg-ink-900/40" style={{ gridTemplateColumns: `72px repeat(${days.length}, 1fr)` }}>
                  <div className="px-2 py-2 text-right text-sm text-bone-500">All day</div>
                  {days.map(d => (
                    <div key={d.toISOString()} className="space-y-1 border-l border-white/[0.06] p-1.5" onDragOver={e => e.preventDefault()} onDrop={e => onDropDay(d, e)}>
                      {events.filter(e => e.allDay && isSameDay(new Date(e.start), d)).map(e => <EventChip key={e.occ} e={e} />)}
                      {dated.filter(t => isSameDay(new Date(t.dueDate!), d)).map(t => <TaskChip key={t.id} t={t} />)}
                    </div>
                  ))}
                </div>
                <div className="relative grid max-h-[68vh] overflow-y-auto" style={{ gridTemplateColumns: `72px repeat(${days.length}, 1fr)` }} data-lenis-prevent>
                  <div>{HOURS.map(h => <div key={h} className="pr-3 text-right text-sm text-bone-500 tabular" style={{ height: HOUR_H }}>{String(h).padStart(2, '0')}:00</div>)}</div>
                  {days.map(d => (
                    <div key={d.toISOString()} className="relative border-l border-white/[0.06]">
                      {HOURS.map(h => (
                        <button key={h} aria-label={`New event ${format(d, 'EEE d')} at ${h}:00`} onClick={() => withEvents && setEditor({ open: true, initial: { start: setHours(startOfDay(d), h).toISOString(), end: setHours(startOfDay(d), h + 1).toISOString() } })}
                          className="block w-full border-b border-white/[0.04] transition-colors hover:bg-white/[0.03]" style={{ height: HOUR_H }} />
                      ))}
                      {events.filter(e => !e.allDay && isSameDay(new Date(e.start), d)).map(e => {
                        const s = new Date(e.start)
                        const top = ((s.getHours() + s.getMinutes() / 60) - 6) * HOUR_H
                        const h = Math.max(30, (differenceInMinutes(new Date(e.end), s) / 60) * HOUR_H - 4)
                        return (
                          <button key={e.occ} onClick={() => setDetail(e)} className="cv-item absolute left-1 right-1 overflow-hidden rounded-xl border-l-0 p-2 text-left text-ink-950 shadow-[0_10px_20px_-10px_rgba(0,0,0,0.8)] transition-transform hover:z-10 hover:scale-[1.03]" style={{ top: Math.max(0, top), height: h, background: evColor(e) }}>
                            <p className="truncate text-[15px] font-bold leading-tight">{e.title}</p>
                            {h > 44 && <p className="font-mono text-[15px] opacity-70">{format(s, 'HH:mm')} to {format(new Date(e.end), 'HH:mm')}</p>}
                          </button>
                        )
                      })}
                      {dated.filter(t => isSameDay(new Date(t.dueDate!), d)).map(t => {
                        const s = new Date(t.dueDate!)
                        const top = ((s.getHours() + s.getMinutes() / 60) - 6) * HOUR_H
                        if (top < 0) return null
                        return (
                          <button key={t.id} onClick={() => openTask(t.id)} className="cv-item absolute right-1 flex max-w-[92%] items-center gap-2 overflow-hidden rounded-full bg-ink-800 py-1 pl-3 pr-3 text-[15px] font-semibold text-bone-100 ring-1 ring-white/15 hover:ring-white/40" style={{ top: top - 14 }} title={`${t.title}. ${SIGNAL[signalOf(t)].label}, ${PRIORITY[t.priority].label} priority`}>
                            <StatusDot s={signalOf(t)} blink /><span className={cn('truncate', t.status === 'done' && 'text-bone-400 line-through')}>{t.title}</span>
                          </button>
                        )
                      })}
                      {isToday(d) && (() => { const n = new Date(); const top = ((n.getHours() + n.getMinutes() / 60) - 6) * HOUR_H; return top > 0 ? <div className="pointer-events-none absolute left-0 right-0 z-10 h-[2px]" style={{ top, background: 'var(--accent)', boxShadow: '0 0 12px var(--accent)' }}><span className="absolute -left-1.5 -top-[5px] h-3 w-3 rounded-full" style={{ background: 'var(--accent)' }} /></div> : null })()}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
      <StatusLegend className="mt-5" />
      <p className="mt-3 text-sm text-bone-500">Drag a task onto another day to move its deadline. Double click a day, or click an hour, to schedule an event.</p>

      <EventModal open={editor.open} onOpenChange={v => setEditor(s => ({ ...s, open: v }))} initial={editor.initial} />
      <Modal open={!!detail} onOpenChange={v => !v && setDetail(null)} title={detail?.title ?? ''}>
        {detail && <EventDetail e={detail} onEdit={() => { const base = allEvents.find(x => x.id === detail.id); setDetail(null); setEditor({ open: true, initial: base }) }} />}
      </Modal>
    </div>
  )
}

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Popover } from 'radix-ui'
import { addDays, addMonths, eachDayOfInterval, format, isSameDay, isSameMonth, isSameYear, isToday, nextMonday, nextSaturday, startOfDay, startOfMonth, startOfWeek } from 'date-fns'
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useStore } from '@/store/useStore'
import { cn } from '@/lib/utils'

const TIMES = [['09:00', 'Morning'], ['12:00', 'Noon'], ['15:00', 'Afternoon'], ['18:00', 'Evening'], ['21:00', 'Night']] as const

/** "2026-12-22" on its own would be read as UTC, so date-only values are pinned to local midnight. */
const read = (v: string) => { if (!v) return null; const d = new Date(v.length === 10 ? `${v}T00:00` : v); return isNaN(+d) ? null : d }

/** Accepts what people actually type: 17:30, 1730, 5pm, 5:30 pm. */
export function parseTime(text: string) {
  const m = text.trim().match(/^(\d{1,2})(?:[:. ]?(\d{2}))?\s*(am|pm)?$/i)
  if (!m) return null
  let h = Number(m[1])
  const min = Number(m[2] ?? 0), half = m[3]?.toLowerCase()
  if (half) { if (h < 1 || h > 12) return null; h = (h % 12) + (half === 'pm' ? 12 : 0) }
  return h > 23 || min > 59 ? null : `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`
}

interface Props {
  value: string
  onChange: (v: string) => void
  /** Accessible name, usually the same words as the visible label. */
  label: string
  /** Offer a time as well. Values are then "yyyy-MM-ddTHH:mm"; midnight means no time was chosen. */
  time?: boolean
  /** The time cannot be left out (events need one). */
  needsTime?: boolean
  /** The date can be emptied again. */
  clearable?: boolean
  /** Days before this one cannot be picked. */
  min?: string
  placeholder?: string
  className?: string
}

/** One date picker for the whole app: shortcuts first, a month to click in, and times you can pick or type. */
export function DateField({ value, onChange, label, time = false, needsTime = false, clearable = true, min, placeholder = 'Pick a date', className }: Props) {
  const weekStartsOn = useStore(s => s.prefs.weekStartsOn)
  const picked = read(value)
  const floor = min ? startOfDay(read(min) ?? 0) : null
  const [open, setOpen] = useState(false)
  const [month, setMonth] = useState(() => startOfMonth(picked ?? new Date()))
  const [focusDay, setFocusDay] = useState(() => startOfDay(picked ?? new Date()))
  const [typed, setTyped] = useState('')
  const grid = useRef<HTMLDivElement>(null)
  const moved = useRef(false)

  const clock = picked ? format(picked, 'HH:mm') : '00:00'
  const hasTime = time && !!picked && (needsTime || clock !== '00:00')
  const days = useMemo(() => { const from = startOfWeek(month, { weekStartsOn }); return eachDayOfInterval({ start: from, end: addDays(from, 41) }) }, [month, weekStartsOn])

  const onOpen = (o: boolean) => {
    if (o) {
      const d = picked ?? new Date()
      setMonth(startOfMonth(d)); setFocusDay(startOfDay(d)); setTyped(hasTime ? clock : '')
    }
    setOpen(o)
  }
  const emit = (day: Date, t: string) => onChange(time ? `${format(day, 'yyyy-MM-dd')}T${t}` : format(day, 'yyyy-MM-dd'))
  const blocked = (d: Date) => !!floor && d < floor
  const pickDay = (d: Date) => {
    if (blocked(d)) return
    emit(d, clock)
    setMonth(startOfMonth(d)); setFocusDay(d)
    if (!time) setOpen(false)
  }
  const pickTime = (t: string) => { emit(picked ?? startOfDay(new Date()), t); setTyped(t === '00:00' ? '' : t) }

  const today = startOfDay(new Date())
  const shortcuts: [string, Date][] = [['Today', today], ['Tomorrow', addDays(today, 1)], ['Weekend', nextSaturday(today)], ['Next week', nextMonday(today)]]

  const onKey = (e: KeyboardEvent) => {
    const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
    const next = e.key in step ? addDays(focusDay, step[e.key]) : e.key === 'PageUp' ? addMonths(focusDay, -1) : e.key === 'PageDown' ? addMonths(focusDay, 1) : null
    if (!next) return
    e.preventDefault()
    moved.current = true
    setFocusDay(next)
    if (!isSameMonth(next, month)) setMonth(startOfMonth(next))
  }
  useEffect(() => {
    if (!moved.current) return
    moved.current = false
    grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus()
  }, [focusDay, month])

  const turn = (n: number) => { const m = addMonths(month, n); setMonth(m); setFocusDay(m) }
  const text = picked ? `${format(picked, isSameYear(picked, today) ? 'EEE d MMM' : 'EEE d MMM yyyy')}${hasTime ? `, ${clock}` : ''}` : placeholder
  const badTime = typed.trim() !== '' && !parseTime(typed)

  return (
    <Popover.Root open={open} onOpenChange={onOpen}>
      <div className={cn('relative', className)}>
        <Popover.Trigger asChild>
          <button type="button" aria-label={`${label}: ${picked ? text : 'not set'}`} className={cn('field flex items-center gap-3 text-left font-semibold', clearable && picked && 'pr-12', !picked && 'font-medium text-bone-400')}>
            <CalendarDays size={18} className="shrink-0 text-bone-400" />
            <span className="truncate">{text}</span>
          </button>
        </Popover.Trigger>
        {clearable && picked && (
          <button type="button" aria-label={`Clear ${label.toLowerCase()}`} onClick={() => onChange('')} className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-bone-400 transition-colors hover:bg-white/[0.07] hover:text-bone-50"><X size={17} /></button>
        )}
      </div>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={8} collisionPadding={12} data-lenis-prevent aria-label={label}
          onOpenAutoFocus={e => { e.preventDefault(); grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true }) }}
          className={cn('k-date z-[130] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto rounded-2xl border border-white/12 bg-ink-800 text-bone-100 shadow-[0_30px_70px_-20px_rgba(0,0,0,0.95)] outline-none', time ? 'w-[min(324px,calc(100vw-24px))] sm:w-[504px]' : 'w-[min(324px,calc(100vw-24px))]')}>
          <div className={cn('grid grid-cols-3 gap-1.5 border-b border-white/[0.08] p-3', time && 'sm:grid-cols-4')}>
            {shortcuts.map(([name, d]) => (
              <button key={name} type="button" disabled={blocked(d)} onClick={() => pickDay(d)} title={format(d, 'EEEE d MMMM')}
                className={cn('min-h-[38px] rounded-lg text-[15px] font-semibold transition-colors disabled:opacity-35', name === 'Weekend' && (time ? 'hidden sm:block' : 'hidden'), picked && isSameDay(picked, d) ? 'bg-white/[0.12] text-bone-50' : 'bg-white/[0.04] text-bone-200 hover:bg-white/[0.09]')}>{name}</button>
            ))}
          </div>
          <div className={cn(time && 'sm:grid sm:grid-cols-[324px_1fr]')}>
            <div className="p-3">
              <div className="mb-1 flex items-center justify-between">
                <button type="button" aria-label="Previous month" onClick={() => turn(-1)} className="grid h-10 w-10 place-items-center rounded-lg text-bone-300 transition-colors hover:bg-white/[0.07] hover:text-bone-50"><ChevronLeft size={20} /></button>
                <p className="text-base font-bold text-bone-50" aria-live="polite">{format(month, 'MMMM yyyy')}</p>
                <button type="button" aria-label="Next month" onClick={() => turn(1)} className="grid h-10 w-10 place-items-center rounded-lg text-bone-300 transition-colors hover:bg-white/[0.07] hover:text-bone-50"><ChevronRight size={20} /></button>
              </div>
              <div className="grid grid-cols-7 text-center text-[15px] font-semibold text-bone-400" aria-hidden>
                {days.slice(0, 7).map(d => <span key={+d} className="pb-1">{format(d, 'EEEEEE')}</span>)}
              </div>
              <div ref={grid} className="grid grid-cols-7 gap-y-0.5" onKeyDown={onKey}>
                {days.map(d => {
                  const on = !!picked && isSameDay(picked, d)
                  return (
                    <button key={+d} type="button" tabIndex={isSameDay(d, focusDay) ? 0 : -1} disabled={blocked(d)} aria-pressed={on} aria-current={isToday(d) ? 'date' : undefined} aria-label={format(d, 'EEEE d MMMM yyyy')} onClick={() => pickDay(d)}
                      className={cn('mx-auto grid h-[38px] w-[38px] place-items-center rounded-lg text-base font-semibold tabular transition-colors disabled:opacity-30',
                        on ? 'font-bold text-[color:var(--on-accent)]' : isSameMonth(d, month) ? 'text-bone-100 hover:bg-white/[0.09]' : 'text-bone-500 hover:bg-white/[0.06]',
                        isToday(d) && !on && 'ring-1 ring-inset ring-[color:var(--accent-soft)]')}
                      style={on ? { background: 'var(--accent)' } : undefined}>{format(d, 'd')}</button>
                  )
                })}
              </div>
            </div>
            {time && (
              <div className="border-t border-white/[0.08] p-3 sm:border-l sm:border-t-0">
                <label className="block">
                  <span className="mb-1.5 block text-[15px] font-semibold text-bone-300">Time</span>
                  <input value={typed} onChange={e => { setTyped(e.target.value); const t = parseTime(e.target.value); if (t) emit(picked ?? today, t) }}
                    onBlur={() => { const t = parseTime(typed); if (t) setTyped(t) }}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (!badTime) setOpen(false) } }}
                    placeholder="17:30 or 5pm" aria-invalid={badTime} aria-label={`${label} time`} className="field !min-h-[42px] !px-3 !py-1.5 font-semibold" />
                </label>
                <div className="mt-2 grid grid-cols-2 gap-1 sm:grid-cols-1">
                  {!needsTime && <TimeOption on={!!picked && !hasTime} onClick={() => pickTime('00:00')} name="No time" />}
                  {TIMES.map(([t, name]) => <TimeOption key={t} on={hasTime && clock === t} onClick={() => pickTime(t)} name={name} t={t} />)}
                </div>
              </div>
            )}
          </div>
          {time && (
            <div className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-white/[0.08] bg-ink-800 px-3 py-2.5">
              <p className="truncate pl-1 text-base font-semibold text-bone-200">{picked ? text : 'No date yet'}</p>
              <button type="button" className="btn btn-primary btn-sm shrink-0" onClick={() => setOpen(false)}>Done</button>
            </div>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

function TimeOption({ on, onClick, name, t }: { on: boolean; onClick: () => void; name: string; t?: string }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cn('flex min-h-[36px] items-center justify-between gap-2 rounded-lg px-2.5 text-[15px] font-semibold transition-colors', on ? 'text-ink-950' : 'text-bone-200 hover:bg-white/[0.08]')} style={on ? { background: 'var(--accent)' } : undefined}>
      {name}{t && <span className={cn('tabular', !on && 'text-bone-400')}>{t}</span>}
    </button>
  )
}

import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { format, formatDistanceToNow, isToday, isYesterday } from 'date-fns'
import { useStore, other } from '@/store/useStore'
import { ACTIVITY_KANJI, IMG, NOTICE_KANJI, USERS_META } from '@/lib/constants'
import { gsap, useGSAP, reducedMotion, ScrollTrigger, onArrival } from '@/lib/gsap'
import { cn } from '@/lib/utils'
import type { Activity as Act, UserId } from '@/types'
import { PageHero } from '@/components/kit/PageHero'
import { Avatar, EmptyState, refreshScroll } from '@/components/kit'

type Who = 'all' | 'me' | 'partner' | 'shared'
type Kind = 'all' | 'task' | 'project' | 'goal' | 'focus' | 'event' | 'achievement'
const KINDS: { v: Kind; label: string }[] = [
  { v: 'all', label: 'Everything' }, { v: 'task', label: 'Tasks' }, { v: 'project', label: 'Projects' }, { v: 'goal', label: 'Goals' },
  { v: 'focus', label: 'Focus' }, { v: 'event', label: 'Events' }, { v: 'achievement', label: 'Achievements' },
]
const kindOf = (a: Act): Kind => (a.type === 'milestone.done' ? 'project' : (a.type.split('.')[0] as Kind))
const dayTitle = (d: Date) => (isToday(d) ? 'Today' : isYesterday(d) ? 'Yesterday' : format(d, 'EEEE'))
const PAGE = 40

function Pills<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { v: T; label: string }[]; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(o => (
        <button key={o.v} role="tab" aria-selected={value === o.v} onClick={() => onChange(o.v)}
          className={cn('rounded-full border px-4 py-2 text-base font-semibold transition-all duration-300', value === o.v ? 'border-transparent bg-bone-50 text-ink-950' : 'border-white/10 text-bone-300 hover:border-white/25 hover:text-bone-50')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Two hands, one journal: Banis writes on the left page, Hex on the right, shared entries sit on the spine. */
function Journal() {
  const me = useStore(s => s.currentUser) ?? 'banis'
  const partner = other(me)
  const users = useStore(s => s.users)
  const activity = useStore(s => s.activity)
  const nav = useNavigate()
  const [who, setWho] = useState<Who>('all')
  const [kind, setKind] = useState<Kind>('all')
  const [limit, setLimit] = useState(PAGE)
  const ref = useRef<HTMLDivElement>(null)

  const list = useMemo(() => activity
    .filter(a => who === 'all' || (who === 'me' && a.user === me) || (who === 'partner' && a.user === partner) || (who === 'shared' && a.scope === 'shared'))
    .filter(a => kind === 'all' || kindOf(a) === kind)
    .sort((a, b) => b.at.localeCompare(a.at)), [activity, who, kind, me, partner])
  const shown = list.slice(0, limit)
  const days = useMemo(() => {
    const m = new Map<string, Act[]>()
    shown.forEach(a => { const k = a.at.slice(0, 10); m.set(k, [...(m.get(k) ?? []), a]) })
    return [...m.entries()]
  }, [shown])

  useGSAP(() => {
    if (reducedMotion()) return
    const spine = ref.current!.querySelector('.jr-spine')
    if (spine) gsap.fromTo(spine, { scaleY: 0 }, { scaleY: 1, ease: 'none', transformOrigin: '50% 0%', scrollTrigger: { trigger: ref.current, start: 'top 70%', end: 'bottom 70%', scrub: 0.6 } })
    ref.current!.querySelectorAll('.jr-entry, .jr-day').forEach(el => { if (onArrival(el)) el.classList.add('jr-seen') })
    ScrollTrigger.batch(ref.current!.querySelectorAll('.jr-entry:not(.jr-seen)'), {
      start: 'top 92%', once: true,
      onEnter: els => {
        els.forEach(el => el.classList.add('jr-seen'))
        gsap.fromTo(els, { opacity: 0, x: (_: number, el: Element) => (el.getAttribute('data-side') === 'left' ? -50 : el.getAttribute('data-side') === 'right' ? 50 : 0), y: (_: number, el: Element) => (el.getAttribute('data-side') === 'center' ? 30 : 0) },
          { opacity: 1, x: 0, y: 0, duration: 0.9, stagger: 0.07, ease: 'ink' })
        els.forEach(el => {
          const line = el.querySelector('.jr-text')
          if (line) gsap.fromTo(line, { clipPath: 'inset(-20% 100% -20% 0)' }, { clipPath: 'inset(-20% 0% -20% 0)', duration: 1, ease: 'power1.inOut', delay: 0.2 })
        })
      },
    })
    ref.current!.querySelectorAll('.jr-day:not(.jr-seen)').forEach(el => {
      el.classList.add('jr-seen')
      gsap.from(el.querySelector('.jr-num'), { scale: 2.4, opacity: 0, filter: 'blur(10px)', duration: 1, ease: 'ink', scrollTrigger: { trigger: el, start: 'top 88%', once: true } })
    })
    refreshScroll()
  }, { scope: ref, dependencies: [who, kind, limit], revertOnUpdate: true })

  const side = (a: Act): 'left' | 'right' | 'center' => (a.scope === 'shared' ? 'center' : a.user === 'banis' ? 'left' : 'right')

  return (
    <div ref={ref}>
      <div className="mb-10 space-y-4">
        <Pills label="Whose hand" value={who} onChange={v => { setWho(v); setLimit(PAGE) }} options={[
          { v: 'all', label: 'Both hands' }, { v: 'me', label: 'Mine' }, { v: 'partner', label: `${users[partner].name}'s` }, { v: 'shared', label: 'Shared' },
        ]} />
        <Pills label="Kind of entry" value={kind} onChange={v => { setKind(v); setLimit(PAGE) }} options={KINDS} />
      </div>

      <div className="mb-6 hidden grid-cols-2 gap-10 md:grid">
        {(['banis', 'hex'] as UserId[]).map(u => (
          <div key={u} className={cn('flex items-center gap-3', u === 'hex' && 'flex-row-reverse text-right')}>
            <Avatar id={u} size={44} ring />
            <div><p className="t-gothic text-3xl text-bone-50">{users[u].name}</p><p className="text-sm text-bone-400">{u === 'banis' ? 'Left page' : 'Right page'}</p></div>
          </div>
        ))}
      </div>

      {days.length === 0 && <EmptyState title="Blank pages" body="Nothing matches these filters yet. Write a task or change the filters." img="feather_swirl" />}

      <div className="relative">
        <span className="jr-spine pointer-events-none absolute bottom-0 left-[22px] top-0 w-[2px] md:left-1/2 md:-translate-x-1/2" style={{ background: 'linear-gradient(to bottom, var(--accent), rgba(235,228,214,0.25) 40%, transparent)' }} />
        {days.map(([key, items]) => {
          const d = new Date(key + 'T12:00:00')
          return (
            <section key={key} className="jr-day relative pb-12">
              <div className="sticky top-[calc(var(--topbar-h)+12px)] z-10 mb-6 flex md:justify-center">
                <div className="ml-0 flex items-baseline gap-3 rounded-2xl border border-white/10 bg-ink-950/85 px-4 py-2 backdrop-blur md:ml-0">
                  <span className="jr-num t-num text-4xl" style={{ color: 'var(--accent-soft)' }}>{format(d, 'd')}</span>
                  <span className="font-semibold text-bone-100">{dayTitle(d)}</span>
                  <span className="text-sm text-bone-400">{format(d, 'MMM yyyy')}</span>
                </div>
              </div>
              <ul className="space-y-4">
                {items.map(a => {
                  const s = side(a)
                  return (
                    <li key={a.id} data-side={s} className={cn('jr-entry relative pl-14 md:pl-0', s === 'left' && 'md:pr-[calc(50%+36px)]', s === 'right' && 'md:pl-[calc(50%+36px)]', s === 'center' && 'md:px-[18%] md:pt-8')}>
                      <span className={cn('t-jp absolute left-[4px] top-3 z-[1] grid h-10 w-10 place-items-center rounded-full border text-lg md:left-1/2 md:-translate-x-1/2', s === 'center' && 'md:top-0', a.scope === 'shared' ? 'border-bone-200/40 bg-ink-900 text-bone-100' : 'border-transparent bg-ink-850')}
                        style={a.scope !== 'shared' ? { color: USERS_META[a.user].soft, boxShadow: `inset 0 0 0 1.5px ${USERS_META[a.user].color}` } : undefined}>
                        {ACTIVITY_KANJI[a.type] ?? '記'}
                      </span>
                      <button onClick={() => a.ref && a.type.startsWith('task') ? nav(`?task=${a.ref}`) : a.ref && a.type.startsWith('project') ? nav(`/projects/${a.ref}`) : undefined}
                        className={cn('group block w-full rounded-2xl border p-4 text-left transition-all duration-300 hover:-translate-y-0.5', s === 'center' ? 'paper border-transparent text-ink-900 md:text-center' : 'border-white/[0.07] bg-ink-900/55 hover:border-white/20', s === 'right' && 'md:text-right')}>
                        <p className={cn('text-sm font-semibold', s === 'center' ? 'text-ink-600' : 'text-bone-400')}>
                          {users[a.user].name} · {format(new Date(a.at), 'HH:mm')}{a.scope === 'shared' && ' · together'}
                        </p>
                        <p className={cn('jr-text mt-1 text-lg font-medium leading-snug', s === 'center' ? 'text-ink-950' : 'text-bone-50')}>{a.text}</p>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>

      {list.length > limit && (
        <div className="mt-4 text-center">
          <button className="btn btn-ghost" onClick={() => setLimit(l => l + PAGE)}>Turn the page <span className="text-bone-400">({list.length - limit} more)</span></button>
        </div>
      )}
    </div>
  )
}

function NoticeList() {
  const me = useStore(s => s.currentUser) ?? 'banis'
  const all = useStore(s => s.notices)
  const read = useStore(s => s.readNotice)
  const readAll = useStore(s => s.readAll)
  const clear = useStore(s => s.clearNotices)
  const nav = useNavigate()
  const [onlyUnread, setOnlyUnread] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const notices = all.filter(n => n.to === me).sort((a, b) => b.at.localeCompare(a.at))
  const shown = onlyUnread ? notices.filter(n => !n.read) : notices
  const ref = useRef<HTMLUListElement>(null)
  useGSAP(() => {
    if (reducedMotion() || !ref.current) return
    gsap.from(ref.current.children, { y: 10, opacity: 0, duration: 0.3, stagger: 0.015, ease: 'ink' })
  }, { scope: ref, dependencies: [onlyUnread] })

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <Pills label="Notice filter" value={onlyUnread ? 'unread' : 'all'} onChange={v => setOnlyUnread(v === 'unread')} options={[{ v: 'all', label: `All (${notices.length})` }, { v: 'unread', label: `Unread (${notices.filter(n => !n.read).length})` }]} />
        <div className="flex gap-2">
          <button className="btn btn-ghost btn-sm" onClick={readAll}>Mark all read</button>
          {confirm
            ? <button className="btn btn-sm" style={{ background: 'var(--color-blood-600)', color: 'white' }} onClick={() => { clear(); setConfirm(false) }} onBlur={() => setConfirm(false)}>Clear them all?</button>
            : <button className="btn btn-ghost btn-sm" onClick={() => setConfirm(true)} disabled={!notices.length}>Clear</button>}
        </div>
      </div>
      {shown.length === 0 && <EmptyState title="Silence" body="No notices waiting. When something needs you, it will be written here." img="feathers_black" />}
      <ul ref={ref} className="grid gap-3 md:grid-cols-2" style={{ perspective: 900 }}>
        {shown.map(n => (
          <li key={n.id}>
            <button onClick={() => { read(n.id); if (n.link) nav(n.link) }} className={cn('group flex w-full items-start gap-4 rounded-2xl border p-4 text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-white/20', n.read ? 'border-white/[0.06] bg-ink-900/40' : 'border-[color:var(--accent)]/35 bg-ink-900/80')}>
              <span className={cn('t-jp grid h-12 w-12 shrink-0 place-items-center rounded-xl text-2xl transition-transform duration-500 group-hover:rotate-[-8deg]', n.type === 'overdue' ? 'bg-blood-900/60 text-blood-300' : 'bg-white/[0.05]')} style={n.type !== 'overdue' ? { color: 'var(--accent-soft)' } : undefined}>{NOTICE_KANJI[n.type] ?? '記'}</span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2"><span className="font-bold text-bone-50">{n.title}</span>{!n.read && <span className="h-2.5 w-2.5 rounded-full" style={{ background: 'var(--accent)' }} aria-label="Unread" />}</span>
                <span className="mt-0.5 block text-base text-bone-300">{n.body}</span>
                <span className="mt-1 block text-sm text-bone-500">{formatDistanceToNow(new Date(n.at), { addSuffix: true })}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function Activity() {
  const [tab, setTab] = useState<'journal' | 'notices'>('journal')
  const me = useStore(s => s.currentUser) ?? 'banis'
  const unread = useStore(s => s.notices.filter(n => n.to === me && !n.read).length)
  return (
    <div className="pb-24">
      <PageHero variant="center" title="Activity" kanji="跡" note="Every stroke leaves a trace." img={IMG.journal} imgClass="grade-warm">
        <div role="tablist" aria-label="Activity sections" className="inline-flex rounded-full border border-white/10 bg-ink-900/70 p-1 backdrop-blur">
          {([['journal', 'Shared journal'], ['notices', `Notices${unread ? ` (${unread})` : ''}`]] as const).map(([v, l]) => (
            <button key={v} role="tab" aria-selected={tab === v} onClick={() => { setTab(v); refreshScroll() }}
              className={cn('rounded-full px-5 py-2.5 text-base font-semibold transition-colors duration-300', tab === v ? 'bg-[color:var(--accent)] text-white' : 'text-bone-300 hover:text-bone-50')}>{l}</button>
          ))}
        </div>
      </PageHero>
      <div className="mx-auto max-w-[1200px] px-5 md:px-10">
        {tab === 'journal' ? <Journal /> : <NoticeList />}
      </div>
    </div>
  )
}

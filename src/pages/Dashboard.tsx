import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { addDays, eachDayOfInterval, endOfMonth, endOfWeek, format, formatDistanceToNow, isSameDay, isSameMonth, isToday, startOfDay, startOfMonth, startOfWeek, subDays } from 'date-fns'
import { ArrowRight, ArrowDown, Crosshair, Users } from 'lucide-react'
import { useStore, other } from '@/store/useStore'
import { useUI } from '@/store/useUI'
import { gsap, useGSAP, SplitText, reducedMotion } from '@/lib/gsap'
import { ACHIEVEMENTS, IMG, USERS_META } from '@/lib/constants'
import { mine, isOverdue, isDueToday, greeting, byPriority, byDue, dueLabel } from '@/lib/tasks'
import { cn } from '@/lib/utils'
import type { UserId } from '@/types'
import { Avatar, EmptyState, Handwritten, InkProgress, PrioritySeal, Reveal, SectionTitle } from '@/components/kit'
import { TaskRow, useOpenTask } from '@/components/tasks/TaskBits'
import { Feathers } from '@/components/fx/Feathers'
import ScrollVelocity from '@/components/bits/ScrollVelocity'
import ScrollReveal from '@/components/bits/ScrollReveal'
import CountUp from '@/components/bits/CountUp'
import SpotlightCard from '@/components/bits/SpotlightCard'

const DAY_KANJI = ['日', '月', '火', '水', '木', '金', '土']

function heroImage(h: number) {
  if (h >= 5 && h < 12) return IMG.cologne
  if (h >= 12 && h < 18) return IMG.library_ladder
  if (h >= 18 && h < 21) return IMG.tokyo_neon_red
  return IMG.tokyo_rain_lamp
}

function Clock() {
  const [now, setNow] = useState(new Date())
  useEffect(() => { const i = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(i) }, [])
  return (
    <div className="flex items-baseline gap-1 t-serif text-bone-50 tabular" aria-label={`Time ${format(now, 'HH:mm')}`}>
      <span className="text-6xl font-medium md:text-7xl">{format(now, 'HH')}</span>
      <span className="animate-[flicker_2s_infinite_steps(1)] text-5xl text-[color:var(--accent)] md:text-6xl">:</span>
      <span className="text-6xl font-medium md:text-7xl">{format(now, 'mm')}</span>
      <span className="ml-2 text-3xl text-bone-400">{format(now, 'ss')}</span>
    </div>
  )
}

function QuickLine() {
  const addTask = useStore(s => s.addTask)
  const me = useStore(s => s.currentUser)!
  const toast = useUI(s => s.toast)
  const [v, setV] = useState('')
  const [shared, setShared] = useState(false)
  const [bad, setBad] = useState(false)
  return (
    <form
      onSubmit={e => {
        e.preventDefault()
        if (!v.trim()) { setBad(true); return }
        const t = addTask({ title: v.trim(), scope: shared ? 'shared' : 'personal', assignees: shared ? [me, other(me)] : [me], dueDate: new Date(new Date().setHours(20, 0, 0, 0)).toISOString() })
        toast({ kind: 'success', title: 'Written for today', body: t.title })
        setV('')
      }}
      className="group relative flex items-center gap-3 border-b-2 border-bone-100/25 pb-2 transition-colors focus-within:border-[color:var(--accent)]"
    >
      <span className="t-jp text-2xl text-[color:var(--accent-soft)]">記</span>
      <input value={v} onChange={e => { setV(e.target.value); setBad(false) }} aria-invalid={bad} aria-label="Quick task for today"
        placeholder="Today's task" className={cn('t-hand w-full bg-transparent text-[30px] text-bone-50 outline-none placeholder:text-bone-400/80 md:text-[34px]', bad && 'animate-[ink-shake_0.45s]')} />
      <button type="button" onClick={() => setShared(s => !s)} aria-pressed={shared} className={cn('chip shrink-0 transition-all', shared && 'border-bone-200/40 text-bone-50')} style={shared ? { background: 'linear-gradient(90deg, rgba(212,22,44,0.25), rgba(196,154,76,0.25))' } : undefined}>
        <Users size={15} />{shared ? 'Shared' : 'Just me'}
      </button>
    </form>
  )
}

function Hero() {
  const me = useStore(s => s.currentUser)!
  const user = useStore(s => s.users[me])
  const tasks = useStore(s => s.tasks)
  const ref = useRef<HTMLElement>(null)
  const now = new Date()
  const my = mine(tasks, me)
  const dueToday = my.filter(t => t.status !== 'done' && isDueToday(t)).length
  const overdue = my.filter(isOverdue).length
  const sealedToday = my.filter(t => t.completedAt && isToday(new Date(t.completedAt))).length
  const night = now.getHours() >= 21 || now.getHours() < 5

  useGSAP(() => {
    if (reducedMotion()) return
    const q = gsap.utils.selector(ref)
    const split = new SplitText(q('.hero-name'), { type: 'chars' })
    const tl = gsap.timeline({ delay: 0.45 })
    tl.from(q('.hero-img'), { scale: 1.3, filter: 'blur(16px)', duration: 2.2, ease: 'ink' })
      .from(q('.hero-date'), { y: 20, opacity: 0, duration: 0.8 }, 0.3)
      .from(q('.hero-greet'), { yPercent: 100, opacity: 0, duration: 0.9 }, 0.4)
      .from(split.chars, { yPercent: 120, rotate: 12, opacity: 0, stagger: 0.05, duration: 1.1, ease: 'ink' }, 0.5)
      .from(q('.hero-side > *'), { y: 30, opacity: 0, stagger: 0.1, duration: 0.9 }, 0.9)
      .from(q('.hero-cue'), { opacity: 0, duration: 1 }, 1.6)
    // scroll: the page tears away, letters drift apart
    gsap.to(q('.hero-img'), { scale: 1.15, yPercent: 12, filter: 'blur(6px) brightness(0.6)', ease: 'none', scrollTrigger: { trigger: ref.current, start: 'top top', end: 'bottom top', scrub: true } })
    gsap.to(split.chars, { yPercent: i => -40 - (i % 3) * 30, xPercent: i => (i - split.chars.length / 2) * 14, opacity: 0, rotate: i => (i % 2 ? 1 : -1) * 18, ease: 'none', scrollTrigger: { trigger: ref.current, start: 'top top', end: 'bottom 20%', scrub: 0.6 } })
    gsap.to(q('.hero-side'), { y: -80, opacity: 0, ease: 'none', scrollTrigger: { trigger: ref.current, start: '30% top', end: 'bottom top', scrub: true } })
    return () => split.revert()
  }, { scope: ref })

  return (
    <section ref={ref} className="relative -mt-[var(--topbar-h)] flex min-h-[94dvh] items-end overflow-hidden pt-[var(--topbar-h)]">
      <div className="hero-img absolute inset-0">
        <img src={heroImage(now.getHours())} alt="" className="h-full w-full object-cover grade" />
      </div>
      {night && <div className="pointer-events-none absolute inset-0 opacity-30" style={{ backgroundImage: 'linear-gradient(transparent 0 92%, rgba(235,228,214,0.35) 92% 100%), linear-gradient(transparent 0 95%, rgba(235,228,214,0.25) 95% 100%)', backgroundSize: '2px 90px, 3px 130px', backgroundPosition: '0 0, 37px 0', animation: 'rain 0.9s linear infinite', transform: 'rotate(8deg) scale(1.3)' }} />}
      <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/55 to-ink-950/30" />
      <div className="absolute inset-0 bg-gradient-to-r from-ink-950/80 via-transparent to-transparent" />
      <Feathers density={0.35} mix={0.2} />

      <div className="relative z-10 mx-auto grid w-full max-w-[1400px] gap-10 px-5 pb-16 md:px-10 lg:grid-cols-[1.35fr_1fr] lg:items-end lg:pb-20">
        <div>
          <p className="hero-date t-serif text-2xl italic text-bone-200 md:text-3xl">{format(now, 'EEEE, d MMMM yyyy')}</p>
          <div className="overflow-hidden"><p className="hero-greet mt-4 text-2xl font-semibold text-bone-100 md:text-3xl">{greeting(now)},</p></div>
          <h1 className="hero-name t-gothic mt-1 text-[clamp(84px,15vw,210px)] leading-[0.85]" style={{ color: 'var(--color-bone-50)', textShadow: '0 20px 60px rgba(0,0,0,0.6)' }}>{user.name}</h1>
          <div className="mt-5 max-w-xl"><Handwritten text={user.motto || 'Write your fate.'} className="text-3xl md:text-4xl" color="var(--accent-soft)" delay={1.4} onView={false} /></div>
        </div>
        <div className="hero-side space-y-7">
          <Clock />
          <p className="t-serif text-2xl leading-snug text-bone-100 md:text-[28px] pretty">
            Today the notebook holds <b className="t-gothic text-4xl text-[color:var(--accent-soft)]">{dueToday}</b> {dueToday === 1 ? 'task' : 'tasks'} for you
            {overdue > 0 ? <>, <b className="t-gothic text-4xl text-blood-400">{overdue}</b> already late</> : ''}
            , and <b className="t-gothic text-4xl text-bone-50">{sealedToday}</b> sealed so far.
          </p>
          <QuickLine />
        </div>
      </div>
      <div className="hero-cue absolute bottom-5 left-1/2 z-10 hidden -translate-x-1/2 flex-col items-center gap-1 text-bone-300 md:flex">
        <span className="t-hand text-2xl">turn the page</span>
        <ArrowDown size={20} className="animate-bounce" />
      </div>
    </section>
  )
}

function Today() {
  const me = useStore(s => s.currentUser)!
  const tasks = useStore(s => s.tasks)
  const openQuickAdd = useUI(s => s.openQuickAdd)
  const open = useOpenTask()
  const my = mine(tasks, me)
  const today = my.filter(t => isDueToday(t)).sort((a, b) => (a.status === 'done' ? 1 : 0) - (b.status === 'done' ? 1 : 0) || byPriority(a, b))
  const overdue = my.filter(isOverdue).sort(byDue)
  const upcoming = my.filter(t => t.status !== 'done' && t.dueDate && new Date(t.dueDate) > addDays(startOfDay(new Date()), 1) && new Date(t.dueDate) < addDays(new Date(), 14)).sort(byDue).slice(0, 6)
  const doneCount = today.filter(t => t.status === 'done').length

  return (
    <section className="mx-auto max-w-[1400px] px-5 py-20 md:px-10">
      <div className="grid gap-10 xl:grid-cols-[1.4fr_1fr]">
        <div>
          <SectionTitle title="Today's page" kanji="今" note={`${doneCount} of ${today.length} sealed`} />
          <Reveal kind="clip" className="ruled mt-8 rounded-[28px] border border-white/[0.07] bg-ink-900/60 p-3 md:p-5">
            {today.length === 0 ? (
              <EmptyState className="border-0" title="A blank page" body="Nothing is due today. Write something worth doing, or enjoy the quiet." action={<button className="btn btn-primary" onClick={() => openQuickAdd({ dueDate: new Date().toISOString() })}>Write for today</button>} />
            ) : (
              <Reveal kind="stagger" className="divide-y divide-white/[0.05]">
                {today.map(t => <TaskRow key={t.id} task={t} showScope />)}
              </Reveal>
            )}
          </Reveal>
        </div>
        <div className="space-y-10">
          <div>
            <SectionTitle title="Overdue" kanji="遅" note={overdue.length ? 'The ink is drying on these' : 'Nothing late. Clean hands.'} />
            <Reveal kind="blur" className="relative mt-8 overflow-hidden rounded-[28px] border border-blood-800/50">
              <img src={IMG.hand_apple} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30 grade" />
              <div className="absolute inset-0 bg-gradient-to-br from-blood-900/90 via-ink-950/85 to-ink-950" />
              <div className="relative p-3 md:p-4">
                {overdue.length === 0 ? <p className="t-hand p-6 text-3xl text-bone-200">Every promise kept on time.</p> : overdue.slice(0, 5).map(t => <TaskRow key={t.id} task={t} />)}
              </div>
            </Reveal>
          </div>
          <div>
            <SectionTitle title="Coming deadlines" kanji="刻" />
            <Reveal kind="stagger" className="relative mt-8 space-y-1 pl-6 before:absolute before:bottom-3 before:left-[7px] before:top-3 before:w-px before:bg-gradient-to-b before:from-[color:var(--accent)] before:to-transparent">
              {upcoming.length === 0 && <p className="text-bone-400">No deadlines in the next two weeks.</p>}
              {upcoming.map(t => (
                <button key={t.id} onClick={() => open(t.id)} className="group relative flex w-full items-center gap-4 rounded-xl py-2.5 pl-3 pr-2 text-left transition-colors hover:bg-white/[0.03]">
                  <span className="absolute -left-[22px] h-3 w-3 rounded-full border-2 border-ink-950 transition-transform duration-500 group-hover:scale-150" style={{ background: 'var(--accent)' }} />
                  <span className="w-24 shrink-0 text-sm font-bold text-bone-300">{dueLabel(t.dueDate)}</span>
                  <span className="min-w-0 flex-1 truncate text-base font-semibold text-bone-100 transition-transform duration-500 group-hover:translate-x-1">{t.title}</span>
                  <PrioritySeal p={t.priority} size={26} />
                </button>
              ))}
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  )
}

function WeekStrip() {
  const me = useStore(s => s.currentUser)!
  const tasks = useStore(s => s.tasks)
  const events = useStore(s => s.events)
  const open = useOpenTask()
  const ref = useRef<HTMLElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const days = eachDayOfInterval({ start: startOfDay(new Date()), end: addDays(startOfDay(new Date()), 6) })
  const my = mine(tasks, me)
  const art = [IMG.tokyo_bw, IMG.manga_cathedral, IMG.rose_light, IMG.tokyo_alley, IMG.manga_angel, IMG.gothic_interior, IMG.tokyo_fog]

  useGSAP(() => {
    if (reducedMotion()) return
    const mm = gsap.matchMedia()
    mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
      const t = track.current!
      const dist = () => t.scrollWidth - (ref.current!.querySelector('.ws-view') as HTMLElement).clientWidth
      const tween = gsap.to(t, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: ref.current, start: 'top top', end: () => `+=${dist()}`, pin: true, scrub: 0.8, invalidateOnRefresh: true, anticipatePin: 1 } })
      gsap.utils.toArray<HTMLElement>('.ws-art', ref.current).forEach(img => {
        gsap.fromTo(img, { xPercent: -12 }, { xPercent: 12, ease: 'none', scrollTrigger: { trigger: img.parentElement, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } })
      })
      gsap.utils.toArray<HTMLElement>('.ws-panel', ref.current).forEach(p => {
        gsap.from(p, { rotate: 3, y: 60, opacity: 0.2, ease: 'none', scrollTrigger: { trigger: p, containerAnimation: tween, start: 'left 95%', end: 'left 55%', scrub: true } })
      })
    })
    return () => mm.revert()
  }, { scope: ref })

  return (
    <section ref={ref} className="relative overflow-hidden bg-ink-900/40 py-16 lg:flex lg:h-[100dvh] lg:flex-col lg:justify-center lg:py-0">
      <div className="mx-auto w-full max-w-[1400px] px-5 md:px-10">
        <SectionTitle title="The next seven days" kanji="週" note="read it like a manga, panel by panel" />
      </div>
      <div className="ws-view mt-10 overflow-x-auto px-5 md:px-10 lg:overflow-visible" data-lenis-prevent-touch>
        <div ref={track} className="flex w-max gap-5 pb-4 lg:gap-7">
          {days.map((d, i) => {
            const dayTasks = my.filter(t => t.dueDate && isSameDay(new Date(t.dueDate), d))
            const dayEvents = events.filter(e => (e.owner === me || e.scope === 'shared') && isSameDay(new Date(e.start), d))
            const today = i === 0
            return (
              <article key={i} className={cn('ws-panel group relative flex h-[min(64vh,560px)] w-[78vw] shrink-0 flex-col overflow-hidden border bg-ink-900 sm:w-[360px] lg:w-[400px]', today ? 'border-[color:var(--accent)]' : 'border-white/10')}
                style={{ clipPath: i % 2 ? 'polygon(0 3%, 100% 0, 100% 100%, 0 97%)' : 'polygon(0 0, 100% 4%, 100% 96%, 0 100%)', borderRadius: 6 }}>
                <div className="relative h-[42%] overflow-hidden">
                  <img src={art[i % art.length]} alt="" className="ws-art absolute inset-0 h-full w-[124%] max-w-none object-cover grade-mono transition-transform duration-1000 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink-900 to-transparent" />
                  <span className="t-jp absolute right-4 top-2 text-[92px] leading-none" style={{ color: today ? 'var(--accent)' : 'rgba(235,228,214,0.85)', textShadow: '0 4px 30px rgba(0,0,0,0.8)' }}>{DAY_KANJI[d.getDay()]}</span>
                  <div className="absolute bottom-3 left-5">
                    <p className="t-gothic text-5xl text-bone-50">{format(d, 'EEEE')}</p>
                    <p className="text-base font-semibold text-bone-300">{today ? 'Today · ' : ''}{format(d, 'd MMMM')}</p>
                  </div>
                </div>
                <div className="flex-1 space-y-2 overflow-hidden p-4">
                  {dayEvents.slice(0, 5).map(e => (
                    <div key={e.id} className="flex items-center gap-3 rounded-xl bg-white/[0.04] px-3 py-2.5">
                      <span className="w-14 shrink-0 font-mono text-sm text-bone-300">{e.allDay ? 'All day' : format(new Date(e.start), 'HH:mm')}</span>
                      <span className="truncate font-semibold text-bone-100">{e.title}</span>
                      {e.scope === 'shared' && <span className="t-jp ml-auto text-base text-gold-400">契</span>}
                    </div>
                  ))}
                  {dayTasks.slice(0, Math.max(0, 5 - dayEvents.length)).map(t => (
                    <button key={t.id} onClick={() => open(t.id)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/[0.05]">
                      <PrioritySeal p={t.priority} size={24} />
                      <span className={cn('truncate font-semibold', t.status === 'done' ? 'text-bone-500 line-through' : 'text-bone-100')}>{t.title}</span>
                    </button>
                  ))}
                  {dayEvents.length + dayTasks.length > 5 && <Link to="/calendar" className="ink-link block px-3 pt-1 text-base font-semibold text-bone-300 hover:text-bone-50">{dayEvents.length + dayTasks.length - 5} more in the calendar</Link>}
                  {dayEvents.length + dayTasks.length === 0 && <p className="t-hand pt-6 text-center text-3xl text-bone-500">an empty panel</p>}
                </div>
              </article>
            )
          })}
          <div className="grid w-[60vw] shrink-0 place-items-center sm:w-[320px]">
            <Link to="/calendar" className="group flex flex-col items-center gap-3 text-center">
              <span className="t-gothic text-5xl text-bone-50 transition-colors group-hover:text-[color:var(--accent-soft)]">Open the calendar</span>
              <span className="grid h-14 w-14 place-items-center rounded-full border border-white/20 transition-transform duration-500 group-hover:translate-x-2"><ArrowRight /></span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}

function Ledger() {
  const me = useStore(s => s.currentUser)!
  const tasks = useStore(s => s.tasks)
  const focus = useStore(s => s.focus)
  const ref = useRef<HTMLDivElement>(null)
  const my = mine(tasks, me)
  const days = Array.from({ length: 7 }, (_, i) => subDays(startOfDay(new Date()), 6 - i))
  const counts = days.map(d => my.filter(t => t.completedAt && t.completedBy === me && isSameDay(new Date(t.completedAt), d)).length)
  const max = Math.max(4, ...counts)
  const weekDone = counts.reduce((a, b) => a + b, 0)
  const lastWeek = my.filter(t => t.completedAt && t.completedBy === me && new Date(t.completedAt) >= subDays(days[0], 7) && new Date(t.completedAt) < days[0]).length
  const pending = my.filter(t => t.status !== 'done').length
  const over = my.filter(isOverdue).length
  const focusMins = focus.filter(f => f.user === me && f.kind === 'focus' && new Date(f.startedAt) >= days[0]).reduce((a, f) => a + f.minutes, 0)
  const delta = weekDone - lastWeek

  useGSAP(() => {
    if (reducedMotion()) return
    gsap.from(ref.current!.querySelectorAll('.bar'), { drawSVG: '0%', duration: 1.4, stagger: 0.08, ease: 'ink', scrollTrigger: { trigger: ref.current, start: 'top 75%', once: true } })
    gsap.from(ref.current!.querySelectorAll('.bar-n'), { opacity: 0, y: 10, stagger: 0.08, delay: 0.6, scrollTrigger: { trigger: ref.current, start: 'top 75%', once: true } })
  }, { scope: ref })

  const rows: [string, number, string, string?][] = [
    ['Sealed this week', weekDone, delta === 0 ? (weekDone ? 'same as last week' : 'the first seal is waiting') : delta > 0 ? `${delta} more than last week` : `${Math.abs(delta)} fewer than last week`],
    ['Still unwritten', pending, 'open tasks across your lists'],
    ['Overdue', over, over ? 'worth a look today' : 'none, well kept', over ? 'text-blood-400' : undefined],
    ['Hours of focus', Math.round(focusMins / 6) / 10, 'in the last seven days'],
  ]

  return (
    <section className="mx-auto max-w-[1400px] px-5 py-24 md:px-10">
      <SectionTitle title="The ledger" kanji="帳" note="how the week has gone" />
      <div ref={ref} className="mt-12 grid gap-12 lg:grid-cols-[1fr_1.1fr]">
        <div className="divide-y divide-white/[0.07] border-y border-white/[0.07]">
          {rows.map(([label, n, note, tone]) => (
            <div key={label} className="group flex items-baseline justify-between gap-6 py-6 transition-colors hover:bg-white/[0.015]">
              <div>
                <p className="text-lg font-semibold text-bone-100">{label}</p>
                <p className="t-hand text-2xl text-bone-400">{note}</p>
              </div>
              <span className={cn('t-serif text-6xl font-medium tabular transition-transform duration-500 group-hover:-translate-x-2 md:text-7xl', tone ?? 'text-bone-50')}>
                <CountUp to={n} duration={1.6} decimals={n % 1 ? 1 : 0} />
              </span>
            </div>
          ))}
        </div>
        <div className="relative rounded-[28px] border border-white/[0.07] bg-ink-900/60 p-6 md:p-8">
          <p className="text-lg font-semibold text-bone-100">Tasks sealed per day</p>
          <svg viewBox="0 0 700 276" className="mt-10 w-full overflow-visible" role="img" aria-label={`Tasks completed in the last seven days: ${counts.join(', ')}`}>
            {[0.25, 0.5, 0.75, 1].map(g => <line key={g} x1="0" x2="700" y1={260 - g * 220} y2={260 - g * 220} stroke="rgba(235,228,214,0.06)" strokeDasharray="4 8" />)}
            {counts.map((c, i) => {
              const x = 50 + i * 100
              const h = Math.max(6, (c / max) * 220)
              const today = i === 6
              return (
                <g key={i}>
                  <line className="bar" x1={x} x2={x} y1={260} y2={260 - h} stroke={today ? 'var(--accent)' : 'rgba(235,228,214,0.75)'} strokeWidth="34" strokeLinecap="round" />
                  <text className="bar-n" x={x} y={260 - h - 26} textAnchor="middle" fill={today ? 'var(--accent-soft)' : '#ebe4d6'} style={{ font: '600 36px var(--font-serif)' }}>{c}</text>
                </g>
              )
            })}
          </svg>
          <div className="mt-3 grid grid-cols-7 text-center" aria-hidden>
            {days.map((d, i) => (
              <div key={i} className={i === 6 ? 'text-[color:var(--accent-soft)]' : 'text-bone-400'}>
                <p className="t-jp text-xl leading-tight">{DAY_KANJI[d.getDay()]}</p>
                <p className="text-sm font-semibold">{format(d, 'EEE')}</p>
              </div>
            ))}
          </div>
          <Link to="/analytics" className="ink-link mt-6 inline-flex items-center gap-2 font-semibold text-bone-200 hover:text-bone-50">See the full analysis <ArrowRight size={18} /></Link>
        </div>
      </div>
    </section>
  )
}

function GoalsAndCalendar() {
  const me = useStore(s => s.currentUser)!
  const goals = useStore(s => s.goals).filter(g => (g.owner === me || g.scope === 'shared') && !g.completedAt).slice(0, 4)
  const tasks = useStore(s => s.tasks)
  const events = useStore(s => s.events)
  const ref = useRef<HTMLDivElement>(null)
  const nav = useNavigate()
  const now = new Date()
  const grid = eachDayOfInterval({ start: startOfWeek(startOfMonth(now), { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(now), { weekStartsOn: 1 }) })
  const my = mine(tasks, me)

  useGSAP(() => {
    if (reducedMotion()) return
    gsap.from(ref.current!.querySelector('.today-ring'), { drawSVG: '0%', duration: 1.2, ease: 'quill', scrollTrigger: { trigger: ref.current, start: 'top 70%', once: true } })
    gsap.from(ref.current!.querySelectorAll('.cal-cell'), { opacity: 0, scale: 0.6, stagger: { each: 0.012, from: 'start', grid: 'auto' }, duration: 0.5, scrollTrigger: { trigger: ref.current, start: 'top 75%', once: true } })
  }, { scope: ref })

  return (
    <section className="mx-auto max-w-[1400px] px-5 py-20 md:px-10">
      <div ref={ref} className="grid gap-12 lg:grid-cols-2">
        <div>
          <SectionTitle title="Promises in progress" kanji="誓" />
          <div className="mt-8 space-y-4">
            {goals.length === 0 && (
              <EmptyState title="No promises yet" body="A goal is a promise to yourself, or to each other. Write the first one." img="feather_swirl"
                action={<button className="btn btn-primary" onClick={() => nav('/goals')}>Make a promise</button>} />
            )}
            {goals.map((g, i) => (
              <Reveal key={g.id} kind={i % 2 ? 'skew' : 'rise'} delay={i * 0.05}>
                <button onClick={() => nav('/goals')} className="group w-full rounded-2xl border border-white/[0.07] bg-ink-900/50 p-5 text-left transition-all duration-500 hover:-translate-y-1 hover:border-white/20">
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-lg font-semibold text-bone-50">{g.title}</p>
                    <span className="t-serif text-3xl tabular text-bone-100">{Math.round((g.progress / g.target) * 100)}%</span>
                  </div>
                  <p className="mb-3 text-sm text-bone-400">{g.progress} of {g.target} {g.unit} · {g.horizon === 'long' ? 'long term' : g.horizon}{g.scope === 'shared' ? ' · shared' : ''}</p>
                  <InkProgress value={g.progress / g.target} color={g.scope === 'shared' ? '#ebe4d6' : 'var(--accent)'} />
                </button>
              </Reveal>
            ))}
          </div>
        </div>
        <div>
          <SectionTitle title={format(now, 'MMMM')} kanji="暦" note="circled in red: today" />
          <div className="mt-8 rounded-[28px] border border-white/[0.07] bg-ink-900/50 p-5 md:p-7">
            <div className="grid grid-cols-7 gap-1 text-center">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <span key={d} className="pb-2 text-sm font-bold text-bone-500">{d}</span>)}
              {grid.map(d => {
                const dl = my.filter(t => t.dueDate && t.status !== 'done' && isSameDay(new Date(t.dueDate), d)).length
                const ev = events.filter(e => (e.owner === me || e.scope === 'shared') && isSameDay(new Date(e.start), d)).length
                const today = isToday(d)
                return (
                  <button key={d.toISOString()} onClick={() => nav('/calendar')} className={cn('cal-cell relative grid aspect-square place-items-center rounded-xl text-lg font-semibold transition-colors hover:bg-white/[0.06]', !isSameMonth(d, now) && 'text-bone-500/50', today && 'text-bone-50')}>
                    {today && (
                      <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 50 50" aria-hidden>
                        <path className="today-ring" d="M25 4c12 0 21 8 21 20s-9 22-22 22S3 37 4 24 14 3 27 5" fill="none" stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" />
                      </svg>
                    )}
                    <span className="tabular">{format(d, 'd')}</span>
                    {(dl > 0 || ev > 0) && (
                      <span className="absolute bottom-1.5 flex gap-1">
                        {dl > 0 && <span className="h-1.5 w-1.5 rounded-full" style={{ background: 'var(--accent)' }} />}
                        {ev > 0 && <span className="h-1.5 w-1.5 rounded-full bg-bone-200" />}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
            <div className="mt-5 flex gap-5 text-sm text-bone-400">
              <span className="inline-flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: 'var(--accent)' }} />Deadlines</span>
              <span className="inline-flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-bone-200" />Events</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function Journal() {
  const me = useStore(s => s.currentUser)!
  const users = useStore(s => s.users)
  const activity = useStore(s => s.activity)
  const ref = useRef<HTMLDivElement>(null)
  const mineA = activity.filter(a => a.user === me).slice(0, 6)
  const shared = activity.filter(a => a.scope === 'shared').slice(0, 6)

  useGSAP(() => {
    if (reducedMotion()) return
    gsap.utils.toArray<HTMLElement>('.jr-line', ref.current).forEach((el, i) => {
      gsap.fromTo(el, { clipPath: 'inset(-20% 100% -20% 0)' }, { clipPath: 'inset(-20% 0% -20% 0)', duration: 0.9, ease: 'power1.inOut', delay: (i % 6) * 0.12, scrollTrigger: { trigger: el, start: 'top 92%', once: true } })
    })
  }, { scope: ref })

  const col = (title: string, list: typeof activity, kanji: string) => (
    <div>
      <SectionTitle title={title} kanji={kanji} />
      <ul className="ruled mt-8 rounded-[28px] border border-white/[0.07] bg-ink-900/40 px-5 py-3">
        {list.length === 0 && <li className="t-hand py-6 text-3xl text-bone-500">Nothing written yet.</li>}
        {list.map(a => (
          <li key={a.id} className="flex min-h-[48px] items-center gap-3 py-1.5">
            <Avatar id={a.user} size={30} />
            <p className="jr-line t-hand min-w-0 flex-1 truncate text-[26px] leading-tight text-bone-100">
              <span style={{ color: USERS_META[a.user].soft }}>{users[a.user].name}</span> {a.text}
            </p>
            <span className="shrink-0 text-sm text-bone-500">{formatDistanceToNow(new Date(a.at))}</span>
          </li>
        ))}
      </ul>
    </div>
  )

  return (
    <section ref={ref} className="mx-auto max-w-[1400px] px-5 py-20 md:px-10">
      <div className="grid gap-12 lg:grid-cols-2">
        {col('Your recent hand', mineA, '筆')}
        {col('Written together', shared, '契')}
      </div>
      <div className="mt-8 text-right"><Link to="/activity" className="ink-link inline-flex items-center gap-2 font-semibold text-bone-200 hover:text-bone-50">The whole history <ArrowRight size={18} /></Link></div>
    </section>
  )
}

function Achievements() {
  const me = useStore(s => s.currentUser)!
  const earned = useStore(s => s.achievements).filter(a => a.user === me)
  const ref = useRef<HTMLDivElement>(null)
  useGSAP(() => {
    if (reducedMotion()) return
    gsap.from(ref.current!.querySelectorAll('.coin'), { rotateY: 180, opacity: 0, y: 40, stagger: 0.08, duration: 1.1, ease: 'back.out(1.6)', transformPerspective: 800, scrollTrigger: { trigger: ref.current, start: 'top 80%', once: true } })
  }, { scope: ref })
  return (
    <section className="relative overflow-hidden py-24">
      <img src={IMG.apple_reflect} alt="" className="absolute right-[-10%] top-0 h-full w-[60%] object-cover opacity-25 grade-warm" style={{ WebkitMaskImage: 'linear-gradient(to left, #000 30%, transparent)', maskImage: 'linear-gradient(to left, #000 30%, transparent)' }} />
      <div className="relative mx-auto max-w-[1400px] px-5 md:px-10">
        <SectionTitle title="Seals earned" kanji="賞" note={`${earned.length} of ${Object.keys(ACHIEVEMENTS).length} found`} />
        <div ref={ref} className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {Object.entries(ACHIEVEMENTS).map(([k, a]) => {
            const got = earned.find(e => e.key === k)
            return (
              <SpotlightCard key={k} className={cn('coin rounded-2xl border p-5', got ? 'border-white/15 bg-ink-900/80' : 'border-white/[0.06] bg-ink-950/60 opacity-60')} spotlightColor={got ? 'rgba(212,22,44,0.25)' : 'rgba(235,228,214,0.08)'}>
                <span className={cn('t-jp grid h-16 w-16 place-items-center rounded-full border-2 text-3xl', got ? 'border-[color:var(--accent)] text-[color:var(--accent-soft)]' : 'border-white/15 text-bone-500')} style={got ? { boxShadow: '0 0 30px -6px var(--accent)' } : undefined}>{a.kanji}</span>
                <p className="mt-4 text-lg font-bold text-bone-50">{a.title}</p>
                <p className="mt-1 text-sm text-bone-400">{got ? `Earned ${format(new Date(got.at), 'd MMM')}` : a.desc}</p>
              </SpotlightCard>
            )
          })}
        </div>
      </div>
    </section>
  )
}

function Closing() {
  const nav = useNavigate()
  const users = useStore(s => s.users)
  const me = useStore(s => s.currentUser)!
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0">
        <img src={IMG.candles} alt="" className="h-full w-full object-cover opacity-50" style={{ animation: 'candle 3.2s ease-in-out infinite' }} />
        <div className="absolute inset-0 bg-gradient-to-b from-ink-950 via-ink-950/60 to-ink-950" />
      </div>
      <div className="relative mx-auto max-w-5xl px-5 py-40 text-center md:px-10">
        <ScrollReveal baseOpacity={0.08} enableBlur blurStrength={8} baseRotation={2} textClassName="t-serif text-[clamp(34px,5vw,64px)] leading-[1.15] text-bone-50" containerClassName="!m-0">
          The notebook does not judge. It only remembers what you chose to write, and what you chose to finish.
        </ScrollReveal>
        <div className="mt-12 flex flex-wrap justify-center gap-3">
          <button className="btn btn-primary" onClick={() => nav('/focus')}><Crosshair size={19} />Begin a focus session</button>
          <button className="btn" onClick={() => nav('/shared')}><Users size={19} />See what {users[other(me as UserId)].name} is writing</button>
        </div>
      </div>
    </section>
  )
}

export default function Dashboard() {
  return (
    <div>
      <Hero />
      <div className="relative overflow-hidden py-6">
        <ScrollVelocity
          texts={[<span key="a" className="t-gothic text-bone-50/90">Write your fate ✦ 運命を書け ✦</span>, <span key="b" className="t-hand" style={{ color: 'var(--accent)' }}>KiraList · a notebook for two · KiraList · a notebook for two ·</span>]}
          velocity={40}
          className="text-[64px] md:text-[96px] leading-none px-4"
        />
      </div>
      <Today />
      <WeekStrip />
      <Ledger />
      <GoalsAndCalendar />
      <Journal />
      <Achievements />
      <Closing />
    </div>
  )
}

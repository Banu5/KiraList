import { useMemo, useState } from 'react'
import { addDays, format, getDay, getHours, isSameDay, startOfDay, subDays } from 'date-fns'
import { useStore, other } from '@/store/useStore'
import { useCloud } from '@/cloud/useCloud'
import { categoryName, HORIZON, IMG, USERS_META } from '@/lib/constants'
import { fmtMins } from '@/lib/tasks'
import { cn } from '@/lib/utils'
import type { Horizon, UserId } from '@/types'
import { PageHero } from '@/components/kit/PageHero'
import { Reveal, SectionTitle, Handwritten } from '@/components/kit'
import CountUp from '@/components/bits/CountUp'
import { ChartFrame, GroupedBars, HBars, Heatmap, LineChart, SERIES } from '@/components/charts/Charts'

type Range = 7 | 30 | 90
const RANGES: { v: Range; label: string }[] = [{ v: 7, label: 'Week' }, { v: 30, label: 'Month' }, { v: 90, label: '90 days' }]
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const WEEKDAY_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const mondayIndex = (d: Date) => (getDay(d) + 6) % 7

function Stat({ label, value, suffix, note, kanji, decimals = 0 }: { label: string; value: number; suffix?: string; note: string; kanji: string; decimals?: number }) {
  return (
    <div className="group relative overflow-hidden rounded-[22px] border border-white/[0.07] bg-ink-900/60 p-5 transition-colors duration-500 hover:border-[color:var(--accent)]/40 md:p-6">
      <span className="t-jp pointer-events-none absolute -right-3 -top-5 text-[96px] leading-none text-white/[0.035] transition-transform duration-700 group-hover:-translate-y-1 group-hover:rotate-6">{kanji}</span>
      <p className="text-base font-semibold text-bone-300">{label}</p>
      <p className="t-num mt-2 text-5xl text-bone-50 md:text-6xl">
        <CountUp to={value} duration={1.4} decimals={decimals} />{suffix && <span className="ml-1 text-2xl text-bone-400">{suffix}</span>}
      </p>
      <p className="mt-2 text-sm text-bone-400">{note}</p>
    </div>
  )
}

export default function Analytics() {
  const me = useStore(s => s.currentUser) ?? 'banis'
  const partner = other(me)
  const tasks = useStore(s => s.tasks)
  const focus = useStore(s => s.focus)
  const goals = useStore(s => s.goals)
  const users = useStore(s => s.users)
  const paired = useCloud(s => s.phase === 'ready' && s.partner)
  const [range, setRange] = useState<Range>(30)

  const data = useMemo(() => {
    const end = startOfDay(new Date())
    const start = subDays(end, range - 1)
    const days = Array.from({ length: range }, (_, i) => addDays(start, i))
    const weekly = range > 7
    const buckets: { label: string; from: Date; to: Date }[] = weekly
      ? Array.from({ length: Math.ceil(range / 7) }, (_, i) => {
          const from = addDays(start, i * 7)
          return { label: format(from, 'd MMM'), from, to: addDays(from, 7) }
        })
      : days.map(d => ({ label: format(d, 'EEE'), from: d, to: addDays(d, 1) }))
    const inB = (iso: string, b: { from: Date; to: Date }) => { const t = new Date(iso); return t >= b.from && t < b.to }

    const done = tasks.filter(t => t.status === 'done' && t.completedAt && new Date(t.completedAt) >= start)
    const doneBy = (u: UserId) => done.filter(t => t.completedBy === u)
    const sessions = focus.filter(f => f.kind === 'focus' && new Date(f.startedAt) >= start)
    const focusBy = (u: UserId) => sessions.filter(f => f.user === u)

    // daily line (or weekly for 90 days)
    const lineBuckets = range === 90 ? buckets : days.map(d => ({ label: format(d, range === 7 ? 'EEE' : 'd MMM'), from: d, to: addDays(d, 1) }))
    const sealsLine = (u: UserId) => lineBuckets.map(b => doneBy(u).filter(t => inB(t.completedAt!, b)).length)
    const focusBars = (u: UserId) => buckets.map(b => Math.round(focusBy(u).filter(f => inB(f.startedAt, b)).reduce((a, f) => a + f.minutes, 0) / 6) / 10)

    // heatmap: weekday x hour for me
    const heat = WEEKDAYS.map(() => Array(24).fill(0) as number[])
    doneBy(me).forEach(t => { const d = new Date(t.completedAt!); heat[mondayIndex(d)][getHours(d)]++ })
    const weekdayTotals = heat.map(r => r.reduce((a, b) => a + b, 0))
    const hourTotals = Array.from({ length: 24 }, (_, h) => heat.reduce((a, r) => a + r[h], 0))
    const bestDay = weekdayTotals.indexOf(Math.max(...weekdayTotals))
    const bestHour = hourTotals.indexOf(Math.max(...hourTotals))

    // time by category (tracked logs + focus sessions linked to a task)
    const cat = new Map<string, number>()
    tasks.forEach(t => {
      let m = Math.round(t.timeLogs.filter(l => l.user === me && new Date(l.start) >= start).reduce((a, l) => a + (new Date(l.end).getTime() - new Date(l.start).getTime()), 0) / 60000)
      m += focusBy(me).filter(f => f.taskId === t.id).reduce((a, f) => a + f.minutes, 0)
      if (m) cat.set(categoryName(t.category), (cat.get(categoryName(t.category)) ?? 0) + m)
    })
    const unlinked = focusBy(me).filter(f => !f.taskId).reduce((a, f) => a + f.minutes, 0)
    if (unlinked) cat.set('Unassigned focus', (cat.get('Unassigned focus') ?? 0) + unlinked)
    const categories = [...cat.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value }))

    // goals by horizon
    const myGoals = goals.filter(g => g.owner === me || g.scope === 'shared')
    const goalRows = (Object.keys(HORIZON) as Horizon[]).map(h => {
      const all = myGoals.filter(g => g.horizon === h)
      const kept = all.filter(g => g.completedAt).length
      return { label: HORIZON[h].label, value: all.length ? Math.round((kept / all.length) * 100) : 0, sub: `${kept} of ${all.length}` }
    })

    // personal vs shared
    const scopeBars = (u: UserId) => [doneBy(u).filter(t => t.scope === 'personal').length, doneBy(u).filter(t => t.scope === 'shared').length]

    // on time
    const withDue = doneBy(me).filter(t => t.dueDate)
    const onTime = withDue.length ? Math.round((withDue.filter(t => new Date(t.completedAt!) <= new Date(new Date(t.dueDate!).getTime() + 86_399_000)).length / withDue.length) * 100) : 0

    // streak (consecutive days ending today or yesterday with a seal)
    let streak = 0
    const allMine = tasks.filter(t => t.completedBy === me && t.completedAt)
    for (let i = 0; i < 365; i++) {
      const d = subDays(end, i)
      const hit = allMine.some(t => isSameDay(new Date(t.completedAt!), d))
      if (hit) streak++
      else if (i > 0) break
    }

    return {
      lineLabels: lineBuckets.map(b => b.label), sealsLine, buckets, focusBars, heat, bestDay, bestHour, weekdayTotals,
      categories, goalRows, scopeBars, onTime, streak,
      sealedMe: doneBy(me).length, sealedPartner: doneBy(partner).length,
      focusMe: focusBy(me).reduce((a, f) => a + f.minutes, 0),
      sharedTotal: done.filter(t => t.scope === 'shared').length,
      goalsKept: myGoals.filter(g => g.completedAt && new Date(g.completedAt) >= start).length,
      weekly,
    }
  }, [tasks, focus, goals, range, me, partner])

  const name = (u: UserId) => users[u]?.name ?? USERS_META[u].name
  const series2 = (fn: (u: UserId) => number[]) => [
    { key: 'banis', label: name('banis'), color: SERIES.banis, values: fn('banis') },
    { key: 'hex', label: name('hex'), color: SERIES.hex, values: fn('hex') },
  ]
  const legend = [{ label: name('banis'), color: SERIES.banis }, { label: name('hex'), color: SERIES.hex }]
  const sealsSeries = series2(data.sealsLine)
  const focusSeries = series2(data.focusBars)
  const scopeSeries = series2(data.scopeBars)
  const hours = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'))
  const hourLabel = (h: number) => format(new Date(2000, 0, 1, h), 'h a')

  return (
    <div className="pb-24">
      <PageHero title="Analytics" kanji="析" note="The ledger does not lie." img={IMG.hidden_order} imgClass="grade-mono">
        <div role="tablist" aria-label="Time range" className="inline-flex rounded-full border border-white/10 bg-ink-900/70 p-1 backdrop-blur">
          {RANGES.map(r => (
            <button key={r.v} role="tab" aria-selected={range === r.v} onClick={() => setRange(r.v)}
              className={cn('rounded-full px-5 py-2.5 text-base font-semibold transition-colors duration-300', range === r.v ? 'bg-[color:var(--accent)] text-white' : 'text-bone-300 hover:text-bone-50')}>
              {r.label}
            </button>
          ))}
        </div>
      </PageHero>

      <div className="mx-auto max-w-[1400px] space-y-20 px-5 md:px-10">
        {paired && (
          <p className="mb-6 max-w-3xl text-base text-bone-400">
            Personal tasks stay private, so {name(partner)}'s numbers only count shared tasks and focus time. Yours look the same to them.
          </p>
        )}
        <Reveal kind="stagger" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Tasks sealed" value={data.sealedMe} note={`${name(partner)} sealed ${data.sealedPartner}`} kanji="封" />
          <Stat label="Focus hours" value={Math.round(data.focusMe / 6) / 10} decimals={1} suffix="h" note={`${fmtMins(Math.round(data.focusMe / Math.max(1, range)))} a day on average`} kanji="集" />
          <Stat label="On time" value={data.onTime} suffix="%" note="Sealed on or before the deadline" kanji="時" />
          <Stat label="Current streak" value={data.streak} suffix={data.streak === 1 ? 'day' : 'days'} note={`${data.goalsKept} ${data.goalsKept === 1 ? 'goal' : 'goals'} kept in this range`} kanji="続" />
        </Reveal>

        <section>
          <SectionTitle title="Seals over time" kanji="筆" note="Every line is a hand that kept writing." className="mb-8" />
          <Reveal kind="clip">
            <ChartFrame title={range === 90 ? 'Tasks sealed per week' : 'Tasks sealed per day'} series={legend}
              table={{ head: ['Period', name('banis'), name('hex')], rows: data.lineLabels.map((l, i) => [l, sealsSeries[0].values[i], sealsSeries[1].values[i]]) }}>
              <LineChart labels={data.lineLabels} series={sealsSeries} />
            </ChartFrame>
          </Reveal>
        </section>

        <section className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
          <Reveal kind="skew" className="min-w-0">
            <ChartFrame title={data.weekly ? 'Focus hours per week' : 'Focus hours per day'} note="Time spent in the quiet room" series={legend}
              table={{ head: ['Period', name('banis'), name('hex')], rows: data.buckets.map((b, i) => [b.label, focusSeries[0].values[i], focusSeries[1].values[i]]) }}>
              <GroupedBars labels={data.buckets.map(b => b.label)} series={focusSeries} fmt={v => `${v}h`} />
            </ChartFrame>
          </Reveal>
          <Reveal kind="skew" delay={0.1} className="min-w-0">
            <ChartFrame title="Personal and shared" note="What each of you sealed, alone and together" series={legend}
              table={{ head: ['Kind', name('banis'), name('hex')], rows: [['Personal', scopeSeries[0].values[0], scopeSeries[1].values[0]], ['Shared', scopeSeries[0].values[1], scopeSeries[1].values[1]]] }}>
              <GroupedBars labels={['Personal', 'Shared']} series={scopeSeries} />
              <p className="mt-4 text-base text-bone-300"><b className="text-bone-50">{data.sharedTotal}</b> shared tasks sealed together in this range.</p>
            </ChartFrame>
          </Reveal>
        </section>

        <section className="relative">
          <img src={IMG.tokyo_bw} alt="" className="grade-mono pointer-events-none absolute -inset-x-10 -top-10 -z-10 h-[120%] w-[calc(100%+80px)] object-cover opacity-[0.07]" />
          <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
            <SectionTitle title="When your hand is sharpest" kanji="刻" />
            {data.sealedMe > 0 ? (
              <p className="max-w-md text-lg text-bone-200">
                Most of your seals land on <Handwritten text={WEEKDAY_LONG[data.bestDay]} className="text-3xl" color="var(--accent-soft)" /> around <Handwritten text={hourLabel(data.bestHour)} className="text-3xl" color="var(--accent-soft)" delay={0.6} />.
              </p>
            ) : (
              <p className="max-w-md text-lg text-bone-300">Seal a few tasks and your sharpest days and hours will show up here.</p>
            )}
          </div>
          <Reveal kind="blur">
            <ChartFrame title="Seals by weekday and hour" note={`Only ${name(me)}'s seals`}
              table={{ head: ['Day', 'Total', 'Busiest hour'], rows: WEEKDAYS.map((d, i) => [d, data.weekdayTotals[i], data.weekdayTotals[i] ? hourLabel(data.heat[i].indexOf(Math.max(...data.heat[i]))) : 'None']) }}>
              <Heatmap rows={WEEKDAYS} cols={hours} data={data.heat} fmt={v => `${v} ${v === 1 ? 'seal' : 'seals'}`} />
            </ChartFrame>
          </Reveal>
        </section>

        <section className="grid gap-8 lg:grid-cols-2">
          <Reveal kind="scale" className="min-w-0">
            <ChartFrame title="Where the hours went" note="Tracked time and focus, by category"
              table={{ head: ['Category', 'Time'], rows: data.categories.map(c => [c.label, fmtMins(c.value)]) }}>
              {data.categories.length
                ? <HBars rows={data.categories.slice(0, 7)} fmt={fmtMins} />
                : <p className="text-lg text-bone-300">No time tracked yet. Start a timer on a task or open Focus.</p>}
            </ChartFrame>
          </Reveal>
          <Reveal kind="scale" delay={0.12} className="min-w-0">
            <ChartFrame title="Goals kept" note="Share of goals completed, by horizon"
              table={{ head: ['Horizon', 'Kept', 'Share'], rows: data.goalRows.map(g => [g.label, g.sub!, `${g.value}%`]) }}>
              <HBars rows={data.goalRows} fmt={v => `${v}%`} color="#ebe4d6" />
            </ChartFrame>
          </Reveal>
        </section>
      </div>
    </div>
  )
}

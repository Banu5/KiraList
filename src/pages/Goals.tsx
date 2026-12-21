import { useRef, useState } from 'react'
import { format } from 'date-fns'
import { Plus, Minus, Trash2 } from 'lucide-react'
import { useStore } from '@/store/useStore'
import { useUI } from '@/store/useUI'
import { gsap, useGSAP, reducedMotion } from '@/lib/gsap'
import { ACHIEVEMENTS, HORIZON, IMG } from '@/lib/constants'
import { cn } from '@/lib/utils'
import type { Goal, Horizon, Scope } from '@/types'
import { PageHero } from '@/components/kit/PageHero'
import { Avatar, EmptyState, InkProgress, Modal, Reveal, SectionTitle } from '@/components/kit'
import { DateField } from '@/components/kit/DateField'

function GoalCard({ g }: { g: Goal }) {
  const set = useStore(s => s.setGoalProgress)
  const del = useStore(s => s.deleteGoal)
  const burst = useUI(s => s.burst)
  const ref = useRef<HTMLDivElement>(null)
  const pct = g.progress / g.target
  const done = !!g.completedAt
  const step = g.target >= 50 ? Math.round(g.target / 20) : 1
  const change = (v: number, e?: React.MouseEvent) => {
    const next = Math.max(0, Math.min(g.target, v))
    if (next >= g.target && !done && e) burst(e.clientX, e.clientY)
    set(g.id, next)
    gsap.fromTo(ref.current!.querySelector('.g-num'), { scale: 1.25, color: 'var(--accent-soft)' }, { scale: 1, color: '#f4efe5', duration: 0.6, ease: 'back.out(3)' })
  }
  return (
    <div ref={ref} className={cn('group relative overflow-hidden rounded-[24px] border p-6 transition-all duration-500 hover:-translate-y-1', done ? 'border-[color:var(--accent)]/50 bg-[color:var(--accent)]/[0.06]' : g.scope === 'shared' ? 'border-bone-200/20 bg-ink-900/60' : 'border-white/[0.08] bg-ink-900/60')}>
      {done && <span className="t-jp pointer-events-none absolute -right-2 -top-4 text-[110px] leading-none text-[color:var(--accent)] opacity-20">誓</span>}
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Avatar id={g.owner} size={26} />
            {g.scope === 'shared' && <span className="chip">Shared</span>}
            {g.due && <span className="text-sm text-bone-400">by {format(new Date(g.due), 'd MMM')}</span>}
          </div>
          <h3 className={cn('mt-3 text-xl font-bold leading-snug', done ? 'text-bone-200' : 'text-bone-50')}>{g.title}</h3>
          {g.description && <p className="mt-1 text-base text-bone-400">{g.description}</p>}
        </div>
        <button aria-label={`Delete goal ${g.title}`} onClick={() => del(g.id)} className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-bone-500 opacity-0 transition-opacity hover:text-blood-300 group-hover:opacity-100"><Trash2 size={17} /></button>
      </div>
      <div className="relative mt-6 flex items-end justify-between">
        <p className="g-num t-num text-5xl text-bone-50">{g.progress}<span className="text-2xl text-bone-400"> / {g.target} {g.unit}</span></p>
        <p className="text-lg font-semibold" style={{ color: done ? 'var(--accent-soft)' : 'var(--color-bone-300)' }}>{done ? 'promise kept' : `${Math.round(pct * 100)}%`}</p>
      </div>
      <InkProgress value={pct} className="mt-3" height={10} color={g.scope === 'shared' ? '#ebe4d6' : 'var(--accent)'} />
      <div className="relative mt-5 flex items-center gap-2">
        <button className="btn btn-icon btn-sm" aria-label="Decrease progress" onClick={() => change(g.progress - step)}><Minus size={18} /></button>
        <input type="range" min={0} max={g.target} value={g.progress} onChange={e => change(Number(e.target.value))} aria-label={`Progress for ${g.title}`} className="h-2 flex-1 cursor-pointer accent-[color:var(--accent)]" />
        <button className="btn btn-icon btn-sm" aria-label="Increase progress" onClick={e => change(g.progress + step, e)}><Plus size={18} /></button>
      </div>
    </div>
  )
}

function NewGoal({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const add = useStore(s => s.addGoal)
  const toast = useUI(s => s.toast)
  const [f, setF] = useState({ title: '', description: '', horizon: 'weekly' as Horizon, scope: 'personal' as Scope, target: 5, unit: 'times', due: '' })
  const [bad, setBad] = useState(false)
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Make a promise">
      <form className="mt-6 space-y-5" onSubmit={e => {
        e.preventDefault()
        if (!f.title.trim()) { setBad(true); return }
        add({ ...f, title: f.title.trim(), target: Math.max(1, f.target), due: f.due ? new Date(f.due).toISOString() : undefined })
        toast({ kind: 'goal', title: 'A promise is written', body: f.title })
        onOpenChange(false); setF({ ...f, title: '', description: '' })
      }}>
        <label className="block"><span className="label">The goal</span><input autoFocus aria-invalid={bad} className="field text-lg" value={f.title} onChange={e => { setF({ ...f, title: e.target.value }); setBad(false) }} placeholder="Read 20 pages a day" />{bad && <span className="mt-1 block text-sm font-semibold text-blood-300">Name the promise first.</span>}</label>
        <label className="block"><span className="label">Why it matters</span><input className="field" value={f.description} onChange={e => setF({ ...f, description: e.target.value })} placeholder="Optional" /></label>
        <div><span className="label">Horizon</span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{(Object.keys(HORIZON) as Horizon[]).map(h => <button type="button" key={h} onClick={() => setF({ ...f, horizon: h })} className={cn('flex min-h-[52px] items-center justify-center gap-2 rounded-xl border font-semibold', f.horizon === h ? 'border-white/30 bg-white/[0.07]' : 'border-white/10 text-bone-300')}><span className="t-jp text-lg">{HORIZON[h].kanji}</span>{HORIZON[h].label}</button>)}</div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <label><span className="label">Target</span><input type="number" min={1} className="field tabular" value={f.target} onChange={e => setF({ ...f, target: Number(e.target.value) })} /></label>
          <label><span className="label">Unit</span><input className="field" value={f.unit} onChange={e => setF({ ...f, unit: e.target.value })} /></label>
          <div><span className="label">By</span><DateField label="By" value={f.due} onChange={due => setF({ ...f, due })} placeholder="No end date" /></div>
        </div>
        <div className="grid grid-cols-2 gap-2">{(['personal', 'shared'] as Scope[]).map(s => <button type="button" key={s} onClick={() => setF({ ...f, scope: s })} className={cn('min-h-[52px] rounded-xl border font-semibold', f.scope === s ? 'border-white/30 bg-white/[0.07]' : 'border-white/10 text-bone-300')}>{s === 'personal' ? 'My promise' : 'Our promise'}</button>)}</div>
        <div className="flex justify-end gap-3"><button type="button" className="btn btn-ghost" onClick={() => onOpenChange(false)}>Cancel</button><button className="btn btn-primary">Write the promise</button></div>
      </form>
    </Modal>
  )
}

export default function Goals() {
  const me = useStore(s => s.currentUser)!
  const users = useStore(s => s.users)
  const goals = useStore(s => s.goals).filter(g => g.owner === me || g.scope === 'shared')
  const achievements = useStore(s => s.achievements).filter(a => a.user === me).sort((a, b) => b.at.localeCompare(a.at))
  const [open, setOpen] = useState(false)
  const [who, setWho] = useState<'all' | 'personal' | 'shared'>('all')
  const histRef = useRef<HTMLDivElement>(null)
  const shown = goals.filter(g => who === 'all' || g.scope === who)
  const kept = goals.filter(g => g.completedAt).sort((a, b) => b.completedAt!.localeCompare(a.completedAt!))

  useGSAP(() => {
    if (reducedMotion()) return
    gsap.from(histRef.current!.querySelectorAll('.h-item'), { x: -40, opacity: 0, stagger: 0.08, duration: 0.8, scrollTrigger: { trigger: histRef.current, start: 'top 80%', once: true } })
  }, { scope: histRef })

  return (
    <div>
      <PageHero variant="center" title="Goals" kanji="誓" note="promises, kept in ink" img={IMG.rose_light} imgClass="grade-mono">
        <div className="flex flex-wrap justify-center gap-2">
          {(['all', 'personal', 'shared'] as const).map(s => <button key={s} onClick={() => setWho(s)} className={cn('btn', who === s && 'border-white/30 bg-white/10')}>{s === 'all' ? 'All promises' : s === 'personal' ? 'Mine' : 'Ours'}</button>)}
          <button className="btn btn-primary" onClick={() => setOpen(true)}><Plus size={19} />New goal</button>
        </div>
      </PageHero>
      <div className="mx-auto max-w-[1400px] space-y-20 px-5 pb-10 md:px-10">
        {(Object.keys(HORIZON) as Horizon[]).map(h => {
          const list = shown.filter(g => g.horizon === h)
          return (
            <section key={h}>
              <SectionTitle title={HORIZON[h].label} kanji={HORIZON[h].kanji} note={h === 'long' ? 'the ones that take years' : `${list.filter(g => g.completedAt).length} of ${list.length} kept`} />
              <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {list.map((g, i) => <Reveal key={g.id} kind={i % 2 ? 'scale' : 'rise'} delay={i * 0.06}><GoalCard g={g} /></Reveal>)}
                {list.length === 0 && <EmptyState className="md:col-span-2 xl:col-span-3" title="No promise here" body={`Nothing set for this horizon yet.`} action={<button className="btn" onClick={() => setOpen(true)}>Make one</button>} img="feathers_white_b" />}
              </div>
            </section>
          )
        })}
        <section ref={histRef} className="relative overflow-hidden rounded-[32px] border border-white/[0.07] p-6 md:p-10">
          <img src={IMG.apple_bitten} alt="" className="absolute inset-0 h-full w-full object-cover opacity-20 grade-warm" />
          <div className="absolute inset-0 bg-gradient-to-r from-ink-950 via-ink-950/90 to-ink-950/60" />
          <div className="relative grid gap-10 lg:grid-cols-2">
            <div>
              <SectionTitle title="Promises kept" kanji="済" />
              <ul className="mt-8 space-y-3">
                {kept.length === 0 && <li className="text-bone-400">None yet. The first is always the hardest.</li>}
                {kept.map(g => <li key={g.id} className="h-item flex items-center gap-3"><Avatar id={g.owner} size={30} /><span className="flex-1 text-lg font-semibold text-bone-100">{g.title}</span><span className="text-sm text-bone-400">{format(new Date(g.completedAt!), 'd MMM')}</span></li>)}
              </ul>
            </div>
            <div>
              <SectionTitle title="Achievement history" kanji="賞" />
              <ul className="mt-8 space-y-3">
                {achievements.map(a => (
                  <li key={a.id} className="h-item flex items-center gap-4">
                    <span className="t-jp grid h-12 w-12 shrink-0 place-items-center rounded-full border-2 border-[color:var(--accent)] text-xl text-[color:var(--accent-soft)]">{ACHIEVEMENTS[a.key]?.kanji}</span>
                    <span className="flex-1"><span className="block font-bold text-bone-50">{ACHIEVEMENTS[a.key]?.title}</span><span className="block text-sm text-bone-400">{ACHIEVEMENTS[a.key]?.desc}</span></span>
                    <span className="text-sm text-bone-400">{format(new Date(a.at), 'd MMM')}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-sm text-bone-500">Showing {users[me].name}'s seals.</p>
            </div>
          </div>
        </section>
      </div>
      <NewGoal open={open} onOpenChange={setOpen} />
    </div>
  )
}

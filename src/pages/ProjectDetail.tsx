import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { differenceInCalendarDays, format, formatDistanceToNow } from 'date-fns'
import { ArrowLeft, Plus, Trash2, Pencil, Check } from 'lucide-react'
import { useStore } from '@/store/useStore'
import { useUI } from '@/store/useUI'
import { gsap, useGSAP, SplitText, reducedMotion } from '@/lib/gsap'
import { IMG, type ImgKey } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { Avatar, InkCheck, InkProgress, Reveal, SectionTitle, EmptyState } from '@/components/kit'
import { TaskRow } from '@/components/tasks/TaskBits'
import { KanbanView } from '@/components/views/KanbanView'
import { projectStats } from './Projects'
import NotFound from './NotFound'

export default function ProjectDetail() {
  const { id } = useParams()
  const p = useStore(s => s.projects.find(x => x.id === id))
  const tasks = useStore(s => s.tasks)
  const users = useStore(s => s.users)
  const activity = useStore(s => s.activity)
  const toggleMilestone = useStore(s => s.toggleMilestone)
  const addMilestone = useStore(s => s.addMilestone)
  const updateProject = useStore(s => s.updateProject)
  const deleteProject = useStore(s => s.deleteProject)
  const openQuickAdd = useUI(s => s.openQuickAdd)
  const toast = useUI(s => s.toast)
  const nav = useNavigate()
  const ref = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<'list' | 'board'>('list')
  const [ms, setMs] = useState({ title: '', date: '' })
  const [edit, setEdit] = useState(false)
  const [draft, setDraft] = useState({ name: '', description: '' })
  const [confirm, setConfirm] = useState(false)

  useGSAP(() => {
    if (!p || reducedMotion()) return
    const q = gsap.utils.selector(ref)
    const split = new SplitText(q('.pd-title'), { type: 'chars', mask: 'chars' })
    gsap.timeline({ delay: 0.35 })
      .from(q('.pd-cover img'), { scale: 1.4, filter: 'blur(14px)', duration: 2, ease: 'ink' })
      .from(split.chars, { yPercent: 110, stagger: 0.03, duration: 1, ease: 'ink' }, 0.3)
      .from(q('.pd-seal'), { scale: 3, opacity: 0, rotate: 30, duration: 0.9, ease: 'back.out(1.8)' }, 0.8)
      .from(q('.pd-meta > *'), { y: 20, opacity: 0, stagger: 0.08, duration: 0.7 }, 0.9)
    gsap.to(q('.pd-cover img'), { yPercent: 18, ease: 'none', scrollTrigger: { trigger: q('.pd-cover')[0], start: 'top top', end: 'bottom top', scrub: true } })
    gsap.from(q('.ms-dot'), { scale: 0, stagger: 0.1, duration: 0.6, ease: 'back.out(3)', scrollTrigger: { trigger: q('.ms-line')[0], start: 'top 80%', once: true } })
    gsap.from(q('.ms-line'), { scaleX: 0, transformOrigin: 'left', duration: 1.4, ease: 'quill', scrollTrigger: { trigger: q('.ms-line')[0], start: 'top 80%', once: true } })
    return () => split.revert()
  }, { scope: ref, dependencies: [p?.id] })

  if (!p) return <NotFound />
  const list = tasks.filter(t => t.projectId === p.id)
  const st = projectStats(p, tasks)
  const days = p.deadline ? differenceInCalendarDays(new Date(p.deadline), new Date()) : null
  const history = activity.filter(a => a.ref === p.id || list.some(t => t.id === a.ref)).slice(0, 12)
  const msDone = p.milestones.filter(m => m.done).length

  return (
    <div ref={ref}>
      <section className="pd-cover relative -mt-[var(--topbar-h)] h-[72vh] min-h-[520px] overflow-hidden">
        <img src={IMG[p.cover as ImgKey] ?? IMG.cologne} alt="" className="absolute inset-0 h-[118%] w-full object-cover grade" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/50 to-ink-950/20" />
        <div className="relative mx-auto flex h-full max-w-[1400px] flex-col justify-end px-5 pb-14 md:px-10">
          <Link to="/projects" className="ink-link mb-auto mt-[calc(var(--topbar-h)+16px)] inline-flex w-fit items-center gap-2 font-semibold text-bone-200"><ArrowLeft size={18} />All projects</Link>
          <div className="flex items-end gap-5">
            <span className="pd-seal t-jp hidden h-24 w-24 shrink-0 place-items-center rounded-xl border-[3px] border-blood-500 text-5xl text-blood-300 sm:grid" style={{ transform: 'rotate(-8deg)' }}>{p.kanji}</span>
            <div className="min-w-0">
              {edit ? (
                <input className="t-gothic w-full bg-transparent text-[clamp(52px,8vw,112px)] leading-none text-bone-50 outline-none" value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} autoFocus aria-label="Project name" />
              ) : <h1 className="pd-title t-gothic text-[clamp(52px,8vw,112px)] leading-[0.9] text-bone-50">{p.name}</h1>}
            </div>
          </div>
          <div className="pd-meta mt-6 flex flex-wrap items-center gap-x-8 gap-y-4">
            <div className="flex items-center gap-3">{p.members.map(m => <span key={m} className="flex items-center gap-2"><Avatar id={m} size={36} ring /><span className="font-semibold">{users[m].name}</span></span>)}</div>
            {p.deadline && <span className={cn('text-lg font-semibold', days! < 0 ? 'text-blood-400' : 'text-bone-200')}>Due {format(new Date(p.deadline), 'd MMMM yyyy')}{days != null && ` · ${days < 0 ? `${Math.abs(days)} days late` : `${days} days left`}`}</span>}
            <span className="chip">{p.scope === 'shared' ? 'Shared project' : 'Personal project'}</span>
            <div className="ml-auto flex gap-2">
              {edit ? <button className="btn btn-primary" onClick={() => { updateProject(p.id, { name: draft.name.trim() || p.name, description: draft.description }); setEdit(false); toast({ kind: 'info', title: 'Project updated', body: draft.name }) }}><Check size={18} />Save</button>
                : <button className="btn" onClick={() => { setDraft({ name: p.name, description: p.description }); setEdit(true) }}><Pencil size={18} />Edit</button>}
              <button className={cn('btn', confirm && 'border-blood-500 text-blood-300')} onClick={() => { if (!confirm) { setConfirm(true); setTimeout(() => setConfirm(false), 3000); return } deleteProject(p.id); toast({ kind: 'error', title: 'Project closed', body: p.name }); nav('/projects') }}><Trash2 size={18} />{confirm ? 'Tap again to close' : 'Delete'}</button>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1400px] px-5 md:px-10">
        <div className="grid gap-12 py-14 lg:grid-cols-[1.3fr_1fr]">
          <Reveal kind="rise">
            {edit ? <textarea className="field min-h-[140px] text-xl" value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} aria-label="Project description" />
              : <p className="t-serif text-[clamp(26px,3vw,36px)] leading-snug text-bone-100 pretty">{p.description || 'No description yet.'}</p>}
          </Reveal>
          <Reveal kind="blur" className="rounded-[26px] border border-white/[0.08] bg-ink-900/50 p-6">
            <div className="flex items-baseline justify-between"><p className="text-lg font-semibold">Progress</p><p className="t-serif text-6xl tabular text-bone-50">{Math.round(st.ratio * 100)}%</p></div>
            <InkProgress value={st.ratio} className="mt-4" height={10} />
            <div className="mt-6 grid grid-cols-3 gap-4 text-center">
              <div><p className="t-serif text-4xl tabular">{st.total}</p><p className="text-sm text-bone-400">tasks</p></div>
              <div><p className="t-serif text-4xl tabular">{st.done}</p><p className="text-sm text-bone-400">sealed</p></div>
              <div><p className="t-serif text-4xl tabular">{msDone}/{p.milestones.length}</p><p className="text-sm text-bone-400">milestones</p></div>
            </div>
          </Reveal>
        </div>

        <section className="py-10">
          <SectionTitle title="Milestones" kanji="標" />
          <div className="relative mt-12 overflow-x-auto pb-4" data-lenis-prevent-touch>
            <div className="relative min-w-[640px] px-4">
              <div className="ms-line absolute left-4 right-4 top-[22px] h-[2px]" style={{ background: 'linear-gradient(90deg, var(--accent), rgba(235,228,214,0.15))' }} />
              <div className="relative grid gap-6" style={{ gridTemplateColumns: `repeat(${Math.max(1, p.milestones.length)}, minmax(0,1fr))` }}>
                {p.milestones.map(m => (
                  <div key={m.id} className="flex flex-col items-start">
                    <button onClick={() => toggleMilestone(p.id, m.id)} aria-label={`${m.done ? 'Reopen' : 'Complete'} milestone ${m.title}`} className="ms-dot grid h-11 w-11 place-items-center rounded-full border-2 transition-all duration-500 hover:scale-110" style={{ borderColor: m.done ? 'var(--accent)' : 'rgba(235,228,214,0.3)', background: m.done ? 'var(--accent)' : 'var(--color-ink-950)' }}>
                      {m.done && <Check size={20} className="text-ink-950" strokeWidth={3} />}
                    </button>
                    <p className={cn('mt-4 text-lg font-semibold', m.done ? 'text-bone-400 line-through' : 'text-bone-50')}>{m.title}</p>
                    <p className="t-hand text-2xl text-bone-400">{format(new Date(m.date), 'd MMM')}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <form className="mt-6 flex max-w-2xl flex-wrap gap-2" onSubmit={e => { e.preventDefault(); if (!ms.title.trim() || !ms.date) return; addMilestone(p.id, ms.title.trim(), new Date(ms.date).toISOString()); setMs({ title: '', date: '' }) }}>
            <input className="field min-w-[200px] flex-1" placeholder="New milestone" value={ms.title} onChange={e => setMs({ ...ms, title: e.target.value })} />
            <input type="date" className="field w-auto" value={ms.date} onChange={e => setMs({ ...ms, date: e.target.value })} aria-label="Milestone date" />
            <button className="btn"><Plus size={18} />Add</button>
          </form>
        </section>

        <section className="py-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionTitle title="Tasks" kanji="記" note={`${list.length - st.done} still open`} />
            <div className="flex gap-2">
              <div className="flex rounded-xl border border-white/10 p-1">{(['list', 'board'] as const).map(m => <button key={m} onClick={() => setMode(m)} className={cn('min-h-[40px] rounded-lg px-4 font-semibold capitalize', mode === m ? 'bg-white/10 text-bone-50' : 'text-bone-400')}>{m}</button>)}</div>
              <button className="btn btn-primary" onClick={() => openQuickAdd({ projectId: p.id, scope: p.scope })}><Plus size={18} />Task</button>
            </div>
          </div>
          <div className="mt-8">
            {list.length === 0 ? <EmptyState title="An unwritten chapter" body="This project has no tasks yet. Add the first one." /> : mode === 'list' ? (
              <div className="rounded-[24px] border border-white/[0.07] bg-ink-900/40 p-2">{list.sort((a, b) => (a.status === 'done' ? 1 : 0) - (b.status === 'done' ? 1 : 0)).map(t => <TaskRow key={t.id} task={t} />)}</div>
            ) : <KanbanView tasks={list} scope={p.scope} />}
          </div>
        </section>

        <section className="py-10">
          <SectionTitle title="History" kanji="跡" />
          <ul className="mt-8 space-y-3">
            {history.length === 0 && <li className="text-bone-400">Nothing has happened here yet.</li>}
            {history.map(a => (
              <li key={a.id} className="flex items-center gap-3"><Avatar id={a.user} size={30} /><p className="t-hand flex-1 text-[26px] text-bone-100"><b className="font-semibold">{users[a.user].name}</b> {a.text}</p><span className="text-sm text-bone-500">{formatDistanceToNow(new Date(a.at), { addSuffix: true })}</span></li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}


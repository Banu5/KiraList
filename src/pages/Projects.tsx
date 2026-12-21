import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { format, differenceInCalendarDays } from 'date-fns'
import { Plus, ArrowUpRight } from 'lucide-react'
import { useStore, other } from '@/store/useStore'
import { useUI } from '@/store/useUI'
import { gsap, reducedMotion } from '@/lib/gsap'
import { IMG, PROJECT_COVERS, type ImgKey } from '@/lib/constants'
import { cn } from '@/lib/utils'
import type { Project, UserId } from '@/types'
import { PageHero } from '@/components/kit/PageHero'
import { AvatarStack, Avatar, InkProgress, Modal, Reveal, SectionTitle } from '@/components/kit'
import { DateField } from '@/components/kit/DateField'
import { useNavigate } from 'react-router-dom'

export function projectStats(p: Project, tasks: ReturnType<typeof useStore.getState>['tasks']) {
  const list = tasks.filter(t => t.projectId === p.id)
  const done = list.filter(t => t.status === 'done').length
  return { total: list.length, done, ratio: list.length ? done / list.length : 0 }
}

function ProjectCard({ p, i }: { p: Project; i: number }) {
  const tasks = useStore(s => s.tasks)
  const st = projectStats(p, tasks)
  const ref = useRef<HTMLAnchorElement>(null)
  const days = p.deadline ? differenceInCalendarDays(new Date(p.deadline), new Date()) : null
  const move = (e: React.PointerEvent) => {
    if (reducedMotion() || e.pointerType !== 'mouse') return
    const r = ref.current!.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5
    gsap.to(ref.current, { rotateY: x * 8, rotateX: -y * 8, duration: 0.6, ease: 'power3', transformPerspective: 1100 })
    gsap.to(ref.current!.querySelector('img'), { x: -x * 24, y: -y * 24, duration: 0.8, ease: 'power3' })
  }
  const leave = () => { gsap.to(ref.current, { rotateY: 0, rotateX: 0, duration: 0.8, ease: 'ink' }); gsap.to(ref.current!.querySelector('img'), { x: 0, y: 0, duration: 0.8 }) }
  return (
    <Reveal kind={i % 3 === 0 ? 'clip' : i % 3 === 1 ? 'scale' : 'skew'} delay={(i % 3) * 0.08}>
      <Link ref={ref} to={`/projects/${p.id}`} onPointerMove={move} onPointerLeave={leave} data-cursor
        className={cn('group relative block overflow-hidden rounded-[26px] border bg-ink-900', p.scope === 'shared' ? 'border-bone-200/20' : 'border-white/[0.08]')}>
        <div className="relative h-64 overflow-hidden">
          <img src={IMG[p.cover as ImgKey] ?? IMG.cologne} alt="" className="absolute inset-[-24px] h-[calc(100%+48px)] w-[calc(100%+48px)] object-cover grade transition-[filter] duration-700 group-hover:[filter:grayscale(0.1)_contrast(1.1)_brightness(0.8)]" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink-900 via-ink-900/30 to-transparent" />
          <span className="t-jp absolute right-5 top-4 grid h-14 w-14 place-items-center rounded-lg border-2 border-blood-500/80 bg-ink-950/40 text-3xl text-blood-300 backdrop-blur-sm transition-transform duration-700 ease-[var(--ease-snap)] group-hover:rotate-[-12deg] group-hover:scale-110">{p.kanji}</span>
          <span className="absolute left-5 top-5 chip bg-ink-950/60 backdrop-blur-sm">{p.scope === 'shared' ? 'Shared project' : 'Personal project'}</span>
        </div>
        <div className="relative p-6">
          <div className="flex items-start justify-between gap-4">
            <h3 className="text-2xl font-bold tracking-tight text-bone-50">{p.name}</h3>
            <ArrowUpRight className="mt-2 shrink-0 text-bone-400 transition-transform duration-500 group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-bone-50" />
          </div>
          <p className="mt-2 line-clamp-2 text-base text-bone-300">{p.description}</p>
          <div className="mt-5 flex items-center justify-between text-sm">
            <span className="font-semibold text-bone-200 tabular">{st.done} of {st.total} tasks sealed</span>
            <span className="t-num text-2xl text-bone-50">{Math.round(st.ratio * 100)}%</span>
          </div>
          <InkProgress value={st.ratio} className="mt-2" color={p.scope === 'shared' ? '#ebe4d6' : 'var(--accent)'} />
          <div className="mt-5 flex items-center justify-between">
            <AvatarStack ids={p.members} size={32} />
            {days != null && <span className={cn('text-sm font-semibold', days < 0 ? 'text-blood-400' : days < 7 ? 'text-gold-400' : 'text-bone-400')}>{days < 0 ? `${Math.abs(days)} days late` : days === 0 ? 'Due today' : `${days} days left`}</span>}
          </div>
        </div>
      </Link>
    </Reveal>
  )
}

export function ProjectModal({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const me = useStore(s => s.currentUser)!
  const users = useStore(s => s.users)
  const add = useStore(s => s.addProject)
  const toast = useUI(s => s.toast)
  const nav = useNavigate()
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [kanji, setKanji] = useState('計')
  const [cover, setCover] = useState<ImgKey>('cologne')
  const [shared, setShared] = useState(false)
  const [deadline, setDeadline] = useState('')
  const [bad, setBad] = useState(false)
  const KANJI = ['計', '夢', '旅', '学', '金', '家', '創', '道', '力', '光', '影', '刃']
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Open a new project" className="w-[min(94vw,760px)]">
      <form className="mt-6 space-y-5" onSubmit={e => {
        e.preventDefault()
        if (!name.trim()) { setBad(true); return }
        const members: UserId[] = shared ? [me, other(me)] : [me]
        const p = add({ name: name.trim(), description: desc, kanji, cover, scope: shared ? 'shared' : 'personal', members, deadline: deadline ? new Date(deadline).toISOString() : undefined })
        toast({ kind: 'success', title: 'Project opened', body: p.name })
        onOpenChange(false); setName(''); setDesc('')
        nav(`/projects/${p.id}`)
      }}>
        <label className="block"><span className="label">Name</span><input autoFocus className="field text-lg" aria-invalid={bad} value={name} onChange={e => { setName(e.target.value); setBad(false) }} placeholder="What are you building?" />{bad && <span className="mt-1 block text-sm font-semibold text-blood-300">Every project needs a name.</span>}</label>
        <label className="block"><span className="label">Description</span><textarea className="field min-h-[90px]" value={desc} onChange={e => setDesc(e.target.value)} /></label>
        <div>
          <span className="label">Cover</span>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {PROJECT_COVERS.map(c => (
              <button type="button" key={c} onClick={() => setCover(c)} aria-label={`Cover ${c}`} className={cn('relative aspect-square overflow-hidden rounded-xl border-2 transition-all', cover === c ? 'border-[color:var(--accent)] scale-[0.96]' : 'border-transparent opacity-70 hover:opacity-100')}>
                <img src={IMG[c]} alt="" className="h-full w-full object-cover grade" />
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="label">Seal</span>
          <div className="flex flex-wrap gap-2">
            {KANJI.map(k => <button type="button" key={k} onClick={() => setKanji(k)} className={cn('t-jp grid h-12 w-12 place-items-center rounded-lg border-2 text-2xl transition-all', kanji === k ? 'border-blood-500 text-blood-300' : 'border-white/10 text-bone-300 hover:border-white/30')}>{k}</button>)}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><span className="label">Members</span>
            <button type="button" onClick={() => setShared(s => !s)} className="flex min-h-[52px] w-full items-center gap-3 rounded-xl border border-white/10 px-3 text-left">
              <Avatar id={me} size={30} />{shared && <Avatar id={other(me)} size={30} />}<span className="font-semibold">{shared ? `You and ${users[other(me)].name}` : 'Just you'}</span><span className="ml-auto text-sm text-bone-400">{shared ? 'Make personal' : 'Share it'}</span>
            </button>
          </div>
          <div><span className="label">Deadline</span><DateField label="Deadline" value={deadline} onChange={setDeadline} placeholder="No deadline" /></div>
        </div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" className="btn btn-ghost" onClick={() => onOpenChange(false)}>Cancel</button><button className="btn btn-primary">Open project</button></div>
      </form>
    </Modal>
  )
}

export default function Projects() {
  const me = useStore(s => s.currentUser)!
  const projects = useStore(s => s.projects).filter(p => p.members.includes(me))
  const [open, setOpen] = useState(false)
  const shared = projects.filter(p => p.scope === 'shared')
  const personal = projects.filter(p => p.scope === 'personal')
  return (
    <div>
      <PageHero variant="split" title="Projects" kanji="計" note="long stories, told one task at a time" img={IMG.library_vault} imgClass="grade-warm">
        <button className="btn btn-primary" onClick={() => setOpen(true)}><Plus size={19} />New project</button>
      </PageHero>
      <div className="mx-auto max-w-[1400px] space-y-20 px-5 pb-10 pt-8 md:px-10">
        <section>
          <SectionTitle title="Shared" kanji="契" note={`${shared.length} written by both hands`} />
          {shared.length === 0
            ? <button onClick={() => setOpen(true)} className="group mt-8 flex w-full items-center gap-5 rounded-[26px] border border-dashed border-white/15 p-6 text-left text-bone-400 transition-all duration-500 hover:border-bone-200/50 hover:text-bone-50 md:p-8">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full border border-current transition-transform duration-700 group-hover:rotate-90"><Plus size={24} /></span>
                <span><span className="t-hand block text-3xl">nothing shared yet</span><span className="block text-base text-bone-400">Start a project and set it to shared so both of you can write in it.</span></span>
              </button>
            : <div className="mt-8 grid gap-6 md:grid-cols-2 xl:grid-cols-3">{shared.map((p, i) => <ProjectCard key={p.id} p={p} i={i} />)}</div>}
        </section>
        <section>
          <SectionTitle title="Personal" kanji="私" note={`${personal.length} of your own`} />
          <div className="mt-8 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {personal.map((p, i) => <ProjectCard key={p.id} p={p} i={i} />)}
            <button onClick={() => setOpen(true)} className="group grid min-h-[380px] place-items-center rounded-[26px] border border-dashed border-white/15 text-bone-400 transition-all duration-500 hover:border-[color:var(--accent)] hover:text-bone-50">
              <span className="flex flex-col items-center gap-3"><span className="grid h-16 w-16 place-items-center rounded-full border border-current transition-transform duration-700 group-hover:rotate-90"><Plus size={28} /></span><span className="t-hand text-3xl">open a new chapter</span></span>
            </button>
          </div>
        </section>
      </div>
      <ProjectModal open={open} onOpenChange={setOpen} />
    </div>
  )
}


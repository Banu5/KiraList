import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { format, formatDistanceToNow } from 'date-fns'
import { Play, Pause, Trash2, Crosshair, Paperclip, Send, Plus, X, FileText, Clock, Bell, Repeat, Tag, CalendarClock } from 'lucide-react'
import { useStore, other } from '@/store/useStore'
import { useUI } from '@/store/useUI'
import { CATEGORIES, PRIORITIES, PRIORITY, STATUSES, STATUS, USERS_META } from '@/lib/constants'
import { fmtMins, trackedMinutes, isOverdue } from '@/lib/tasks'
import { uid } from '@/data/seed'
import { cn } from '@/lib/utils'
import { gsap } from '@/lib/gsap'
import type { Task, UserId } from '@/types'
import { Avatar, InkCheck, PrioritySeal, Sheet } from '@/components/kit'
import { useSeal } from './TaskBits'

const toLocal = (iso?: string) => (iso ? format(new Date(iso), "yyyy-MM-dd'T'HH:mm") : '')
const fromLocal = (v: string) => (v ? new Date(v).toISOString() : undefined)

function Section({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section className="border-t border-white/[0.07] px-6 py-6 md:px-8">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h3 className="t-serif text-2xl font-semibold text-bone-50">{title}</h3>
        {right}
      </div>
      {children}
    </section>
  )
}

function Elapsed({ since }: { since: string }) {
  const [, tick] = useState(0)
  useEffect(() => { const i = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(i) }, [])
  const s = Math.floor((Date.now() - new Date(since).getTime()) / 1000)
  return <span className="tabular font-mono">{String(Math.floor(s / 3600)).padStart(2, '0')}:{String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:{String(s % 60).padStart(2, '0')}</span>
}

function Body({ task }: { task: Task }) {
  const me = useStore(s => s.currentUser)!
  const users = useStore(s => s.users)
  const projects = useStore(s => s.projects)
  const update = useStore(s => s.updateTask)
  const del = useStore(s => s.deleteTask)
  const toggleTracking = useStore(s => s.toggleTracking)
  const addComment = useStore(s => s.addComment)
  const toast = useUI(s => s.toast)
  const seal = useSeal()
  const nav = useNavigate()
  const [, setParams] = useSearchParams()
  const [title, setTitle] = useState(task.title)
  const [comment, setComment] = useState('')
  const [sub, setSub] = useState('')
  const [chk, setChk] = useState('')
  const [tag, setTag] = useState('')
  const [confirmDel, setConfirmDel] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const sealBtn = useRef<HTMLButtonElement>(null)
  const set = (patch: Partial<Task>) => update(task.id, patch)
  const done = task.status === 'done'
  const mins = trackedMinutes(task)

  useEffect(() => setTitle(task.title), [task.id])

  const onFiles = async (files: FileList | null) => {
    if (!files) return
    const list = await Promise.all(Array.from(files).map(f => new Promise<Task['attachments'][number]>(res => {
      const base = { id: uid('at'), name: f.name, size: f.size, type: f.type, addedAt: new Date().toISOString() }
      if (f.type.startsWith('image/') && f.size < 400_000) {
        const r = new FileReader(); r.onload = () => res({ ...base, dataUrl: String(r.result) }); r.readAsDataURL(f)
      } else res(base)
    })))
    set({ attachments: [...task.attachments, ...list] })
    toast({ kind: 'info', title: `${list.length} file${list.length > 1 ? 's' : ''} attached`, body: task.title })
  }

  const toggleAssignee = (u: UserId) => {
    const has = task.assignees.includes(u)
    const next = has ? task.assignees.filter(x => x !== u) : [...task.assignees, u]
    if (!next.length) return
    update(task.id, { assignees: next, scope: next.length > 1 || next[0] !== task.owner ? 'shared' : task.scope })
  }

  return (
    <div className="flex-1 overflow-y-auto overscroll-contain" data-lenis-prevent>
      {/* Header */}
      <div className="relative overflow-hidden px-6 pb-6 pt-16 md:px-8">
        <div className="pointer-events-none absolute inset-0 opacity-60" style={{ background: task.scope === 'shared' ? 'radial-gradient(80% 120% at 0% 0%, rgba(212,22,44,0.25), transparent 60%), radial-gradient(80% 120% at 100% 0%, rgba(196,154,76,0.22), transparent 60%)' : `radial-gradient(90% 130% at 0% 0%, ${USERS_META[task.owner].color}33, transparent 60%)` }} />
        <span className="t-jp pointer-events-none absolute -right-4 -top-6 text-[160px] leading-none text-white/[0.04]">{STATUS[task.status].kanji}</span>
        <div className="relative flex flex-wrap items-center gap-2">
          <span className="chip">{task.scope === 'shared' ? 'Shared task' : `${users[task.owner].name}'s task`}</span>
          {isOverdue(task) && <span className="chip border-blood-500/50 text-blood-300">Overdue</span>}
          {task.trackingSince && <span className="chip border-blood-500/50 text-blood-300"><span className="h-2 w-2 animate-pulse rounded-full bg-blood-400" />Recording time</span>}
        </div>
        <div className="relative mt-4 flex items-start gap-4">
          <div className="pt-2"><InkCheck checked={done} size={36} label={done ? 'Reopen task' : 'Complete task'} onChange={(v, el) => seal(task, v, el)} /></div>
          <textarea
            value={title}
            rows={1}
            onChange={e => setTitle(e.target.value)}
            onBlur={() => title.trim() && title !== task.title && update(task.id, { title: title.trim() }, `renamed a task to "${title.trim()}"`)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); (e.target as HTMLTextAreaElement).blur() } }}
            aria-label="Task title"
            className={cn('t-serif w-full resize-none bg-transparent text-[34px] font-semibold leading-tight outline-none [field-sizing:content] md:text-[40px]', done ? 'text-bone-400 line-through decoration-[color:var(--accent)] decoration-2' : 'text-bone-50')}
          />
        </div>
        <div className="relative mt-6 flex flex-wrap gap-2.5">
          <button ref={sealBtn} className={cn('btn', done ? '' : 'btn-primary')} onClick={() => seal(task, !done, sealBtn.current!)}>
            <span className="t-jp text-lg leading-none">封</span>{done ? 'Reopen' : 'Seal it'}
          </button>
          <button className="btn" onClick={() => toggleTracking(task.id)}>
            {task.trackingSince ? <><Pause size={18} /><Elapsed since={task.trackingSince} /></> : <><Play size={18} />Track time</>}
          </button>
          <button className="btn" onClick={() => nav(`/focus?task=${task.id}`)}><Crosshair size={18} />Focus on this</button>
          <button
            className={cn('btn ml-auto', confirmDel && 'border-blood-500 text-blood-300')}
            onClick={() => {
              if (!confirmDel) { setConfirmDel(true); setTimeout(() => setConfirmDel(false), 3000); return }
              del(task.id); setParams(p => { p.delete('task'); return p }); toast({ kind: 'error', title: 'Page burned', body: `"${task.title}" was removed from the notebook` })
            }}
          >
            <Trash2 size={18} />{confirmDel ? 'Tap again to burn' : 'Delete'}
          </button>
        </div>
      </div>

      {/* Properties */}
      <section className="grid gap-5 border-t border-white/[0.07] px-6 py-6 md:grid-cols-2 md:px-8">
        <div className="md:col-span-2">
          <span className="label">Status</span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {STATUSES.map(s => (
              <button key={s} onClick={() => s === 'done' ? seal(task, true, sealBtn.current!) : set({ status: s, ...(task.status === 'done' ? { completedAt: undefined } : {}) })}
                className={cn('flex min-h-[52px] items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-all duration-300', task.status === s ? 'border-[color:var(--accent)] bg-[color:var(--accent)]/15 text-bone-50' : 'border-white/10 text-bone-300 hover:border-white/25 hover:text-bone-100')}>
                <span className="t-jp text-lg leading-none">{STATUS[s].kanji}</span>{STATUS[s].label}
              </button>
            ))}
          </div>
        </div>
        <div className="md:col-span-2">
          <span className="label">Priority</span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {PRIORITIES.slice().reverse().map(p => (
              <button key={p} onClick={() => set({ priority: p })}
                className={cn('flex min-h-[52px] items-center gap-3 rounded-xl border px-3 transition-all duration-300', task.priority === p ? 'border-white/30 bg-white/[0.06]' : 'border-white/10 hover:border-white/25')}>
                <PrioritySeal p={p} size={30} /><span className="text-left text-sm font-semibold leading-tight" style={{ color: PRIORITY[p].color }}>{PRIORITY[p].label}<span className="block text-xs font-medium text-bone-400">{PRIORITY[p].hint}</span></span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="label">Assigned to</span>
          <div className="flex gap-2">
            {(['banis', 'hex'] as UserId[]).map(u => (
              <button key={u} onClick={() => toggleAssignee(u)} className={cn('flex min-h-[52px] flex-1 items-center gap-3 rounded-xl border px-3 transition-all', task.assignees.includes(u) ? 'border-white/30 bg-white/[0.06]' : 'border-white/10 opacity-60 hover:opacity-100')}>
                <Avatar id={u} size={32} /><span className="font-semibold">{users[u].name}</span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="label">Visibility</span>
          <div className="grid grid-cols-2 gap-2">
            {(['personal', 'shared'] as const).map(s => (
              <button key={s} onClick={() => set({ scope: s, assignees: s === 'shared' ? Array.from(new Set([...task.assignees])) : [task.owner] })}
                className={cn('min-h-[52px] rounded-xl border text-sm font-semibold capitalize transition-all', task.scope === s ? 'border-white/30 bg-white/[0.06] text-bone-50' : 'border-white/10 text-bone-300 hover:border-white/25')}>{s}</button>
            ))}
          </div>
        </div>
        <label><span className="label inline-flex items-center gap-2"><CalendarClock size={16} />Start</span><input type="datetime-local" className="field" value={toLocal(task.startDate)} onChange={e => set({ startDate: fromLocal(e.target.value) })} /></label>
        <label><span className="label inline-flex items-center gap-2"><Clock size={16} />Deadline</span><input type="datetime-local" className="field" value={toLocal(task.dueDate)} onChange={e => set({ dueDate: fromLocal(e.target.value) })} /></label>
        <label><span className="label">Project</span>
          <select className="field" value={task.projectId ?? ''} onChange={e => set({ projectId: e.target.value || undefined })}>
            <option value="">No project</option>
            {projects.filter(p => p.members.includes(me)).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label><span className="label">Category</span>
          <select className="field" value={task.category} onChange={e => set({ category: e.target.value })}>
            {CATEGORIES.map(c => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label><span className="label inline-flex items-center gap-2"><Repeat size={16} />Repeats</span>
          <select className="field" value={task.recurrence} onChange={e => set({ recurrence: e.target.value as Task['recurrence'] })}>
            <option value="none">Does not repeat</option><option value="daily">Every day</option><option value="weekly">Every week</option><option value="monthly">Every month</option>
          </select>
        </label>
        <label><span className="label inline-flex items-center gap-2"><Bell size={16} />Reminder</span>
          <select className="field" value={task.reminder ?? ''} onChange={e => set({ reminder: e.target.value ? Number(e.target.value) : undefined })}>
            <option value="">No reminder</option><option value="10">10 minutes before</option><option value="30">30 minutes before</option><option value="60">1 hour before</option><option value="120">2 hours before</option><option value="1440">1 day before</option>
          </select>
        </label>
        <label><span className="label">Estimate (minutes)</span><input type="number" min={0} step={5} className="field tabular" value={task.estimateMins ?? ''} onChange={e => set({ estimateMins: e.target.value ? Number(e.target.value) : undefined })} /></label>
        <div>
          <span className="label inline-flex items-center gap-2"><Tag size={16} />Tags</span>
          <div className="field flex min-h-[48px] flex-wrap items-center gap-2 py-2">
            {task.tags.map(t => (
              <span key={t} className="chip pr-1">#{t}<button aria-label={`Remove tag ${t}`} className="grid h-6 w-6 place-items-center rounded-full hover:bg-white/10" onClick={() => set({ tags: task.tags.filter(x => x !== t) })}><X size={14} /></button></span>
            ))}
            <input value={tag} onChange={e => setTag(e.target.value)} placeholder="Add tag" className="min-w-[90px] flex-1 bg-transparent outline-none"
              onKeyDown={e => { if ((e.key === 'Enter' || e.key === ',') && tag.trim()) { e.preventDefault(); const t = tag.trim().replace(/^#/, '').toLowerCase(); if (!task.tags.includes(t)) set({ tags: [...task.tags, t] }); setTag('') } }} />
          </div>
        </div>
      </section>

      <Section title="Description">
        <textarea className="field min-h-[130px] resize-y leading-relaxed" placeholder="What does done look like?" value={task.description} onChange={e => set({ description: e.target.value })} />
      </Section>

      <Section title="Subtasks" right={<span className="text-sm text-bone-400 tabular">{task.subtasks.filter(s => s.done).length} of {task.subtasks.length}</span>}>
        <ul className="space-y-1">
          {task.subtasks.map(s => (
            <li key={s.id} className="group flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-white/[0.03]">
              <InkCheck checked={s.done} size={26} label={`Complete subtask ${s.title}`} onChange={v => set({ subtasks: task.subtasks.map(x => x.id === s.id ? { ...x, done: v } : x) })} />
              <span className={cn('flex-1 text-base', s.done && 'text-bone-500 line-through')}>{s.title}</span>
              <button aria-label="Change subtask owner" onClick={() => set({ subtasks: task.subtasks.map(x => x.id === s.id ? { ...x, assignee: x.assignee === 'banis' ? 'hex' : 'banis' } : x) })}>
                <Avatar id={s.assignee ?? task.owner} size={28} />
              </button>
              <button aria-label="Remove subtask" className="grid h-9 w-9 place-items-center rounded-lg text-bone-500 opacity-0 transition-opacity hover:text-blood-300 group-hover:opacity-100" onClick={() => set({ subtasks: task.subtasks.filter(x => x.id !== s.id) })}><X size={16} /></button>
            </li>
          ))}
        </ul>
        <form className="mt-3 flex gap-2" onSubmit={e => { e.preventDefault(); if (!sub.trim()) return; set({ subtasks: [...task.subtasks, { id: uid('s'), title: sub.trim(), done: false, assignee: me }] }); setSub('') }}>
          <input className="field" placeholder="Add a subtask" value={sub} onChange={e => setSub(e.target.value)} />
          <button className="btn btn-icon" aria-label="Add subtask"><Plus size={20} /></button>
        </form>
      </Section>

      <Section title="Checklist" right={<span className="text-sm text-bone-400 tabular">{task.checklist.filter(s => s.done).length} of {task.checklist.length}</span>}>
        <ul className="space-y-1">
          {task.checklist.map(c => (
            <li key={c.id} className="group flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-white/[0.03]">
              <InkCheck checked={c.done} size={26} label={`Check ${c.text}`} onChange={v => set({ checklist: task.checklist.map(x => x.id === c.id ? { ...x, done: v } : x) })} />
              <span className={cn('t-hand flex-1 text-2xl', c.done && 'text-bone-500 line-through')}>{c.text}</span>
              <button aria-label="Remove item" className="grid h-9 w-9 place-items-center rounded-lg text-bone-500 opacity-0 transition-opacity hover:text-blood-300 group-hover:opacity-100" onClick={() => set({ checklist: task.checklist.filter(x => x.id !== c.id) })}><X size={16} /></button>
            </li>
          ))}
        </ul>
        <form className="mt-3 flex gap-2" onSubmit={e => { e.preventDefault(); if (!chk.trim()) return; set({ checklist: [...task.checklist, { id: uid('c'), text: chk.trim(), done: false }] }); setChk('') }}>
          <input className="field" placeholder="Add a checklist item" value={chk} onChange={e => setChk(e.target.value)} />
          <button className="btn btn-icon" aria-label="Add checklist item"><Plus size={20} /></button>
        </form>
      </Section>

      <Section title="Time" right={<span className="t-serif text-3xl text-bone-50 tabular">{fmtMins(mins)}{task.estimateMins ? <span className="text-xl text-bone-400"> / {fmtMins(task.estimateMins)}</span> : null}</span>}>
        {task.timeLogs.length === 0 ? <p className="text-bone-400">No time recorded yet. Press Track time when you begin.</p> : (
          <ul className="space-y-2">
            {task.timeLogs.slice(-5).reverse().map((l, i) => {
              const m = Math.round((new Date(l.end).getTime() - new Date(l.start).getTime()) / 60000)
              return <li key={i} className="flex items-center gap-3 text-base text-bone-300"><Avatar id={l.user} size={26} /><span className="flex-1">{format(new Date(l.start), 'EEE d MMM, HH:mm')}</span><span className="tabular font-semibold text-bone-100">{fmtMins(m)}</span></li>
            })}
          </ul>
        )}
      </Section>

      <Section title="Attachments" right={<button className="btn btn-sm" onClick={() => fileRef.current?.click()}><Paperclip size={16} />Attach</button>}>
        <input ref={fileRef} type="file" multiple className="hidden" onChange={e => onFiles(e.target.files)} />
        <div
          onDragOver={e => { e.preventDefault(); e.currentTarget.dataset.over = '1' }}
          onDragLeave={e => { delete e.currentTarget.dataset.over }}
          onDrop={e => { e.preventDefault(); delete e.currentTarget.dataset.over; onFiles(e.dataTransfer.files) }}
          className="grid gap-3 rounded-2xl border border-dashed border-white/12 p-4 transition-colors data-[over]:border-[color:var(--accent)] data-[over]:bg-white/[0.03] sm:grid-cols-2"
        >
          {task.attachments.map(a => (
            <div key={a.id} className="group relative flex items-center gap-3 rounded-xl bg-white/[0.03] p-2.5">
              {a.dataUrl ? <img src={a.dataUrl} alt="" className="h-14 w-14 rounded-lg object-cover" /> : <span className="grid h-14 w-14 place-items-center rounded-lg bg-white/5"><FileText size={22} /></span>}
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{a.name}</p><p className="text-xs text-bone-400">{(a.size / 1024).toFixed(0)} KB</p></div>
              <button aria-label={`Remove ${a.name}`} className="grid h-9 w-9 place-items-center rounded-lg text-bone-500 hover:text-blood-300" onClick={() => set({ attachments: task.attachments.filter(x => x.id !== a.id) })}><X size={16} /></button>
            </div>
          ))}
          <p className="t-hand col-span-full py-2 text-center text-2xl text-bone-500">Drop files here, or press Attach</p>
        </div>
      </Section>

      <Section title="Comments">
        <ul className="space-y-5">
          {task.comments.map(c => (
            <li key={c.id} className="flex gap-3">
              <Avatar id={c.author} size={36} />
              <div className="min-w-0 flex-1">
                <p className="text-sm"><span className="font-bold text-bone-50">{users[c.author].name}</span><span className="ml-2 text-bone-400">{formatDistanceToNow(new Date(c.at), { addSuffix: true })}</span></p>
                <p className="mt-1 rounded-2xl rounded-tl-sm bg-white/[0.04] px-4 py-3 text-base leading-relaxed text-bone-100">{c.text}</p>
              </div>
            </li>
          ))}
          {task.comments.length === 0 && <p className="text-bone-400">No comments. Say something to {users[other(me)].name}.</p>}
        </ul>
        <form className="mt-5 flex items-end gap-2" onSubmit={e => { e.preventDefault(); if (!comment.trim()) return; addComment(task.id, comment.trim()); setComment('') }}>
          <Avatar id={me} size={40} />
          <textarea rows={1} className="field flex-1 resize-none [field-sizing:content]" placeholder="Write a comment" value={comment} onChange={e => setComment(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); (e.currentTarget.form as HTMLFormElement).requestSubmit() } }} />
          <button className="btn btn-primary btn-icon" aria-label="Send comment"><Send size={18} /></button>
        </form>
      </Section>

      <p className="px-6 pb-10 pt-2 text-sm text-bone-500 md:px-8">
        Written by {users[task.owner].name} {formatDistanceToNow(new Date(task.createdAt), { addSuffix: true })}. Last touched {formatDistanceToNow(new Date(task.updatedAt), { addSuffix: true })}.
        {task.completedAt && ` Sealed ${format(new Date(task.completedAt), 'd MMM, HH:mm')}.`}
      </p>
    </div>
  )
}

export function TaskDrawer() {
  const [params, setParams] = useSearchParams()
  const id = params.get('task')
  const task = useStore(s => s.tasks.find(t => t.id === id))
  const last = useRef<Task | undefined>(undefined)
  if (task) last.current = task
  const close = () => setParams(p => { p.delete('task'); return p }, { preventScrollReset: true })
  useEffect(() => {
    if (task) gsap.fromTo('.k-sheet section', { y: 24, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.05, duration: 0.7, delay: 0.15, ease: 'ink' })
  }, [task?.id])
  const shown = task ?? last.current
  return (
    <Sheet open={!!task} onOpenChange={v => !v && close()} title={shown?.title ?? 'Task'} wide>
      {shown && <Body task={shown} />}
    </Sheet>
  )
}

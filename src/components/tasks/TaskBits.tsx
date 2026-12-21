import { useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MessageSquare, Paperclip, Repeat, Timer, ListChecks, FolderOpen } from 'lucide-react'
import { cn } from '@/lib/utils'
import { gsap, reducedMotion } from '@/lib/gsap'
import { useStore } from '@/store/useStore'
import { useUI } from '@/store/useUI'
import { COMPLETION_LINES, PRIORITY } from '@/lib/constants'
import { dueLabel, isOverdue, isDueToday, trackedMinutes, fmtMins, progressOf } from '@/lib/tasks'
import type { Task } from '@/types'
import { AvatarStack, InkCheck, PrioritySeal, ScopeTag } from '@/components/kit'

export function useOpenTask() {
  const [params, setParams] = useSearchParams()
  return (id: string) => { const p = new URLSearchParams(params); p.set('task', id); setParams(p, { preventScrollReset: true }) }
}

export function useSeal() {
  const complete = useStore(s => s.completeTask)
  const reopen = useStore(s => s.reopenTask)
  const toast = useUI(s => s.toast)
  const burst = useUI(s => s.burst)
  return (task: Task, checked: boolean, el?: HTMLElement) => {
    if (checked) {
      if (el) { const r = el.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2) }
      setTimeout(() => complete(task.id), reducedMotion() ? 0 : 420)
      toast({ kind: 'success', title: COMPLETION_LINES[Math.floor(Math.random() * COMPLETION_LINES.length)], body: task.title })
    } else reopen(task.id)
  }
}

/** Title with an ink strike that is drawn across when the task is sealed. */
export function StrikeTitle({ task, className }: { task: Task; className?: string }) {
  const path = useRef<SVGPathElement>(null)
  const done = task.status === 'done'
  const first = useRef(true)
  useEffect(() => {
    if (!path.current) return
    if (first.current || reducedMotion()) { gsap.set(path.current, { drawSVG: done ? '100%' : '0%' }); first.current = false; return }
    gsap.to(path.current, { drawSVG: done ? '0% 100%' : '0% 0%', duration: done ? 0.55 : 0.3, ease: 'quill' })
  }, [done])
  return (
    <span className={cn('relative inline', className)}>
      <span className={cn('transition-colors duration-500', done ? 'text-bone-500' : 'text-bone-50')}>{task.title}</span>
      <svg className="pointer-events-none absolute left-0 top-1/2 h-3 w-full -translate-y-1/2 overflow-visible" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden>
        <path ref={path} d="M0 6 C 18 3, 34 8, 52 5 S 84 3, 100 6" stroke="var(--accent)" strokeWidth="2.2" fill="none" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
      </svg>
    </span>
  )
}

function Meta({ task }: { task: Task }) {
  const projects = useStore(s => s.projects)
  const project = projects.find(p => p.id === task.projectId)
  const over = isOverdue(task)
  const today = isDueToday(task)
  const mins = trackedMinutes(task)
  const items = task.subtasks.length + task.checklist.length
  const doneItems = task.subtasks.filter(s => s.done).length + task.checklist.filter(s => s.done).length
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-bone-400">
      {task.dueDate && (
        <span className={cn('font-semibold', over ? 'text-blood-400' : today ? 'text-gold-400' : 'text-bone-300')}>
          {over ? 'Overdue · ' : ''}{dueLabel(task.dueDate)}
        </span>
      )}
      {project && <span className="inline-flex items-center gap-1.5"><FolderOpen size={15} />{project.name}</span>}
      {items > 0 && <span className="inline-flex items-center gap-1.5 tabular"><ListChecks size={15} />{doneItems}/{items}</span>}
      {task.comments.length > 0 && <span className="inline-flex items-center gap-1.5 tabular"><MessageSquare size={15} />{task.comments.length}</span>}
      {task.attachments.length > 0 && <span className="inline-flex items-center gap-1.5 tabular"><Paperclip size={15} />{task.attachments.length}</span>}
      {task.recurrence !== 'none' && <span className="inline-flex items-center gap-1.5 capitalize"><Repeat size={15} />{task.recurrence}</span>}
      {(mins > 0 || task.trackingSince) && (
        <span className={cn('inline-flex items-center gap-1.5 tabular', task.trackingSince && 'text-blood-300')}>
          <Timer size={15} className={task.trackingSince ? 'animate-pulse' : ''} />{fmtMins(mins)}
        </span>
      )}
    </div>
  )
}

export function TaskRow({ task, showScope = false }: { task: Task; showScope?: boolean }) {
  const seal = useSeal()
  const open = useOpenTask()
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => open(task.id)}
      onKeyDown={e => { if (e.key === 'Enter') open(task.id) }}
      data-cursor
      className="task-row group relative flex items-start gap-4 rounded-2xl border border-transparent px-4 py-4 transition-[background,border-color,transform] duration-300 hover:border-white/[0.08] hover:bg-white/[0.035] md:px-5"
    >
      <div className="pt-0.5"><InkCheck checked={task.status === 'done'} label={`Complete ${task.title}`} onChange={(v, el) => seal(task, v, el)} /></div>
      <div className="min-w-0 flex-1">
        <p className="text-lg font-semibold leading-snug"><StrikeTitle task={task} /></p>
        <div className="mt-1.5"><Meta task={task} /></div>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        {showScope && <span className="hidden lg:inline-flex"><ScopeTag scope={task.scope} owner={task.owner} /></span>}
        <span className="hidden sm:inline-flex"><AvatarStack ids={task.assignees} size={28} /></span>
        <span className="transition-transform duration-500 ease-[var(--ease-snap)] group-hover:rotate-[8deg] group-hover:scale-110"><PrioritySeal p={task.priority} size={32} /></span>
      </div>
    </div>
  )
}

export function TaskCard({ task, compact = false, className, dragging = false }: { task: Task; compact?: boolean; className?: string; dragging?: boolean }) {
  const seal = useSeal()
  const open = useOpenTask()
  const ref = useRef<HTMLDivElement>(null)
  const prog = progressOf(task)
  const items = task.subtasks.length + task.checklist.length

  const onMove = (e: React.PointerEvent) => {
    if (reducedMotion() || e.pointerType !== 'mouse') return
    const r = ref.current!.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    gsap.to(ref.current, { rotateY: x * 6, rotateX: -y * 6, duration: 0.5, ease: 'power3', transformPerspective: 900 })
    ref.current!.style.setProperty('--gx', `${(x + 0.5) * 100}%`)
    ref.current!.style.setProperty('--gy', `${(y + 0.5) * 100}%`)
  }
  const onLeave = () => gsap.to(ref.current, { rotateY: 0, rotateX: 0, duration: 0.7, ease: 'ink' })

  return (
    <div
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      onClick={() => open(task.id)}
      role="button"
      tabIndex={0}
      onKeyDown={e => { if (e.key === 'Enter') open(task.id) }}
      data-cursor
      className={cn(
        'task-card group relative overflow-hidden rounded-2xl border bg-ink-850 p-4 transition-[border-color,box-shadow] duration-300',
        task.scope === 'shared' ? 'border-bone-200/15' : 'border-white/[0.07]',
        'hover:border-white/20 hover:shadow-[0_30px_60px_-28px_rgba(0,0,0,0.9)]',
        dragging && 'rotate-2 border-[color:var(--accent)] shadow-[0_40px_80px_-20px_rgba(0,0,0,0.95)]',
        className,
      )}
    >
      <div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100" style={{ background: 'radial-gradient(420px circle at var(--gx,50%) var(--gy,50%), color-mix(in oklab, var(--accent) 12%, transparent), transparent 45%)' }} />
      {task.scope === 'shared' && <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px]" style={{ background: 'linear-gradient(90deg,#d4162c,#c49a4c)' }} />}
      <div className="relative flex items-start gap-3">
        <InkCheck checked={task.status === 'done'} size={28} label={`Complete ${task.title}`} onChange={(v, el) => seal(task, v, el)} />
        <div className="min-w-0 flex-1">
          <p className="text-[17px] font-semibold leading-snug"><StrikeTitle task={task} /></p>
          {!compact && task.description && <p className="mt-1.5 line-clamp-2 text-sm text-bone-400">{task.description}</p>}
        </div>
        <PrioritySeal p={task.priority} size={30} />
      </div>
      {!compact && items > 0 && (
        <div className="relative mt-4 h-[5px] overflow-hidden rounded-full bg-white/[0.06]">
          <div className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-700" style={{ width: `${prog * 100}%`, background: 'var(--accent)' }} />
        </div>
      )}
      <div className="relative mt-4 flex items-end justify-between gap-3">
        <Meta task={task} />
        <AvatarStack ids={task.assignees} size={26} />
      </div>
      {task.priority === 'fatal' && task.status !== 'done' && (
        <span className="t-jp pointer-events-none absolute -bottom-6 -right-2 text-[88px] leading-none opacity-[0.06] transition-opacity duration-500 group-hover:opacity-[0.14]" style={{ color: PRIORITY.fatal.color }}>死</span>
      )}
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Crosshair } from 'lucide-react'
import { gsap, reducedMotion } from '@/lib/gsap'
import { categoryName, PRIORITY, IMG } from '@/lib/constants'
import { byPriority, byDue, dueLabel, progressOf, isOverdue } from '@/lib/tasks'
import type { Task } from '@/types'
import { AvatarStack, EmptyState, InkProgress, PriorityTag } from '@/components/kit'
import { useOpenTask, useSeal } from '@/components/tasks/TaskBits'

/** One task at a time, nothing else on the page. Arrow keys move through the queue. */
export function SingleView({ tasks }: { tasks: Task[] }) {
  const queue = tasks.filter(t => t.status !== 'done').sort((a, b) => byPriority(a, b) || byDue(a, b))
  const [i, setI] = useState(0)
  const card = useRef<HTMLDivElement>(null)
  const seal = useSeal()
  const open = useOpenTask()
  const nav = useNavigate()
  const t = queue[Math.min(i, queue.length - 1)]
  const sealBtn = useRef<HTMLButtonElement>(null)

  const go = (dir: 1 | -1) => {
    if (!queue.length) return
    const next = (i + dir + queue.length) % queue.length
    if (reducedMotion()) { setI(next); return }
    gsap.to(card.current, { x: -dir * 120, rotate: -dir * 4, opacity: 0, filter: 'blur(8px)', duration: 0.35, ease: 'power2.in', onComplete: () => {
      setI(next)
      gsap.fromTo(card.current, { x: dir * 140, rotate: dir * 4, opacity: 0, filter: 'blur(8px)' }, { x: 0, rotate: 0, opacity: 1, filter: 'blur(0px)', duration: 0.7, ease: 'ink' })
    } })
  }

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest('input,textarea')) return; if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1) }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })

  if (!t) return <EmptyState title="Every task sealed" body="There is nothing left to focus on in this list. Rest, or write something new." img="feathers_white_a" />

  return (
    <div className="relative overflow-hidden rounded-[32px] border border-white/[0.07]">
      <img src={IMG.book_candle} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" style={{ animation: 'candle 3.6s ease-in-out infinite' }} />
      <div className="absolute inset-0 bg-gradient-to-b from-ink-950/70 via-ink-950/85 to-ink-950" />
      <div className="relative px-5 py-14 md:px-16 md:py-20">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-center justify-between text-bone-400">
            <span className="text-base font-semibold tabular">{Math.min(i, queue.length - 1) + 1} of {queue.length}</span>
            <div className="flex gap-2">
              <button className="btn btn-icon" aria-label="Previous task" onClick={() => go(-1)}><ArrowLeft size={20} /></button>
              <button className="btn btn-icon" aria-label="Next task" onClick={() => go(1)}><ArrowRight size={20} /></button>
            </div>
          </div>
          <div ref={card} className="mt-10">
            <div className="flex items-center gap-3">
              <PriorityTag p={t.priority} className="text-lg" />
              <span className={isOverdue(t) ? 'font-bold text-blood-400' : 'font-semibold text-bone-300'}>{isOverdue(t) ? 'Overdue · ' : ''}{dueLabel(t.dueDate)}</span>
            </div>
            <h2 className="mt-6 text-[clamp(36px,5vw,60px)] font-bold leading-[1.05] tracking-tight text-bone-50 balance">{t.title}</h2>
            {t.description && <p className="mt-6 max-w-2xl text-xl leading-relaxed text-bone-200">{t.description}</p>}
            {(t.subtasks.length + t.checklist.length) > 0 && <div className="mt-8 max-w-md"><p className="mb-2 text-sm font-semibold text-bone-400">{Math.round(progressOf(t) * 100)}% of the steps done</p><InkProgress value={progressOf(t)} /></div>}
            <div className="mt-8 flex items-center gap-3"><AvatarStack ids={t.assignees} size={34} /><span className="text-bone-400">{categoryName(t.category)}{t.tags.length ? ` · #${t.tags.join(' #')}` : ''}</span></div>
            <div className="mt-10 flex flex-wrap gap-3">
              <button ref={sealBtn} className="btn btn-primary" onClick={() => { seal(t, true, sealBtn.current!); setTimeout(() => setI(x => x), 500) }}><span className="t-jp text-lg leading-none">封</span>Seal it</button>
              <button className="btn" onClick={() => nav(`/focus?task=${t.id}`)}><Crosshair size={18} />Start a focus session</button>
              <button className="btn btn-ghost" onClick={() => open(t.id)}>Open details</button>
            </div>
          </div>
          <p className="mt-14 text-lg font-semibold" style={{ color: PRIORITY[t.priority].color }}>Use the arrow keys to move through the queue.</p>
        </div>
      </div>
    </div>
  )
}

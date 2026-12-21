import { useRef, useState } from 'react'
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent, pointerWithin, rectIntersection, type CollisionDetection } from '@dnd-kit/core'
import { Plus } from 'lucide-react'
import { useStore } from '@/store/useStore'
import { useUI } from '@/store/useUI'
import { STATUS, STATUSES } from '@/lib/constants'
import { byPriority } from '@/lib/tasks'
import { cn } from '@/lib/utils'
import { gsap, useGSAP, reducedMotion } from '@/lib/gsap'
import type { Status, Task } from '@/types'
import { TaskCard, useSeal } from '@/components/tasks/TaskBits'

function Draggable({ task }: { task: Task }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id, data: { task } })
  return (
    <div ref={setNodeRef} {...attributes} {...listeners} className={cn('kb-card touch-none transition-opacity duration-200', isDragging && 'opacity-25')}>
      <TaskCard task={task} />
    </div>
  )
}

function Column({ status, tasks, scope }: { status: Status; tasks: Task[]; scope: 'personal' | 'shared' }) {
  const { setNodeRef, isOver } = useDroppable({ id: status })
  const openQuickAdd = useUI(s => s.openQuickAdd)
  const m = STATUS[status]
  return (
    <div className="flex w-[86vw] shrink-0 snap-start flex-col sm:w-[340px] xl:w-auto xl:min-w-0 xl:flex-1">
      <div className="mb-3 flex items-center gap-3 px-1">
        <span className={cn('t-jp grid h-11 w-11 place-items-center rounded-xl border text-xl', status === 'done' ? 'border-[color:var(--accent)] text-[color:var(--accent-soft)]' : 'border-white/15 text-bone-200')} style={{ transform: 'rotate(-4deg)' }}>{m.kanji}</span>
        <div className="min-w-0">
          <p className="text-lg font-bold text-bone-50">{m.label}</p>
          <p className="t-hand -mt-1 text-xl text-bone-400">{m.note}</p>
        </div>
        <span className="ml-auto grid h-9 min-w-9 place-items-center rounded-full bg-white/[0.06] px-2 font-bold tabular text-bone-200">{tasks.length}</span>
      </div>
      <div
        ref={setNodeRef}
        className={cn('kb-col relative flex min-h-[420px] flex-1 flex-col gap-3 rounded-[22px] border p-3 transition-all duration-300', isOver ? 'border-dashed border-[color:var(--accent)] bg-[color:var(--accent)]/[0.06]' : 'border-white/[0.06] bg-ink-900/40')}
      >
        {isOver && <div className="pointer-events-none absolute inset-0 rounded-[22px]" style={{ boxShadow: 'inset 0 0 60px -20px var(--accent)' }} />}
        {tasks.map(t => <Draggable key={t.id} task={t} />)}
        {tasks.length === 0 && <p className="t-hand grid flex-1 place-items-center py-10 text-center text-3xl text-bone-500">{isOver ? 'Let it fall here' : 'empty'}</p>}
        {status !== 'done' && (
          <button onClick={() => openQuickAdd({ scope, status })} className="mt-auto flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-dashed border-white/10 text-base font-semibold text-bone-400 transition-colors hover:border-white/25 hover:text-bone-100">
            <Plus size={18} />Add to {m.label.toLowerCase()}
          </button>
        )}
      </div>
    </div>
  )
}

const collide: CollisionDetection = args => { const p = pointerWithin(args); return p.length ? p : rectIntersection(args) }

export function KanbanView({ tasks, scope = 'personal' }: { tasks: Task[]; scope?: 'personal' | 'shared' }) {
  const update = useStore(s => s.updateTask)
  const seal = useSeal()
  const [active, setActive] = useState<Task | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }), useSensor(KeyboardSensor))
  const last = useRef({ x: 0, y: 0 })

  useGSAP(() => {
    if (reducedMotion()) return
    gsap.from(ref.current!.querySelectorAll('.kb-col'), { y: 50, opacity: 0, stagger: 0.08, duration: 0.9, ease: 'ink' })
    gsap.from(ref.current!.querySelectorAll('.kb-card'), { y: 30, opacity: 0, rotate: () => gsap.utils.random(-3, 3), stagger: 0.03, duration: 0.8, delay: 0.2, ease: 'ink' })
  }, { scope: ref })

  const onStart = (e: DragStartEvent) => {
    setActive((e.active.data.current as { task: Task }).task)
    const move = (ev: PointerEvent) => { last.current = { x: ev.clientX, y: ev.clientY } }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', () => window.removeEventListener('pointermove', move), { once: true })
  }
  const onEnd = (e: DragEndEvent) => {
    const t = active
    setActive(null)
    if (!t || !e.over) return
    const to = e.over.id as Status
    if (to === t.status) return
    if (to === 'done') {
      const fake = { getBoundingClientRect: () => ({ left: last.current.x, top: last.current.y, width: 0, height: 0 }) } as HTMLElement
      seal(t, true, fake)
    } else update(t.id, { status: to, ...(t.status === 'done' ? { completedAt: undefined, completedBy: undefined } : {}) }, `moved "${t.title}" to ${STATUS[to].label}`)
  }

  return (
    <DndContext sensors={sensors} collisionDetection={collide} onDragStart={onStart} onDragEnd={onEnd} onDragCancel={() => setActive(null)}>
      <div ref={ref} className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-6 md:-mx-10 md:px-10 xl:snap-none xl:gap-5 xl:overflow-visible" data-lenis-prevent-touch>
        {STATUSES.map(s => <Column key={s} status={s} scope={scope} tasks={tasks.filter(t => t.status === s).sort(byPriority)} />)}
      </div>
      <DragOverlay dropAnimation={{ duration: 380, easing: 'cubic-bezier(0.22,1,0.36,1)' }}>
        {active && <div className="w-[320px] rotate-[3deg] scale-[1.04]"><TaskCard task={active} dragging /></div>}
      </DragOverlay>
    </DndContext>
  )
}

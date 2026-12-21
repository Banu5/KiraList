import { useState } from 'react'
import { DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent, pointerWithin, rectIntersection, type CollisionDetection } from '@dnd-kit/core'
import { Plus } from 'lucide-react'
import { useStore } from '@/store/useStore'
import { useUI } from '@/store/useUI'
import { STATUS, STATUSES } from '@/lib/constants'
import { byPriority } from '@/lib/tasks'
import { cn } from '@/lib/utils'
import type { Scope, Status, Task, UserId } from '@/types'
import { TaskCard, useSeal } from '@/components/tasks/TaskBits'

function Draggable({ task }: { task: Task }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id, data: { task } })
  return (
    <div ref={setNodeRef} {...attributes} {...listeners} className={cn('touch-manipulation select-none transition-opacity duration-200', isDragging && 'opacity-25')}>
      <TaskCard task={task} />
    </div>
  )
}

type Preset = { scope?: Scope; assignees?: UserId[]; projectId?: string }

function Column({ status, tasks, preset, fill }: { status: Status; tasks: Task[]; preset?: Preset; fill: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: status })
  const openQuickAdd = useUI(s => s.openQuickAdd)
  const m = STATUS[status]
  return (
    <section aria-label={`${m.label}, ${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}`} className={cn('flex w-[86vw] shrink-0 snap-start flex-col sm:w-[340px] xl:w-auto xl:min-w-0 xl:flex-1', fill && 'fit:min-h-0 fit:w-auto fit:min-w-[200px] fit:flex-1')}>
      <div className="mb-3 flex items-center gap-3 px-1">
        <h2 className="text-lg font-bold text-bone-50">{m.label}</h2>
        <span className="grid h-8 min-w-8 place-items-center rounded-full px-2 text-base font-bold tabular" style={status === 'done' ? { background: 'color-mix(in oklab, var(--accent) 20%, transparent)', color: 'var(--accent-soft)' } : { background: 'rgba(235,228,214,0.07)', color: 'var(--color-bone-200)' }}>{tasks.length}</span>
      </div>
      <div
        ref={setNodeRef}
        className={cn('relative flex min-h-[420px] flex-1 flex-col rounded-[22px] border transition-colors duration-200', fill && 'fit:min-h-0', isOver ? 'border-dashed border-[color:var(--accent)] bg-[color:var(--accent)]/[0.06]' : 'border-white/[0.06] bg-ink-900/40')}
      >
        <div className={cn('flex flex-1 flex-col gap-3 p-3', fill && 'min-h-0 fit:overflow-y-auto')} {...(fill ? { 'data-lenis-prevent': true } : {})}>
          {tasks.map(t => <Draggable key={t.id} task={t} />)}
          {tasks.length === 0 && <p className="grid flex-1 place-items-center py-10 text-center text-base font-medium text-bone-500">{isOver ? 'Drop it here' : 'No tasks'}</p>}
        </div>
        {status !== 'done' && (
          <button onClick={() => openQuickAdd({ ...preset, status })} aria-label={`Add a task to ${m.label}`} className="m-3 mt-0 flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl border border-dashed border-white/10 text-base font-semibold text-bone-400 transition-colors hover:border-white/25 hover:text-bone-100">
            <Plus size={18} />Add a task
          </button>
        )}
        {status === 'done' && fill && <p className="m-3 mt-0 grid min-h-[46px] shrink-0 place-items-center text-base text-bone-500">Cards leave after 7 days</p>}
      </div>
    </section>
  )
}

const collide: CollisionDetection = args => { const p = pointerWithin(args); return p.length ? p : rectIntersection(args) }

/** `fill` makes the board exactly as tall as its container on laptops, with each column scrolling on its own. `preset` is what a task added from a column starts with. */
export function KanbanView({ tasks, preset, fill = false }: { tasks: Task[]; preset?: Preset; fill?: boolean }) {
  const update = useStore(s => s.updateTask)
  const seal = useSeal()
  const [active, setActive] = useState<Task | null>(null)
  // on touch a card is picked up with a short hold, so swiping still scrolls
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 8 } }), useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }), useSensor(KeyboardSensor))

  const onStart = (e: DragStartEvent) => setActive((e.active.data.current as { task: Task }).task)
  const onEnd = (e: DragEndEvent) => {
    const t = active
    setActive(null)
    if (!t || !e.over) return
    const to = e.over.id as Status
    if (to === t.status) return
    if (to === 'done') {
      const r = e.active.rect.current.translated ?? e.over.rect
      seal(t, true, { getBoundingClientRect: () => r } as unknown as HTMLElement)
    } else update(t.id, { status: to, ...(t.status === 'done' ? { completedAt: undefined, completedBy: undefined } : {}) }, `moved "${t.title}" to ${STATUS[to].label}`)
  }

  return (
    <DndContext sensors={sensors} collisionDetection={collide} onDragStart={onStart} onDragEnd={onEnd} onDragCancel={() => setActive(null)}>
      <div className={cn('flex gap-4 overflow-x-auto pb-6', !active && 'snap-x snap-mandatory', fill ? '-mx-4 scroll-px-4 px-4 md:-mx-8 md:scroll-px-8 md:px-8 fit:mx-0 fit:h-full fit:snap-none fit:gap-3 fit:px-0 fit:pb-0 xl:gap-4' : '-mx-5 scroll-px-5 px-5 md:-mx-10 md:scroll-px-10 md:px-10 xl:snap-none xl:gap-5 xl:overflow-visible')} data-lenis-prevent-touch>
        {STATUSES.map(s => <Column key={s} status={s} preset={preset} fill={fill} tasks={tasks.filter(t => t.status === s).sort(byPriority)} />)}
      </div>
      <DragOverlay dropAnimation={{ duration: 220, easing: 'cubic-bezier(0.22,1,0.36,1)' }}>
        {active && <div className="rotate-[2deg]"><TaskCard task={active} dragging /></div>}
      </DragOverlay>
    </DndContext>
  )
}

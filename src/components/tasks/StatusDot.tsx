import { STATUS } from '@/lib/constants'
import { isOverdue } from '@/lib/tasks'
import { cn } from '@/lib/utils'
import type { Status, Task } from '@/types'

export type Signal = Status | 'late'

/** One color per status. The blink itself is the same for all of them, see .st-blink in index.css. */
export const SIGNAL: Record<Signal, { label: string; color: string }> = {
  todo: { label: STATUS.todo.label, color: '#d8cfbd' },
  doing: { label: STATUS.doing.label, color: '#f0a93c' },
  review: { label: STATUS.review.label, color: '#6fb1f2' },
  late: { label: 'Late', color: '#ff4d5e' },
  done: { label: STATUS.done.label, color: '#5ecb8b' },
}
export const SIGNALS: Signal[] = ['todo', 'doing', 'review', 'late', 'done']

export const signalOf = (t: Task): Signal => (isOverdue(t) ? 'late' : t.status)

/** Every blink counts from the same moment, so all tasks go bright and dim together no matter when they appeared. */
const inStep = (el: Element | null) => el?.getAnimations?.().forEach(a => { a.startTime = 0 })

/** Something that blinks in step with the rest of the calendar. */
export function Blink({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <span ref={inStep} onAnimationStart={e => inStep(e.currentTarget)} aria-hidden className={cn('st-blink', className)} style={style} />
}

export function StatusDot({ s, blink = false, className }: { s: Signal; blink?: boolean; className?: string }) {
  const style = { color: SIGNAL[s].color }
  return blink ? <Blink className={cn('st-dot', className)} style={style} /> : <span aria-hidden className={cn('st-dot', className)} style={style} />
}

export function StatusLegend({ className }: { className?: string }) {
  return (
    <ul className={cn('flex flex-wrap items-center gap-x-6 gap-y-2 text-bone-300', className)} aria-label="What the colors mean">
      {SIGNALS.map(s => <li key={s} className="inline-flex items-center gap-2.5"><StatusDot s={s} />{SIGNAL[s].label}</li>)}
    </ul>
  )
}

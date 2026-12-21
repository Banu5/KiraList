import { useState, type CSSProperties } from 'react'
import { Check } from 'lucide-react'
import { STATUS } from '@/lib/constants'
import { isOverdue } from '@/lib/tasks'
import { cn } from '@/lib/utils'
import type { Status, Task } from '@/types'

export type Signal = Status | 'late'

/** One color and one blink rhythm per status. `ms` is a full cycle, all well under three flashes a second. */
export const SIGNAL: Record<Signal, { label: string; color: string; ms: number }> = {
  todo: { label: STATUS.todo.label, color: '#d8cfbd', ms: 3200 },
  doing: { label: STATUS.doing.label, color: '#f0a93c', ms: 1500 },
  review: { label: STATUS.review.label, color: '#6fb1f2', ms: 2800 },
  late: { label: 'Late', color: '#ff4d5e', ms: 900 },
  done: { label: STATUS.done.label, color: '#8a8478', ms: 0 },
}
export const SIGNALS: Signal[] = ['todo', 'doing', 'review', 'late', 'done']

export const signalOf = (t: Task): Signal => (isOverdue(t) ? 'late' : t.status)

export function StatusDot({ s, className }: { s: Signal; className?: string }) {
  const m = SIGNAL[s]
  // every dot reads the same clock, so tasks that share a status blink together instead of twinkling at random
  const [now] = useState(() => performance.now())
  if (s === 'done') return <Check size={14} strokeWidth={3} aria-hidden className={cn('shrink-0', className)} style={{ color: m.color }} />
  const style: CSSProperties = { color: m.color, animationDuration: `${m.ms}ms`, animationDelay: `${-Math.round(now % m.ms)}ms` }
  return <span key={s} aria-hidden className={cn('st-dot', `st-${s}`, className)} style={style} />
}

export function StatusLegend({ className }: { className?: string }) {
  return (
    <ul className={cn('flex flex-wrap items-center gap-x-6 gap-y-2 text-bone-300', className)} aria-label="What the blinking dots mean">
      {SIGNALS.map(s => <li key={s} className="inline-flex items-center gap-2.5"><StatusDot s={s} />{SIGNAL[s].label}</li>)}
    </ul>
  )
}

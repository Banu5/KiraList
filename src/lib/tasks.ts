import { differenceInCalendarDays, endOfWeek, format, isPast, isSameDay, isToday, isTomorrow, isYesterday, startOfDay } from 'date-fns'
import type { Task, UserId, Status } from '@/types'
import { PRIORITY } from './constants'

export const isOverdue = (t: Task) => t.status !== 'done' && !!t.dueDate && isPast(new Date(t.dueDate)) && !isToday(new Date(t.dueDate))
export const isDueToday = (t: Task) => !!t.dueDate && isToday(new Date(t.dueDate))

export function dueLabel(iso?: string) {
  if (!iso) return 'No date'
  const d = new Date(iso)
  const time = format(d, 'HH:mm') === '00:00' ? '' : ` · ${format(d, 'HH:mm')}`
  if (isToday(d)) return `Today${time}`
  if (isTomorrow(d)) return `Tomorrow${time}`
  if (isYesterday(d)) return `Yesterday${time}`
  const diff = differenceInCalendarDays(d, new Date())
  if (diff < 0) return `${Math.abs(diff)} days ago`
  if (diff < 7) return `${format(d, 'EEEE')}${time}`
  return format(d, 'd MMM')
}

/** What someone has to do: their personal tasks plus anything assigned to them */
export const mine = (tasks: Task[], u: UserId) => tasks.filter(t => (t.scope === 'personal' && t.owner === u) || (t.scope === 'shared' && t.assignees.includes(u)))
/** What someone can see: every shared task, whoever it is assigned to, and their own personal ones */
export const visibleTo = (tasks: Task[], u: UserId) => tasks.filter(t => t.scope === 'shared' || t.owner === u)
export const sharedOnly = (tasks: Task[]) => tasks.filter(t => t.scope === 'shared')

/** The choices on every page that shows tasks of both people */
export type Whose = 'all' | 'mine' | 'theirs' | 'personal'
export const whose = (tasks: Task[], me: UserId, w: Whose) => {
  const seen = visibleTo(tasks, me)
  if (w === 'mine') return seen.filter(t => t.assignees.includes(me))
  if (w === 'theirs') return seen.filter(t => t.assignees.some(a => a !== me))
  if (w === 'personal') return seen.filter(t => t.scope === 'personal')
  return seen
}

export const byPriority = (a: Task, b: Task) => PRIORITY[b.priority].rank - PRIORITY[a.priority].rank
export const byDue = (a: Task, b: Task) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999')

export function groupByDue(tasks: Task[]) {
  const today = startOfDay(new Date())
  const weekEnd = endOfWeek(today, { weekStartsOn: 1 })
  const groups: Record<string, Task[]> = { Overdue: [], Today: [], 'This week': [], Later: [], 'No date': [], Done: [] }
  for (const t of tasks) {
    if (t.status === 'done') { groups.Done.push(t); continue }
    if (!t.dueDate) { groups['No date'].push(t); continue }
    const d = new Date(t.dueDate)
    if (isOverdue(t)) groups.Overdue.push(t)
    else if (isSameDay(d, today)) groups.Today.push(t)
    else if (d <= weekEnd) groups['This week'].push(t)
    else groups.Later.push(t)
  }
  return groups
}

export const trackedMinutes = (t: Task, user?: UserId) => {
  let ms = t.timeLogs.filter(l => !user || l.user === user).reduce((acc, l) => acc + (new Date(l.end).getTime() - new Date(l.start).getTime()), 0)
  if (t.trackingSince && (!user || t.trackingUser === user)) ms += Date.now() - new Date(t.trackingSince).getTime()
  return Math.round(ms / 60000)
}

export const fmtMins = (m: number) => {
  if (m < 60) return `${m}m`
  const h = Math.floor(m / 60)
  const r = m % 60
  return r ? `${h}h ${r}m` : `${h}h`
}

export const progressOf = (t: Task) => {
  const items = [...t.subtasks, ...t.checklist]
  if (!items.length) return t.status === 'done' ? 1 : 0
  return items.filter(i => i.done).length / items.length
}

export const statusOrder: Status[] = ['todo', 'doing', 'review', 'done']

export const greeting = (d = new Date()) => {
  const h = d.getHours()
  if (h < 5) return 'Still awake'
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  if (h < 21) return 'Good evening'
  return 'Good night'
}

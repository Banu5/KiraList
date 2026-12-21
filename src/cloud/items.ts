import type { Achievement, Activity, CalEvent, FocusSession, Goal, Notice, Project, Task, UserId } from '@/types'

/** Everything in the notebook that travels between devices. */
export interface Pages {
  tasks: Task[]
  events: CalEvent[]
  projects: Project[]
  goals: Goal[]
  focus: FocusSession[]
  activity: Activity[]
  notices: Notice[]
  achievements: Achievement[]
}
export type Kind = 'task' | 'event' | 'project' | 'goal' | 'focus' | 'activity' | 'notice' | 'achievement'
export type Item = Pages[keyof Pages][number]

interface Def { key: keyof Pages; seat: (x: any) => UserId; shared: (x: any) => boolean; order: (a: any, b: any) => number }
const newest = (f: string) => (a: any, b: any) => String(b[f]).localeCompare(String(a[f]))
const oldest = (f: string) => (a: any, b: any) => String(a[f]).localeCompare(String(b[f]))
const byScope = (x: { scope: string }) => x.scope === 'shared'

/** Who each kind belongs to and whether the partner sees it. Focus minutes are shared because the charts compare the two of you. */
export const KINDS: Record<Kind, Def> = {
  task: { key: 'tasks', seat: x => x.owner, shared: byScope, order: newest('createdAt') },
  event: { key: 'events', seat: x => x.owner, shared: byScope, order: oldest('start') },
  project: { key: 'projects', seat: x => x.owner, shared: byScope, order: newest('createdAt') },
  goal: { key: 'goals', seat: x => x.owner, shared: byScope, order: newest('createdAt') },
  focus: { key: 'focus', seat: x => x.user, shared: () => true, order: oldest('startedAt') },
  activity: { key: 'activity', seat: x => x.user, shared: byScope, order: newest('at') },
  notice: { key: 'notices', seat: x => x.to, shared: () => false, order: newest('at') },
  achievement: { key: 'achievements', seat: x => x.user, shared: () => false, order: oldest('at') },
}
export const ALL_KINDS = Object.keys(KINDS) as Kind[]
export const PAGE_KEYS = ALL_KINDS.map(k => KINDS[k].key)

export const blankPages = (): Pages => ({ tasks: [], events: [], projects: [], goals: [], focus: [], activity: [], notices: [], achievements: [] })

export function indexOf(p: Pages) {
  const m = new Map<string, { kind: Kind; item: Item }>()
  for (const kind of ALL_KINDS) for (const item of p[KINDS[kind].key]) m.set(item.id, { kind, item })
  return m
}

const PERSON = new Set(['owner', 'assignees', 'members', 'user', 'to', 'completedBy', 'trackingUser', 'author', 'assignee'])
/** Moves items to the other seat. Only fields that hold a person change, so a task titled "hex" keeps its name. */
export function swapSeats<T>(v: T, person = false): T {
  if (typeof v === 'string') return (person && v === 'banis' ? 'hex' : person && v === 'hex' ? 'banis' : v) as T
  if (Array.isArray(v)) return v.map(x => swapSeats(x, person)) as T
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, swapSeats(x, PERSON.has(k))])) as T
  return v
}

/** One person's pages out of a notebook kept on a device: what is theirs, plus what was shared, seated where they sit now. */
export function pagesFor(p: Partial<Pages>, from: UserId, to: UserId): Pages {
  const out = blankPages()
  for (const kind of ALL_KINDS) {
    const d = KINDS[kind]
    const kept = ((p[d.key] ?? []) as Item[]).filter(x => x && typeof x.id === 'string' && (d.seat(x) === from || (kind !== 'focus' && d.shared(x))))
    ;(out[d.key] as Item[]) = from === to ? kept : kept.map(x => swapSeats(x))
  }
  return out
}

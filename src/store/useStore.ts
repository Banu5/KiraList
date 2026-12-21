import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { addDays, addMonths, addWeeks, isSameDay, startOfDay, subDays } from 'date-fns'
import type { Achievement, Activity, ActivityType, CalEvent, FocusSession, Goal, Notice, NoticeType, Prefs, Project, Scope, Task, User, UserId } from '@/types'
import { emptyData, uid } from '@/data/seed'
import { deviceStorage } from '@/cloud/gate'
import { useUI } from './useUI'

/** 'banis' and 'hex' are the two seats of a notebook. Banis and Hex sit there by default; with accounts, names come from profiles. */
export const other = (u: UserId): UserId => (u === 'banis' ? 'hex' : 'banis')

interface State {
  currentUser: UserId | null
  users: Record<UserId, User>
  tasks: Task[]
  events: CalEvent[]
  projects: Project[]
  goals: Goal[]
  focus: FocusSession[]
  activity: Activity[]
  notices: Notice[]
  achievements: Achievement[]
  prefs: Prefs

  login: (u: UserId) => void
  logout: () => void
  updateUser: (u: UserId, patch: Partial<User>) => void
  setPrefs: (p: Partial<Prefs>) => void

  addTask: (p: Partial<Task> & { title: string }) => Task
  updateTask: (id: string, patch: Partial<Task>, log?: string) => void
  completeTask: (id: string) => void
  reopenTask: (id: string) => void
  deleteTask: (id: string) => void
  toggleTracking: (id: string) => void
  addComment: (id: string, text: string) => void
  linkTasks: (a: string, b: string) => void
  unlinkTasks: (a: string, b: string) => void

  addEvent: (e: Omit<CalEvent, 'id' | 'owner'> & { owner?: UserId }) => CalEvent
  updateEvent: (id: string, patch: Partial<CalEvent>) => void
  deleteEvent: (id: string) => void

  addProject: (p: Partial<Project> & { name: string }) => Project
  updateProject: (id: string, patch: Partial<Project>) => void
  toggleMilestone: (pid: string, mid: string) => void
  addMilestone: (pid: string, title: string, date: string) => void
  deleteProject: (id: string) => void

  addGoal: (g: Partial<Goal> & { title: string }) => Goal
  setGoalProgress: (id: string, value: number) => void
  deleteGoal: (id: string) => void

  addFocus: (s: Omit<FocusSession, 'id' | 'user'>) => void

  pushNotice: (to: UserId, type: NoticeType, title: string, body: string, link?: string) => void
  readNotice: (id: string) => void
  readAll: () => void
  clearNotices: () => void

  resetData: () => void
  importData: (d: Partial<Pick<State, 'users' | 'tasks' | 'events' | 'projects' | 'goals' | 'focus' | 'activity' | 'notices' | 'achievements' | 'prefs'>>) => void
}

const now = () => new Date().toISOString()

const nextDue = (iso: string | undefined, r: Task['recurrence']) => {
  if (!iso) return undefined
  const d = new Date(iso)
  if (r === 'daily') return addDays(d, 1).toISOString()
  if (r === 'weekly') return addWeeks(d, 1).toISOString()
  if (r === 'monthly') return addMonths(d, 1).toISOString()
  return undefined
}

export const useStore = create<State>()(
  persist(
    (set, get) => {
      const me = () => get().currentUser ?? 'banis'
      const log = (type: ActivityType, text: string, scope: Scope, ref?: string, user?: UserId) =>
        set(s => ({ activity: [{ id: uid('a'), user: user ?? me(), type, text, at: now(), scope, ref }, ...s.activity].slice(0, 400) }))

      const grant = (user: UserId, key: string) => {
        if (get().achievements.some(a => a.user === user && a.key === key)) return
        set(s => ({ achievements: [...s.achievements, { id: uid('ac'), user, key, at: now() }] }))
        log('achievement', `unlocked an achievement`, 'personal', key, user)
        if (user === me()) useUI.getState().revealAchievement(key)
      }

      const checkAchievements = (task: Task) => {
        const u = me()
        const done = get().tasks.filter(t => t.status === 'done' && t.completedBy === u)
        if (done.length >= 1) grant(u, 'first_seal')
        if (done.length >= 10) grant(u, 'ten_seals')
        if (done.length >= 50) grant(u, 'fifty_seals')
        if (task.priority === 'fatal') grant(u, 'fatal_seal')
        if (task.scope === 'shared') grant(u, 'shared_pact')
        if (new Date().getHours() < 9) grant(u, 'early_hand')
        const days = [0, 1, 2].map(i => subDays(startOfDay(new Date()), i))
        if (days.every(d => done.some(t => isSameDay(new Date(t.completedAt!), d)))) grant(u, 'streak_3')
      }

      return {
        currentUser: null,
        ...emptyData(),
        prefs: { motion: 'full', cursor: true, sound: false, weekStartsOn: 1 },

        login: u => set({ currentUser: u }),
        logout: () => set({ currentUser: null }),
        updateUser: (u, patch) => set(s => ({ users: { ...s.users, [u]: { ...s.users[u], ...patch } } })),
        setPrefs: p => set(s => ({ prefs: { ...s.prefs, ...p } })),

        addTask: p => {
          const u = me()
          const scope = p.scope ?? 'shared'
          const task: Task = {
            id: uid('t'), description: '', priority: 'medium', status: 'todo', owner: u,
            assignees: p.assignees ?? [u], scope, category: 'Personal', tags: [], recurrence: 'none',
            subtasks: [], checklist: [], comments: [], attachments: [], timeLogs: [], trackingSince: null, trackingUser: null,
            createdAt: now(), updatedAt: now(), links: [], ...p,
          }
          set(s => ({ tasks: [task, ...s.tasks] }))
          log('task.created', `wrote "${task.title}"`, scope, task.id)
          const o = other(u)
          if (task.assignees.includes(o)) {
            get().pushNotice(o, 'assigned', `${get().users[u].name} assigned you a task`, task.title, `/shared?task=${task.id}`)
          }
          return task
        },

        updateTask: (id, patch, msg) => {
          const before = get().tasks.find(t => t.id === id)
          set(s => ({ tasks: s.tasks.map(t => (t.id === id ? { ...t, ...patch, updatedAt: now() } : t)) }))
          if (!before) return
          const u = me(); const o = other(u)
          const scope = patch.scope ?? before.scope
          if (patch.assignees && !before.assignees.includes(o) && patch.assignees.includes(o)) {
            get().pushNotice(o, 'assigned', `${get().users[u].name} assigned you a task`, before.title, `/shared?task=${id}`)
            log('task.assigned', `assigned "${before.title}" to ${get().users[o].name}`, scope, id)
          } else if (msg) log('task.updated', msg, scope, id)
        },

        completeTask: id => {
          const t = get().tasks.find(x => x.id === id)
          if (!t || t.status === 'done') return
          const u = me()
          const stamp = now()
          const timeLogs = t.trackingSince ? [...t.timeLogs, { start: t.trackingSince, end: stamp, user: t.trackingUser ?? u }] : t.timeLogs
          set(s => ({ tasks: s.tasks.map(x => (x.id === id ? { ...x, status: 'done', completedAt: stamp, completedBy: u, updatedAt: stamp, trackingSince: null, trackingUser: null, timeLogs } : x)) }))
          log('task.completed', `sealed "${t.title}"`, t.scope, id)
          const o = other(u)
          if (t.scope === 'shared' || t.assignees.includes(o) || t.owner === o) {
            get().pushNotice(o, 'completed', `${get().users[u].name} completed a task`, t.title, `/shared?task=${id}`)
          }
          if (t.recurrence !== 'none') {
            const due = nextDue(t.dueDate ?? stamp, t.recurrence)
            const start = t.startDate ? nextDue(t.startDate, t.recurrence) : undefined
            const copy: Task = { ...t, id: uid('t'), status: 'todo', completedAt: undefined, completedBy: undefined, dueDate: due, startDate: start, comments: [], timeLogs: [], createdAt: stamp, updatedAt: stamp, subtasks: t.subtasks.map(s => ({ ...s, done: false })), checklist: t.checklist.map(c => ({ ...c, done: false })), board: undefined, links: [] }
            set(s => ({ tasks: [copy, ...s.tasks] }))
          }
          checkAchievements(t)
        },

        reopenTask: id => {
          const t = get().tasks.find(x => x.id === id)
          if (!t) return
          set(s => ({ tasks: s.tasks.map(x => (x.id === id ? { ...x, status: 'todo', completedAt: undefined, completedBy: undefined, updatedAt: now() } : x)) }))
          log('task.reopened', `reopened "${t.title}"`, t.scope, id)
        },

        deleteTask: id => set(s => ({ tasks: s.tasks.filter(t => t.id !== id).map(t => ({ ...t, links: t.links.filter(l => l !== id) })) })),

        toggleTracking: id => {
          const t = get().tasks.find(x => x.id === id)
          if (!t) return
          const u = me()
          if (t.trackingSince) {
            const entry = { start: t.trackingSince, end: now(), user: t.trackingUser ?? u }
            set(s => ({ tasks: s.tasks.map(x => (x.id === id ? { ...x, trackingSince: null, trackingUser: null, timeLogs: [...x.timeLogs, entry] } : x)) }))
          } else {
            // stop any other running timer of mine
            set(s => ({
              tasks: s.tasks.map(x => {
                if (x.id === id) return { ...x, trackingSince: now(), trackingUser: u, status: x.status === 'todo' ? 'doing' : x.status }
                if (x.trackingSince && x.trackingUser === u) return { ...x, trackingSince: null, trackingUser: null, timeLogs: [...x.timeLogs, { start: x.trackingSince, end: now(), user: u }] }
                return x
              }),
            }))
          }
        },

        addComment: (id, text) => {
          const t = get().tasks.find(x => x.id === id)
          if (!t) return
          const u = me()
          set(s => ({ tasks: s.tasks.map(x => (x.id === id ? { ...x, comments: [...x.comments, { id: uid('cm'), author: u, text, at: now() }], updatedAt: now() } : x)) }))
          log('task.commented', `commented on "${t.title}"`, t.scope, id)
          const o = other(u)
          if (t.scope === 'shared' || t.assignees.includes(o)) get().pushNotice(o, 'comment', `${get().users[u].name} left a comment`, text, `/shared?task=${id}`)
        },

        linkTasks: (a, b) => {
          if (a === b) return
          set(s => ({ tasks: s.tasks.map(t => (t.id === a && !t.links.includes(b) ? { ...t, links: [...t.links, b] } : t)) }))
        },
        unlinkTasks: (a, b) => set(s => ({ tasks: s.tasks.map(t => (t.id === a ? { ...t, links: t.links.filter(l => l !== b) } : t.id === b ? { ...t, links: t.links.filter(l => l !== a) } : t)) })),

        addEvent: e => {
          const ev: CalEvent = { id: uid('e'), owner: me(), ...e }
          set(s => ({ events: [...s.events, ev] }))
          log('event.created', `scheduled "${ev.title}"`, ev.scope, ev.id)
          if (ev.scope === 'shared') get().pushNotice(other(me()), 'reminder', `${get().users[me()].name} added a shared event`, ev.title, '/calendar')
          return ev
        },
        updateEvent: (id, patch) => set(s => ({ events: s.events.map(e => (e.id === id ? { ...e, ...patch } : e)) })),
        deleteEvent: id => set(s => ({ events: s.events.filter(e => e.id !== id) })),

        addProject: p => {
          const pr: Project = { id: uid('p'), description: '', cover: 'cologne', kanji: '計', members: [me()], scope: 'personal', owner: me(), milestones: [], createdAt: now(), ...p }
          set(s => ({ projects: [pr, ...s.projects] }))
          log('project.created', `opened the project "${pr.name}"`, pr.scope, pr.id)
          if (pr.members.includes(other(me()))) get().pushNotice(other(me()), 'project', 'New shared project', pr.name, `/projects/${pr.id}`)
          return pr
        },
        updateProject: (id, patch) => set(s => ({ projects: s.projects.map(p => (p.id === id ? { ...p, ...patch } : p)) })),
        toggleMilestone: (pid, mid) => {
          const p = get().projects.find(x => x.id === pid)
          const m = p?.milestones.find(x => x.id === mid)
          if (!p || !m) return
          set(s => ({ projects: s.projects.map(x => (x.id === pid ? { ...x, milestones: x.milestones.map(y => (y.id === mid ? { ...y, done: !y.done } : y)) } : x)) }))
          if (!m.done) {
            log('milestone.done', `reached "${m.title}" in ${p.name}`, p.scope, pid)
            if (p.members.includes(other(me()))) get().pushNotice(other(me()), 'project', 'Project update', `${p.name} reached "${m.title}"`, `/projects/${pid}`)
          }
        },
        addMilestone: (pid, title, date) => set(s => ({ projects: s.projects.map(x => (x.id === pid ? { ...x, milestones: [...x.milestones, { id: uid('m'), title, date, done: false }].sort((a, b) => a.date.localeCompare(b.date)) } : x)) })),
        deleteProject: id => set(s => ({ projects: s.projects.filter(p => p.id !== id), tasks: s.tasks.map(t => (t.projectId === id ? { ...t, projectId: undefined } : t)) })),

        addGoal: g => {
          const goal: Goal = { id: uid('g'), description: '', horizon: 'weekly', owner: me(), scope: 'personal', target: 1, progress: 0, unit: 'times', createdAt: now(), history: [], ...g }
          set(s => ({ goals: [goal, ...s.goals] }))
          log('goal.created', `made a promise: "${goal.title}"`, goal.scope, goal.id)
          return goal
        },
        setGoalProgress: (id, value) => {
          const g = get().goals.find(x => x.id === id)
          if (!g) return
          const v = Math.max(0, Math.min(g.target, value))
          const completing = v >= g.target && !g.completedAt
          set(s => ({ goals: s.goals.map(x => (x.id === id ? { ...x, progress: v, completedAt: completing ? now() : v < x.target ? undefined : x.completedAt, history: [...x.history, { at: now(), value: v }] } : x)) }))
          if (completing) {
            log('goal.completed', `kept the promise "${g.title}"`, g.scope, id)
            if (g.scope === 'shared') get().pushNotice(other(me()), 'goal', 'Shared goal complete', g.title, '/goals')
            grant(me(), 'goal_keeper')
          }
        },
        deleteGoal: id => set(s => ({ goals: s.goals.filter(g => g.id !== id) })),

        addFocus: f => {
          const u = me()
          set(s => ({ focus: [...s.focus, { id: uid('f'), user: u, ...f }] }))
          if (f.kind === 'focus' && f.completed) {
            log('focus.completed', `finished a ${f.minutes} minute focus session`, 'personal')
            const today = get().focus.filter(x => x.user === u && x.kind === 'focus' && x.completed && isSameDay(new Date(x.startedAt), new Date()))
            if (today.length >= 4) grant(u, 'deep_focus')
          }
        },

        pushNotice: (to, type, title, body, link) => {
          const n: Notice = { id: uid('n'), to, type, title, body, at: now(), read: false, link }
          set(s => ({ notices: [n, ...s.notices].slice(0, 200) }))
          if (to === get().currentUser) useUI.getState().toast({ kind: type, title, body, link })
        },
        readNotice: id => set(s => ({ notices: s.notices.map(n => (n.id === id ? { ...n, read: true } : n)) })),
        readAll: () => set(s => ({ notices: s.notices.map(n => (n.to === get().currentUser ? { ...n, read: true } : n)) })),
        clearNotices: () => set(s => ({ notices: s.notices.filter(n => n.to !== get().currentUser) })),

        resetData: () => set({ ...emptyData(), currentUser: get().currentUser }),
        importData: d => set(s => {
          const keys = ['users', 'tasks', 'events', 'projects', 'goals', 'focus', 'activity', 'notices', 'achievements', 'prefs'] as const
          const next: Partial<State> = {}
          keys.forEach(k => { if (d[k] !== undefined) (next as Record<string, unknown>)[k] = k === 'prefs' ? { ...s.prefs, ...d.prefs } : d[k] })
          return next
        }),
      }
    },
    {
      name: 'kiralist.v1',
      version: 3,
      storage: createJSONStorage(() => deviceStorage),
      // v1 shipped with sample data; v2 starts every notebook blank; v3 gives Banis the L and Hex the N
      migrate: (persisted, version) => {
        const p = (persisted ?? {}) as Partial<State>
        if (version < 2) return { ...p, ...emptyData(), currentUser: null } as State
        if (version < 3 && p.users) {
          p.users = {
            banis: { ...p.users.banis, portrait: 'L', sigil: 'L' },
            hex: { ...p.users.hex, portrait: 'N', sigil: 'N' },
          }
        }
        return p as State
      },
    },
  ),
)

export const useMe = () => {
  const id = useStore(s => s.currentUser) ?? 'banis'
  const user = useStore(s => s.users[id])
  return user
}

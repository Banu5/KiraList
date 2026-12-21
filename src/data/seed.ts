import type { User, UserId } from '@/types'

export const uid = (p = 'id') => `${p}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`

/** The two people who share the notebook. Everything else starts blank. */
export const freshUsers = (): Record<UserId, User> => ({
  banis: { id: 'banis', name: 'Banis', motto: '', sigil: 'N', portrait: 'N', accent: '#d4162c', focusMinutes: 25, breakMinutes: 5, dailyFocusTarget: 120 },
  hex: { id: 'hex', name: 'Hex', motto: '', sigil: 'L', portrait: 'L', accent: '#c49a4c', focusMinutes: 25, breakMinutes: 5, dailyFocusTarget: 120 },
})

/** A clean notebook: no tasks, events, projects, goals or history. */
export const emptyData = () => ({
  users: freshUsers(),
  tasks: [],
  events: [],
  projects: [],
  goals: [],
  focus: [],
  activity: [],
  notices: [],
  achievements: [],
})

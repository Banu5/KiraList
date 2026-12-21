export type UserId = 'banis' | 'hex'
export type Scope = 'personal' | 'shared'
export type Priority = 'low' | 'medium' | 'high' | 'fatal'
export type Status = 'todo' | 'doing' | 'review' | 'done'
export type Recurrence = 'none' | 'daily' | 'weekly' | 'monthly'
export type Horizon = 'daily' | 'weekly' | 'monthly' | 'long'

export interface User {
  id: UserId
  name: string
  motto: string
  sigil: string
  portrait?: 'L' | 'N'
  accent: string
  avatar?: string
  focusMinutes: number
  breakMinutes: number
  dailyFocusTarget: number
}

export interface Subtask { id: string; title: string; done: boolean; assignee?: UserId }
export interface CheckItem { id: string; text: string; done: boolean }
export interface Comment { id: string; author: UserId; text: string; at: string }
export interface Attachment { id: string; name: string; size: number; type: string; addedAt: string; dataUrl?: string }
export interface TimeLog { start: string; end: string; user: UserId }

export interface Task {
  id: string
  title: string
  description: string
  priority: Priority
  status: Status
  owner: UserId
  assignees: UserId[]
  scope: Scope
  category: string
  tags: string[]
  projectId?: string
  startDate?: string
  dueDate?: string
  recurrence: Recurrence
  reminder?: number // minutes before due
  subtasks: Subtask[]
  checklist: CheckItem[]
  comments: Comment[]
  attachments: Attachment[]
  timeLogs: TimeLog[]
  trackingSince?: string | null
  trackingUser?: UserId | null
  estimateMins?: number
  createdAt: string
  updatedAt: string
  completedAt?: string
  completedBy?: UserId
  board?: { x: number; y: number; r: number }
  links: string[]
}

export interface CalEvent {
  id: string
  title: string
  description: string
  start: string
  end: string
  allDay: boolean
  owner: UserId
  scope: Scope
  recurrence: Recurrence
  reminder?: number
  location?: string
}

export interface Milestone { id: string; title: string; date: string; done: boolean }

export interface Project {
  id: string
  name: string
  description: string
  cover: string
  kanji: string
  members: UserId[]
  scope: Scope
  owner: UserId
  deadline?: string
  milestones: Milestone[]
  createdAt: string
  board?: { x: number; y: number }
}

export interface Goal {
  id: string
  title: string
  description: string
  horizon: Horizon
  owner: UserId
  scope: Scope
  target: number
  progress: number
  unit: string
  due?: string
  createdAt: string
  completedAt?: string
  history: { at: string; value: number }[]
}

export interface FocusSession {
  id: string
  user: UserId
  taskId?: string
  kind: 'focus' | 'break'
  minutes: number
  startedAt: string
  completed: boolean
}

export type ActivityType =
  | 'task.created' | 'task.completed' | 'task.assigned' | 'task.updated' | 'task.commented' | 'task.reopened'
  | 'project.created' | 'project.updated' | 'milestone.done'
  | 'goal.created' | 'goal.progress' | 'goal.completed'
  | 'focus.completed' | 'event.created' | 'achievement'

export interface Activity { id: string; user: UserId; type: ActivityType; text: string; at: string; scope: Scope; ref?: string }

export type NoticeType = 'assigned' | 'completed' | 'due' | 'overdue' | 'comment' | 'project' | 'goal' | 'reminder' | 'achievement'
export interface Notice { id: string; to: UserId; type: NoticeType; title: string; body: string; at: string; read: boolean; link?: string }

export interface Achievement { id: string; user: UserId; key: string; at: string }

export interface Prefs {
  motion: 'full' | 'reduced'
  cursor: boolean
  sound: boolean
  weekStartsOn: 0 | 1
}

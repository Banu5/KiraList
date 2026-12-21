import { create } from 'zustand'
import type { NoticeType, Scope, UserId } from '@/types'

export interface Toast { id: string; kind: NoticeType | 'success' | 'error' | 'info'; title: string; body?: string; link?: string }

interface UIState {
  toasts: Toast[]
  achievementQueue: string[]
  commandOpen: boolean
  quickAddOpen: boolean
  quickAddPreset: { scope?: Scope; assignees?: UserId[]; dueDate?: string; projectId?: string; status?: 'todo' | 'doing' | 'review' | 'done' } | null
  celebrate: { x: number; y: number; n: number } | null
  booted: boolean
  toast: (t: Omit<Toast, 'id'>) => void
  dismiss: (id: string) => void
  revealAchievement: (key: string) => void
  shiftAchievement: () => void
  setCommand: (v: boolean) => void
  openQuickAdd: (preset?: UIState['quickAddPreset']) => void
  closeQuickAdd: () => void
  burst: (x: number, y: number) => void
  setBooted: () => void
}

export const useUI = create<UIState>(set => ({
  toasts: [],
  achievementQueue: [],
  commandOpen: false,
  quickAddOpen: false,
  quickAddPreset: null,
  celebrate: null,
  booted: false,
  toast: t => {
    const id = Math.random().toString(36).slice(2)
    set(s => ({ toasts: [...s.toasts.slice(-3), { ...t, id }] }))
  },
  dismiss: id => set(s => ({ toasts: s.toasts.filter(t => t.id !== id) })),
  revealAchievement: key => set(s => ({ achievementQueue: [...s.achievementQueue, key] })),
  shiftAchievement: () => set(s => ({ achievementQueue: s.achievementQueue.slice(1) })),
  setCommand: v => set({ commandOpen: v }),
  openQuickAdd: preset => set({ quickAddOpen: true, quickAddPreset: preset ?? null }),
  closeQuickAdd: () => set({ quickAddOpen: false }),
  burst: (x, y) => set(s => ({ celebrate: { x, y, n: (s.celebrate?.n ?? 0) + 1 } })),
  setBooted: () => set({ booted: true }),
}))

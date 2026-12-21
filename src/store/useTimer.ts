import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type TimerMode = 'focus' | 'short' | 'long'

interface TimerState {
  mode: TimerMode
  running: boolean
  endAt: number | null
  remaining: number // ms, used while paused
  startedAt: string | null
  taskId: string | null
  cycle: number // completed focus sessions in the current cycle
  setTask: (id: string | null) => void
  start: (durMs: number) => void
  pause: () => void
  reset: (durMs: number) => void
  setMode: (m: TimerMode, durMs: number) => void
  completeCycle: () => void
}

export const useTimer = create<TimerState>()(
  persist(
    (set, get) => ({
      mode: 'focus', running: false, endAt: null, remaining: 25 * 60000, startedAt: null, taskId: null, cycle: 0,
      setTask: id => set({ taskId: id }),
      start: dur => {
        const rem = get().remaining > 0 ? get().remaining : dur
        set({ running: true, endAt: Date.now() + rem, startedAt: get().startedAt ?? new Date().toISOString() })
      },
      pause: () => { const s = get(); if (!s.endAt) return; set({ running: false, remaining: Math.max(0, s.endAt - Date.now()), endAt: null }) },
      reset: dur => set({ running: false, endAt: null, remaining: dur, startedAt: null }),
      setMode: (m, dur) => set({ mode: m, running: false, endAt: null, remaining: dur, startedAt: null }),
      completeCycle: () => set(s => ({ cycle: (s.cycle + 1) % 4 })),
    }),
    { name: 'kiralist.timer' },
  ),
)

export const remainingMs = (s: { running: boolean; endAt: number | null; remaining: number }) => (s.running && s.endAt ? Math.max(0, s.endAt - Date.now()) : s.remaining)

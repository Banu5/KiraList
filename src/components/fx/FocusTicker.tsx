import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Pause, Play } from 'lucide-react'
import { useTimer, remainingMs, type TimerMode } from '@/store/useTimer'
import { useStore } from '@/store/useStore'
import { useUI } from '@/store/useUI'

export const durFor = (m: TimerMode, focus: number, brk: number) => (m === 'focus' ? focus : m === 'short' ? brk : brk * 3) * 60000

export function chime() {
  try {
    const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
    ;[523.25, 783.99, 1046.5].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.type = 'sine'; o.frequency.value = f
      g.gain.setValueAtTime(0, ctx.currentTime + i * 0.18)
      g.gain.linearRampToValueAtTime(0.18, ctx.currentTime + i * 0.18 + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.18 + 1.6)
      o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + i * 0.18); o.stop(ctx.currentTime + i * 0.18 + 1.7)
    })
  } catch { /* audio unavailable */ }
}

export const fmtClock = (ms: number) => { const s = Math.ceil(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` }

/** Keeps the focus timer alive on every page, finishes sessions, and shows a small pill away from Focus Mode. */
export function FocusTicker() {
  const t = useTimer()
  const me = useStore(s => s.currentUser)
  const user = useStore(s => (me ? s.users[me] : null))
  const sound = useStore(s => s.prefs.sound)
  const addFocus = useStore(s => s.addFocus)
  const toast = useUI(s => s.toast)
  const loc = useLocation()
  const [, tick] = useState(0)

  useEffect(() => {
    const i = setInterval(() => {
      tick(x => x + 1)
      const s = useTimer.getState()
      if (!s.running || !s.endAt || !user) return
      const left = s.endAt - Date.now()
      document.title = `${fmtClock(Math.max(0, left))} · ${s.mode === 'focus' ? 'Focus' : 'Break'} · KiraList`
      if (left > 0) return
      const minutes = Math.round(durFor(s.mode, user.focusMinutes, user.breakMinutes) / 60000)
      addFocus({ kind: s.mode === 'focus' ? 'focus' : 'break', minutes, startedAt: s.startedAt ?? new Date().toISOString(), completed: true, taskId: s.taskId ?? undefined })
      if (sound) chime()
      if (s.mode === 'focus') {
        const long = s.cycle === 3
        s.completeCycle()
        s.setMode(long ? 'long' : 'short', durFor(long ? 'long' : 'short', user.focusMinutes, user.breakMinutes))
        toast({ kind: 'success', title: 'Session complete', body: long ? 'Four sessions done. Take a long break.' : 'Breathe. Take a short break.' })
      } else {
        s.setMode('focus', durFor('focus', user.focusMinutes, user.breakMinutes))
        toast({ kind: 'reminder', title: 'Break is over', body: 'The notebook is waiting.' })
      }
      document.title = 'KiraList · Write Your Fate'
    }, 500)
    return () => clearInterval(i)
  }, [user?.focusMinutes, user?.breakMinutes, sound])

  useEffect(() => { if (!t.running) document.title = 'KiraList · Write Your Fate' }, [t.running])

  if (!t.running || loc.pathname === '/focus' || loc.pathname === '/' || !user) return null
  return (
    <Link to="/focus" className="fixed bottom-24 left-4 z-40 flex items-center gap-3 rounded-full border border-white/10 bg-ink-900/90 py-2 pl-2 pr-5 shadow-2xl backdrop-blur-xl md:bottom-6 md:left-[108px] xl:left-[304px]" style={{ animation: 'pop-in 0.5s var(--ease-ink)' }}>
      <span className="grid h-10 w-10 place-items-center rounded-full text-[color:var(--on-accent)]" style={{ background: 'var(--accent)' }}>{t.running ? <Pause size={17} /> : <Play size={17} />}</span>
      <span className="t-num text-lg text-bone-50">{fmtClock(remainingMs(t))}</span>
      <span className="text-base font-semibold text-bone-300">{t.mode === 'focus' ? 'focusing' : 'resting'}</span>
    </Link>
  )
}

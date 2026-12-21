import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { format, isSameDay, startOfDay, subDays } from 'date-fns'
import { Play, Pause, RotateCcw, SkipForward, Maximize2, Minimize2, Volume2, VolumeX } from 'lucide-react'
import { useStore } from '@/store/useStore'
import { useTimer, remainingMs, type TimerMode } from '@/store/useTimer'
import { gsap, useGSAP, reducedMotion } from '@/lib/gsap'
import { IMG } from '@/lib/constants'
import { mine, byPriority } from '@/lib/tasks'
import { cn } from '@/lib/utils'
import { durFor, fmtClock } from '@/components/fx/FocusTicker'
import { Feathers } from '@/components/fx/Feathers'
import { InkProgress, Reveal, SectionTitle } from '@/components/kit'
import Magnet from '@/components/bits/Magnet'
import CountUp from '@/components/bits/CountUp'

const MODES: { id: TimerMode; label: string; kanji: string }[] = [
  { id: 'focus', label: 'Focus', kanji: '集' },
  { id: 'short', label: 'Short break', kanji: '休' },
  { id: 'long', label: 'Long break', kanji: '眠' },
]

export default function Focus() {
  const me = useStore(s => s.currentUser)!
  const user = useStore(s => s.users[me])
  const tasks = useStore(s => s.tasks)
  const focus = useStore(s => s.focus)
  const prefs = useStore(s => s.prefs)
  const setPrefs = useStore(s => s.setPrefs)
  const addFocus = useStore(s => s.addFocus)
  const t = useTimer()
  const [params] = useSearchParams()
  const [, tick] = useState(0)
  const [full, setFull] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const ring = useRef<SVGCircleElement>(null)
  const open = mine(tasks, me).filter(x => x.status !== 'done').sort(byPriority)
  const dur = durFor(t.mode, user.focusMinutes, user.breakMinutes)
  const left = remainingMs(t)
  const progress = 1 - left / dur
  const current = tasks.find(x => x.id === t.taskId)

  useEffect(() => { const q = params.get('task'); if (q) t.setTask(q) }, [params])
  useEffect(() => { if (!t.running && t.remaining > dur) t.reset(dur) }, [dur])
  useEffect(() => { const i = setInterval(() => tick(x => x + 1), 250); return () => clearInterval(i) }, [])
  useEffect(() => { const f = () => setFull(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f) }, [])

  useGSAP(() => {
    if (reducedMotion()) return
    const q = gsap.utils.selector(root)
    gsap.timeline({ delay: 0.4 })
      .from(q('.fc-bg'), { scale: 1.3, opacity: 0, duration: 2.4, ease: 'ink' })
      .from(q('.fc-ring'), { rotate: -120, scale: 0.7, opacity: 0, duration: 1.6, ease: 'ink' }, 0.2)
      .from(q('.fc-time'), { y: 40, opacity: 0, filter: 'blur(14px)', duration: 1.2, clearProps: 'filter' }, 0.5)
      .from(q('.fc-ui > *'), { y: 24, opacity: 0, stagger: 0.08, duration: 0.8 }, 0.8)
  }, { scope: root })

  // breathing glow while running
  useEffect(() => {
    if (!t.running || reducedMotion()) return
    const tw = gsap.to('.fc-glow', { scale: 1.12, opacity: 0.85, duration: 4, yoyo: true, repeat: -1, ease: 'sine.inOut' })
    return () => { tw.kill(); gsap.to('.fc-glow', { scale: 1, opacity: 0.5, duration: 1 }) }
  }, [t.running])

  const toggle = () => (t.running ? t.pause() : t.start(dur))
  const skip = () => {
    if (t.mode === 'focus' && progress > 0.2) addFocus({ kind: 'focus', minutes: Math.round((dur - left) / 60000), startedAt: t.startedAt ?? new Date().toISOString(), completed: false, taskId: t.taskId ?? undefined })
    const next: TimerMode = t.mode === 'focus' ? 'short' : 'focus'
    t.setMode(next, durFor(next, user.focusMinutes, user.breakMinutes))
  }
  const zen = () => { if (document.fullscreenElement) document.exitFullscreen(); else root.current?.requestFullscreen?.() }

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest('input,textarea,select')) return; if (e.code === 'Space') { e.preventDefault(); toggle() } }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })

  const mineF = focus.filter(f => f.user === me && f.kind === 'focus')
  const todayF = mineF.filter(f => isSameDay(new Date(f.startedAt), new Date()))
  const todayMin = todayF.reduce((a, f) => a + f.minutes, 0)
  const week = Array.from({ length: 7 }, (_, i) => subDays(startOfDay(new Date()), 6 - i)).map(d => mineF.filter(f => isSameDay(new Date(f.startedAt), d)).reduce((a, f) => a + f.minutes, 0))
  const weekMin = week.reduce((a, b) => a + b, 0)
  let streak = 0
  for (let i = 0; i < 60; i++) {
    const d = subDays(startOfDay(new Date()), i)
    if (mineF.some(f => isSameDay(new Date(f.startedAt), d))) streak++
    else if (i > 0) break
  }
  const C = 2 * Math.PI * 46
  const ringColor = t.mode === 'focus' ? 'var(--accent)' : '#c49a4c'

  return (
    <div ref={root} className="bg-ink-950">
      <section className="relative -mt-[var(--topbar-h)] flex min-h-[100dvh] items-center justify-center overflow-hidden px-5 pt-[var(--topbar-h)]">
        <div className="fc-bg absolute inset-0">
          <img src={IMG.candles} alt="" className="h-full w-full object-cover" style={{ animation: 'candle 3.4s ease-in-out infinite' }} />
          <div className="absolute inset-0 bg-[radial-gradient(60%_60%_at_50%_45%,rgba(7,7,8,0.55),#070708_90%)]" />
        </div>
        <Feathers density={0.3} color="#1a120c" light="rgba(255,190,120,0.35)" mix={0.6} />
        <div className="relative z-10 flex w-full max-w-xl flex-col items-center">
          <div className="fc-ui mb-8 flex flex-wrap justify-center gap-2" role="tablist" aria-label="Timer mode">
            {MODES.map(m => (
              <button key={m.id} role="tab" aria-selected={t.mode === m.id} onClick={() => t.setMode(m.id, durFor(m.id, user.focusMinutes, user.breakMinutes))} className={cn('flex min-h-[44px] items-center gap-2 rounded-full border px-4 font-semibold backdrop-blur-md transition-all', t.mode === m.id ? 'border-white/30 bg-white/10 text-bone-50' : 'border-white/10 bg-ink-950/40 text-bone-300 hover:text-bone-50')}>
                <span className="t-jp text-lg">{m.kanji}</span>{m.label}
              </button>
            ))}
          </div>
          <div className="relative aspect-square w-[min(84vw,440px)]">
            <div className="fc-glow pointer-events-none absolute -inset-[18%] rounded-full opacity-50" style={{ background: `radial-gradient(closest-side, color-mix(in oklab, ${ringColor} 42%, transparent), color-mix(in oklab, ${ringColor} 12%, transparent) 55%, transparent)` }} />
            <svg className="fc-ring absolute inset-0 h-full w-full -rotate-90 overflow-visible" viewBox="0 0 100 100" aria-hidden>
              <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(235,228,214,0.1)" strokeWidth="1.4" />
              <circle cx="50" cy="50" r="46" fill="none" stroke={ringColor} strokeOpacity="0.22" strokeWidth="6" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * progress} style={{ transition: 'stroke-dashoffset 0.25s linear' }} />
              <circle ref={ring} cx="50" cy="50" r="46" fill="none" stroke={ringColor} strokeWidth="2.6" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * progress} style={{ transition: 'stroke-dashoffset 0.25s linear' }} />
            </svg>
            <div className="fc-time absolute inset-0 grid place-items-center">
              <div className="text-center">
                <span className="t-jp block text-4xl text-bone-300">{MODES.find(m => m.id === t.mode)!.kanji}</span>
                <span className="t-num block text-[clamp(64px,16vw,112px)] text-bone-50" role="timer" aria-live="off">{fmtClock(left)}</span>
                <span className="mt-3 flex justify-center gap-2" aria-label={`${t.cycle} of 4 sessions in this cycle`}>
                  {[0, 1, 2, 3].map(i => <span key={i} className="h-2.5 w-2.5 rounded-full transition-colors" style={{ background: i < t.cycle ? 'var(--accent)' : 'rgba(235,228,214,0.2)' }} />)}
                </span>
              </div>
            </div>
          </div>
          <div className="fc-ui mt-8 flex items-center gap-3">
            <button className="btn btn-icon" aria-label="Reset timer" onClick={() => t.reset(dur)}><RotateCcw size={20} /></button>
            <Magnet padding={60} magnetStrength={3}>
              <button className="btn btn-primary h-16 min-w-[180px] rounded-full text-lg" onClick={toggle}>{t.running ? <><Pause size={22} />Pause</> : <><Play size={22} />{progress > 0.001 ? 'Resume' : 'Begin'}</>}</button>
            </Magnet>
            <button className="btn btn-icon" aria-label="Skip to next session" onClick={skip}><SkipForward size={20} /></button>
          </div>
          <div className="fc-ui mt-8 w-full">
            <label className="block text-center">
              <span className={cn('block text-xl font-semibold', current ? 'text-bone-50' : 'text-bone-300')}>{current ? current.title : 'Choose what deserves your attention'}</span>
              <select className="field mx-auto mt-3 max-w-md bg-ink-950/70 backdrop-blur" value={t.taskId ?? ''} onChange={e => t.setTask(e.target.value || null)} aria-label="Task for this session">
                <option value="">No specific task</option>
                {open.map(x => <option key={x.id} value={x.id}>{x.title}</option>)}
              </select>
            </label>
            <div className="mt-6 flex justify-center gap-2">
              <button className="btn btn-ghost btn-sm" onClick={zen}>{full ? <Minimize2 size={17} /> : <Maximize2 size={17} />}{full ? 'Leave full screen' : 'Full screen'}</button>
              <button className="btn btn-ghost btn-sm" onClick={() => setPrefs({ sound: !prefs.sound })} aria-pressed={prefs.sound}>{prefs.sound ? <Volume2 size={17} /> : <VolumeX size={17} />}Chime {prefs.sound ? 'on' : 'off'}</button>
            </div>
            <p className="mt-4 text-center text-sm text-bone-500">Press Space to start or pause.</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1400px] px-5 py-20 md:px-10">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <SectionTitle title="Today's attention" kanji="今" note={`${todayMin} of ${user.dailyFocusTarget} minutes`} />
            <Reveal kind="rise" className="mt-8"><InkProgress value={todayMin / user.dailyFocusTarget} height={14} /></Reveal>
            <div className="mt-10 grid grid-cols-2 gap-6 md:grid-cols-4">
              {[['Sessions today', todayF.length, ''], ['This week', Math.round(weekMin / 6) / 10, 'h'], ['Day streak', streak, ''], ['Session length', user.focusMinutes, 'm']].map(([l, v, u]) => (
                <Reveal key={l as string} kind="scale" className="border-t border-white/10 pt-4">
                  <p className="t-num text-5xl text-bone-50"><CountUp to={v as number} decimals={(v as number) % 1 ? 1 : 0} />{u}</p>
                  <p className="mt-1 text-sm text-bone-400">{l}</p>
                </Reveal>
              ))}
            </div>
            <div className="mt-12">
              <p className="mb-4 text-lg font-semibold">Minutes of focus, last seven days</p>
              <div className="flex h-44 items-end gap-3">
                {week.map((m, i) => (
                  <div key={i} className="flex flex-1 flex-col items-center gap-2">
                    <span className="text-sm tabular text-bone-300">{m}</span>
                    <Reveal kind="clip" className="w-full rounded-t-lg" style={{ height: `${Math.max(4, (m / Math.max(60, ...week)) * 120)}px`, background: i === 6 ? 'var(--accent)' : 'rgba(235,228,214,0.25)' }}><span /></Reveal>
                    <span className="text-sm text-bone-500">{format(subDays(new Date(), 6 - i), 'EEE')}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div>
            <SectionTitle title="Session history" kanji="跡" />
            <ul className="ruled mt-8 rounded-[24px] border border-white/[0.07] bg-ink-900/40 px-5 py-2">
              {mineF.length === 0 && <li className="py-6 text-lg text-bone-400">No sessions yet. The first one starts with Begin.</li>}
              {mineF.slice(-10).reverse().map(f => {
                const task = tasks.find(x => x.id === f.taskId)
                return (
                  <li key={f.id} className="flex min-h-[48px] items-center gap-3">
                    <span className={cn('h-2.5 w-2.5 rounded-full', f.completed ? '' : 'opacity-40')} style={{ background: 'var(--accent)' }} />
                    <span className="flex-1 truncate text-base font-semibold text-bone-100">{task ? task.title : 'Open focus'}{!f.completed && ' (cut short)'}</span>
                    <span className="text-sm tabular text-bone-400">{f.minutes}m · {format(new Date(f.startedAt), 'EEE HH:mm')}</span>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </section>
    </div>
  )
}

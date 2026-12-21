import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { X } from 'lucide-react'
import { gsap } from '@/lib/gsap'
import { useUI, type Toast } from '@/store/useUI'

const KANJI: Record<string, string> = {
  assigned: '託', completed: '封', due: '刻', overdue: '遅', comment: '言', project: '計', goal: '誓', reminder: '鐘', achievement: '賞', success: '封', error: '誤', info: '記',
}

function ToastCard({ t }: { t: Toast }) {
  const ref = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const dismiss = useUI(s => s.dismiss)
  const nav = useNavigate()
  const tween = useRef<gsap.core.Tween | null>(null)

  const close = () => {
    gsap.to(ref.current, { x: 40, opacity: 0, filter: 'blur(6px)', height: 0, marginTop: 0, paddingTop: 0, paddingBottom: 0, duration: 0.45, ease: 'quill', onComplete: () => dismiss(t.id) })
  }
  useEffect(() => {
    const el = ref.current!
    gsap.fromTo(el, { clipPath: 'inset(0 0 0 100% round 16px)', x: 30, filter: 'blur(8px)' }, { clipPath: 'inset(0 0 0 0% round 16px)', x: 0, filter: 'blur(0px)', duration: 0.75, ease: 'ink' })
    gsap.fromTo(el.querySelector('.tk'), { scale: 0, rotate: -30 }, { scale: 1, rotate: 0, duration: 0.7, delay: 0.15, ease: 'back.out(2.5)' })
    tween.current = gsap.fromTo(bar.current, { scaleX: 1 }, { scaleX: 0, duration: 6, ease: 'none', onComplete: close })
    return () => { tween.current?.kill() }
  }, [])

  const bad = t.kind === 'overdue' || t.kind === 'error'
  return (
    <div
      ref={ref}
      role="status"
      onMouseEnter={() => tween.current?.pause()}
      onMouseLeave={() => tween.current?.resume()}
      className="pointer-events-auto relative mt-3 w-[min(92vw,400px)] overflow-hidden rounded-2xl border border-white/10 bg-ink-850/95 p-4 pr-12 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.9)] backdrop-blur-md"
    >
      <div className="flex gap-4">
        <div className="tk relative grid h-12 w-12 shrink-0 place-items-center rounded-xl" style={{ background: bad ? 'rgba(229,56,75,0.14)' : 'color-mix(in oklab, var(--accent) 16%, transparent)' }}>
          <span className="t-jp text-2xl" style={{ color: bad ? '#f0727d' : 'var(--accent-soft)' }}>{KANJI[t.kind] ?? '記'}</span>
        </div>
        <button
          className="min-w-0 text-left"
          onClick={() => { if (t.link) { nav(t.link); close() } }}
          data-cursor
        >
          <p className="font-bold text-bone-50 text-base leading-snug">{t.title}</p>
          {t.body && <p className="mt-0.5 text-sm text-bone-300 line-clamp-2">{t.body}</p>}
        </button>
      </div>
      <button onClick={close} aria-label="Dismiss notification" className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-lg text-bone-400 hover:bg-white/5 hover:text-bone-50">
        <X size={18} />
      </button>
      <div ref={bar} className="absolute bottom-0 left-0 h-[3px] w-full origin-left" style={{ background: bad ? '#e5384b' : 'var(--accent)' }} />
    </div>
  )
}

export function Toasts() {
  const toasts = useUI(s => s.toasts)
  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-24 right-4 z-[95] flex flex-col items-end md:bottom-6 md:right-6">
      {toasts.map(t => <ToastCard key={t.id} t={t} />)}
    </div>
  )
}

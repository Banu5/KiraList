import { forwardRef, useEffect, useRef, type ReactNode, type ElementType, type CSSProperties } from 'react'
import { Dialog as D } from 'radix-ui'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { gsap, useGSAP, SplitText, ScrollTrigger, reducedMotion } from '@/lib/gsap'
import { PRIORITY, STATUS, USERS_META, IMG } from '@/lib/constants'
import type { Priority, Status, UserId, Scope } from '@/types'
import { useStore } from '@/store/useStore'
import { PORTRAIT } from '@/lib/asset'

/* ---------- Avatar ---------- */
export function Avatar({ id, size = 40, ring = false, className }: { id: UserId; size?: number; ring?: boolean; className?: string }) {
  const u = useStore(s => s.users[id])
  const m = USERS_META[id]
  return (
    <span
      title={u.name}
      className={cn('relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full font-bold', className)}
      style={{ width: size, height: size, background: `radial-gradient(circle at 30% 25%, ${m.color}55, ${m.deep} 70%)`, boxShadow: ring ? `0 0 0 2px var(--color-ink-950), 0 0 0 4px ${m.color}` : `inset 0 0 0 1px ${m.color}55` }}
    >
      {u.avatar ? <img src={u.avatar} alt="" className="h-full w-full object-cover" />
        : u.portrait ? <span aria-hidden className="block h-[64%] w-[64%]" style={{ background: '#f4efe5', WebkitMaskImage: `url(${PORTRAIT[u.portrait]})`, maskImage: `url(${PORTRAIT[u.portrait]})`, WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', WebkitMaskPosition: 'center', maskPosition: 'center' }} />
        : <span className="t-jp leading-none" style={{ fontSize: Math.max(15, size * 0.5), color: m.soft }}>{u.sigil}</span>}
    </span>
  )
}

export function AvatarStack({ ids, size = 30 }: { ids: UserId[]; size?: number }) {
  return (
    <span className="inline-flex -space-x-2">
      {ids.map(i => <Avatar key={i} id={i} size={size} ring />)}
    </span>
  )
}

/* ---------- Priority seal (hanko) ---------- */
export function PrioritySeal({ p, size = 34, showLabel = false }: { p: Priority; size?: number; showLabel?: boolean }) {
  const meta = PRIORITY[p]
  const fatal = p === 'fatal'
  return (
    <span className="inline-flex items-center gap-2" title={meta.hint}>
      <span
        className="t-jp relative inline-grid shrink-0 place-items-center rounded-[7px] leading-none"
        style={{
          width: size, height: size, fontSize: size * 0.56, color: fatal ? '#fff3f3' : meta.color,
          background: fatal ? 'radial-gradient(circle at 35% 30%, #e5384b, #860b18)' : 'transparent',
          border: `1.5px solid ${meta.color}`, transform: 'rotate(-4deg)',
          boxShadow: fatal ? '0 6px 18px -6px rgba(229,56,75,0.7)' : 'none',
        }}
      >
        {meta.kanji}
      </span>
      {showLabel && <span className="text-sm font-semibold" style={{ color: meta.color }}>{meta.label}</span>}
    </span>
  )
}

export function StatusPill({ s }: { s: Status }) {
  const m = STATUS[s]
  const tone = s === 'done' ? 'var(--accent)' : s === 'doing' ? '#e7a54a' : s === 'review' ? '#a8b8c8' : 'var(--color-bone-400)'
  return (
    <span className="chip" style={{ borderColor: `color-mix(in oklab, ${tone} 40%, transparent)`, color: tone }}>
      <span className="t-jp text-base leading-none">{m.kanji}</span>{m.label}
    </span>
  )
}

export function ScopeTag({ scope, owner }: { scope: Scope; owner?: UserId }) {
  if (scope === 'shared') {
    return (
      <span className="chip" style={{ borderColor: 'rgba(235,228,214,0.28)', color: 'var(--color-bone-100)', background: 'linear-gradient(90deg, rgba(212,22,44,0.16), rgba(196,154,76,0.16))' }}>
        <span className="t-jp text-base leading-none">契</span>Shared
      </span>
    )
  }
  const c = owner ? USERS_META[owner].color : 'var(--accent)'
  return <span className="chip" style={{ color: c, borderColor: `${c}55` }}><span className="h-2 w-2 rounded-full" style={{ background: c }} />Personal</span>
}

/* ---------- Ink checkbox: draws a brush tick, bursts ink ---------- */
export function InkCheck({ checked, onChange, size = 30, label }: { checked: boolean; onChange: (v: boolean, el: HTMLButtonElement) => void; size?: number; label: string }) {
  const ref = useRef<HTMLButtonElement>(null)
  const path = useRef<SVGPathElement>(null)
  useEffect(() => {
    if (!path.current) return
    if (reducedMotion()) { gsap.set(path.current, { drawSVG: checked ? '100%' : '0%' }); return }
    gsap.to(path.current, { drawSVG: checked ? '0% 100%' : '0% 0%', duration: checked ? 0.5 : 0.25, ease: 'quill' })
  }, [checked])
  return (
    <button
      ref={ref}
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={e => { e.stopPropagation(); onChange(!checked, ref.current!) }}
      className="group/check relative grid shrink-0 place-items-center rounded-[9px] border-[1.5px] transition-[transform,border-color,background] duration-300 active:scale-90"
      style={{ width: size, height: size, borderColor: checked ? 'var(--accent)' : 'rgba(235,228,214,0.3)', background: checked ? 'color-mix(in oklab, var(--accent) 18%, transparent)' : 'transparent' }}
    >
      <span className="absolute inset-0 rounded-[8px] opacity-0 transition-opacity duration-300 group-hover/check:opacity-100" style={{ boxShadow: '0 0 0 4px color-mix(in oklab, var(--accent) 18%, transparent)' }} />
      <svg viewBox="0 0 24 24" width={size * 0.72} height={size * 0.72} fill="none" aria-hidden>
        <path ref={path} d="M4 12.5c2 1.6 3.6 3.4 5 5.6C12 12 15.5 7.6 20.5 4" stroke="var(--accent-soft)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ strokeDasharray: 'none' }} />
      </svg>
    </button>
  )
}

/* ---------- Progress drawn as an ink stroke ---------- */
export function InkProgress({ value, className, color = 'var(--accent)', height = 8 }: { value: number; className?: string; color?: string; height?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  useGSAP(() => {
    gsap.fromTo(ref.current, { scaleX: 0 }, { scaleX: Math.max(0, Math.min(1, value)), duration: 1.4, ease: 'ink', scrollTrigger: { trigger: ref.current, start: 'top 95%' } })
  }, { dependencies: [value] })
  return (
    <div className={cn('relative w-full overflow-hidden rounded-full bg-white/[0.06]', className)} style={{ height }}>
      <div ref={ref} className="absolute inset-0 origin-left rounded-full" style={{ background: `linear-gradient(90deg, color-mix(in oklab, ${color} 55%, black), ${color})`, transform: 'scaleX(0)' }} />
    </div>
  )
}

/* ---------- Scroll reveals (several distinct kinds, never the same everywhere) ---------- */
type RevealKind = 'rise' | 'clip' | 'blur' | 'skew' | 'scale' | 'stagger'
export function Reveal({ children, kind = 'rise', className, delay = 0, as: As = 'div', start = 'top 88%', style }: { children: ReactNode; kind?: RevealKind; className?: string; delay?: number; as?: ElementType; start?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLElement>(null)
  useGSAP(() => {
    const el = ref.current!
    if (reducedMotion()) return
    const st = { trigger: el, start, once: true }
    const base = { delay, scrollTrigger: st }
    if (kind === 'rise') gsap.from(el, { y: 60, opacity: 0, duration: 1.1, ...base })
    if (kind === 'clip') gsap.fromTo(el, { clipPath: 'inset(100% 0% 0% 0% round 18px)' }, { clipPath: 'inset(0% 0% 0% 0% round 18px)', duration: 1.3, ease: 'quill', ...base })
    if (kind === 'blur') gsap.from(el, { opacity: 0, filter: 'blur(18px)', scale: 1.04, duration: 1.3, ...base })
    if (kind === 'skew') gsap.from(el, { y: 90, skewY: 5, opacity: 0, duration: 1.2, ...base })
    if (kind === 'scale') gsap.from(el, { scale: 0.86, opacity: 0, rotate: -1.5, duration: 1.2, ...base })
    if (kind === 'stagger') gsap.from(el.children, { y: 40, opacity: 0, duration: 0.9, stagger: 0.07, ...base })
  }, { scope: ref })
  return <As ref={ref} className={className} style={style}>{children}</As>
}

/** Heading whose words rise out of a mask, then the kanji fades in like a seal pressed into paper. */
export function SectionTitle({ title, kanji, note, className, align = 'left' }: { title: string; kanji?: string; note?: string; className?: string; align?: 'left' | 'center' }) {
  const ref = useRef<HTMLDivElement>(null)
  useGSAP(() => {
    if (reducedMotion()) return
    const h = ref.current!.querySelector('h2')!
    const split = new SplitText(h, { type: 'words,chars', mask: 'words' })
    const tl = gsap.timeline({ scrollTrigger: { trigger: ref.current, start: 'top 85%', once: true } })
    tl.from(split.chars, { yPercent: 110, duration: 0.9, stagger: 0.018, ease: 'ink' })
    const k = ref.current!.querySelector('.st-kanji')
    if (k) tl.from(k, { scale: 1.8, opacity: 0, rotate: -12, filter: 'blur(8px)', duration: 0.8, ease: 'back.out(2)' }, 0.2)
    const n = ref.current!.querySelector('.st-note')
    if (n) tl.fromTo(n, { clipPath: 'inset(-20% 100% -20% 0)' }, { clipPath: 'inset(-20% 0% -20% 0)', duration: 1, ease: 'power1.inOut' }, 0.4)
    return () => split.revert()
  }, { scope: ref })
  return (
    <div ref={ref} className={cn('relative', align === 'center' && 'text-center', className)}>
      <div className={cn('flex items-end gap-4', align === 'center' && 'justify-center')}>
        {kanji && <span className="st-kanji t-jp inline-grid h-12 w-12 shrink-0 place-items-center rounded-lg border border-blood-700/60 text-2xl text-blood-400" style={{ transform: 'rotate(-4deg)' }}>{kanji}</span>}
        <h2 className="t-gothic text-4xl text-bone-50 md:text-5xl balance">{title}</h2>
      </div>
      {note && <p className="st-note mt-2 text-lg font-medium text-bone-400">{note}</p>}
    </div>
  )
}

/** Text revealed left to right as if handwritten, with a nib riding the edge. */
export function Handwritten({ text, className, delay = 0, onView = true, color }: { text: string; className?: string; delay?: number; onView?: boolean; color?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useGSAP(() => {
    if (reducedMotion()) return
    const line = ref.current!.querySelector('.hw-line')
    const nib = ref.current!.querySelector('.hw-nib')
    const dur = Math.min(2.2, 0.35 + text.length * 0.045)
    const tl = gsap.timeline({ delay, scrollTrigger: onView ? { trigger: ref.current, start: 'top 92%', once: true } : undefined })
    tl.fromTo(line, { clipPath: 'inset(-30% 100% -30% 0)' }, { clipPath: 'inset(-30% 0% -30% 0)', duration: dur, ease: 'power1.inOut' })
      .fromTo(nib, { left: '0%', opacity: 1 }, { left: '100%', duration: dur, ease: 'power1.inOut' }, 0)
      .to(nib, { opacity: 0, y: -10, duration: 0.3 })
  }, { scope: ref, dependencies: [text] })
  return (
    <span ref={ref} className={cn('t-hand relative inline-block', className)} style={{ color }}>
      <span className="hw-line inline-block">{text}</span>
      <svg className="hw-nib pointer-events-none absolute -top-5 h-8 w-8 opacity-0" viewBox="0 0 40 40" aria-hidden>
        <path d="M6 34 30 6l4 4L8 36z" fill="var(--color-bone-100)" /><path d="M6 34l-2 4 4-2z" fill="var(--accent)" />
      </svg>
    </span>
  )
}

/* ---------- Empty state ---------- */
export function EmptyState({ title, body, action, img = 'ink_splatter_b', className }: { title: string; body: string; action?: ReactNode; img?: keyof typeof IMG; className?: string }) {
  return (
    <div className={cn('relative grid place-items-center overflow-hidden rounded-3xl border border-dashed border-white/10 px-6 py-16 text-center', className)}>
      <img src={IMG[img]} alt="" className="pointer-events-none absolute left-1/2 top-1/2 w-[340px] -translate-x-1/2 -translate-y-1/2 opacity-[0.12] invert" />
      <div className="relative max-w-md">
        <p className="t-gothic text-4xl text-bone-50">{title}</p>
        <p className="mt-3 text-base text-bone-300">{body}</p>
        {action && <div className="mt-6 flex justify-center">{action}</div>}
      </div>
    </div>
  )
}

/* ---------- Sheet & Modal (Radix, ink animations from CSS) ---------- */
export function Sheet({ open, onOpenChange, children, title, wide = false }: { open: boolean; onOpenChange: (v: boolean) => void; children: ReactNode; title: string; wide?: boolean }) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="k-overlay fixed inset-0 z-[100] bg-ink-950/70 backdrop-blur-[3px]" />
        <D.Content
          data-lenis-prevent
          aria-describedby={undefined}
          className={cn('k-sheet fixed inset-y-0 right-0 z-[101] flex w-full flex-col border-l border-white/10 bg-ink-900 shadow-[-40px_0_80px_-20px_rgba(0,0,0,0.9)] outline-none', wide ? 'md:w-[min(860px,92vw)]' : 'md:w-[min(640px,92vw)]')}
        >
          <D.Title className="sr-only">{title}</D.Title>
          {children}
          <D.Close className="btn btn-icon btn-ghost absolute right-4 top-4 z-10" aria-label="Close">
            <X size={20} />
          </D.Close>
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}

export function Modal({ open, onOpenChange, children, title, className }: { open: boolean; onOpenChange: (v: boolean) => void; children: ReactNode; title: string; className?: string }) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="k-overlay fixed inset-0 z-[100] bg-ink-950/75 backdrop-blur-[3px]" />
        <D.Content
          data-lenis-prevent
          aria-describedby={undefined}
          className={cn('k-dialog surface-raised fixed left-1/2 top-1/2 z-[101] max-h-[90dvh] w-[min(94vw,620px)] overflow-y-auto p-6 outline-none md:p-8', className)}
        >
          <D.Title className="t-gothic pr-10 text-4xl text-bone-50">{title}</D.Title>
          {children}
          <D.Close className="btn btn-icon btn-ghost absolute right-3 top-3" aria-label="Close">
            <X size={20} />
          </D.Close>
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}

/* ---------- Mouse-follow highlight for .btn ---------- */
export function usePointerGlow() {
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const b = (e.target as Element)?.closest?.('.btn') as HTMLElement | null
      if (!b) return
      const r = b.getBoundingClientRect()
      b.style.setProperty('--mx', `${e.clientX - r.left}px`)
      b.style.setProperty('--my', `${e.clientY - r.top}px`)
    }
    window.addEventListener('pointerover', move)
    window.addEventListener('pointermove', move)
    return () => { window.removeEventListener('pointerover', move); window.removeEventListener('pointermove', move) }
  }, [])
}

/** Parallax image that drifts against the scroll and slowly un-zooms. */
export const ParallaxImage = forwardRef<HTMLDivElement, { src: string; className?: string; imgClassName?: string; speed?: number; alt?: string; children?: ReactNode }>(
  function ParallaxImage({ src, className, imgClassName, speed = 18, alt = '', children }, _ref) {
    const ref = useRef<HTMLDivElement>(null)
    useGSAP(() => {
      if (reducedMotion()) return
      const img = ref.current!.querySelector('img')
      gsap.fromTo(img, { yPercent: -speed / 2, scale: 1.18 }, { yPercent: speed / 2, scale: 1.04, ease: 'none', scrollTrigger: { trigger: ref.current, start: 'top bottom', end: 'bottom top', scrub: true } })
    }, { scope: ref })
    return (
      <div ref={ref} className={cn('relative overflow-hidden', className)}>
        <img src={src} alt={alt} loading="lazy" className={cn('absolute inset-0 h-full w-full object-cover will-change-transform', imgClassName)} />
        {children}
      </div>
    )
  },
)

export const refreshScroll = () => requestAnimationFrame(() => ScrollTrigger.refresh())

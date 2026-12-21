import { useRef } from 'react'
import { cn } from '@/lib/utils'
import { gsap, useGSAP, reducedMotion } from '@/lib/gsap'

/** The KiraList sigil: a blackletter K whose stem is a split pen nib, with one drop of red ink. */
export function Sigil({ size = 40, className, draw = false, ink = 'var(--color-bone-50)', drop = '#d4162c' }: { size?: number; className?: string; draw?: boolean; ink?: string; drop?: string }) {
  const ref = useRef<SVGSVGElement>(null)
  useGSAP(() => {
    if (!draw || reducedMotion()) return
    const tl = gsap.timeline({ delay: 0.1 })
    tl.from(ref.current!.querySelectorAll('.sg-fill'), { clipPath: 'inset(0 0 100% 0)', duration: 0.9, stagger: 0.18, ease: 'quill' })
      .from(ref.current!.querySelector('.sg-drop'), { scale: 0, transformOrigin: '50% 0%', duration: 0.7, ease: 'back.out(3)' }, '-=0.2')
  }, { scope: ref })
  return (
    <svg ref={ref} width={size} height={size} viewBox="8 6 48 56" className={cn('shrink-0 overflow-visible', className)} aria-hidden>
      <path className="sg-fill" d="M24 10h8v27l-4 13-4-13z" fill={ink} />
      <path d="M28 27v17" stroke="var(--color-ink-950)" strokeWidth="1.4" />
      <circle cx="28" cy="27" r="1.8" fill="var(--color-ink-950)" />
      <path className="sg-fill" d="M32 29 45 11l4.5 2.2-14.6 18.6z" fill={ink} />
      <path className="sg-fill" d="M33.4 31.2l3.2-2.3L49.5 48l-4.6 2z" fill={ink} />
      <path className="sg-drop" d="M28 52.5c1.8 2.6 2.6 4 2.6 5.2a2.6 2.6 0 0 1-5.2 0c0-1.2.8-2.6 2.6-5.2z" fill={drop} />
    </svg>
  )
}

export function Wordmark({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn('inline-flex items-baseline gap-[0.08em] leading-none select-none', className)} aria-label="KiraList">
      <span className="t-gothic text-bone-50" style={{ fontWeight: 700 }}>Kira</span>
      <span className="t-hand text-[1.08em] -rotate-3 inline-block translate-y-[0.04em]" style={{ color: 'var(--color-blood-500)', fontWeight: 700 }}>List</span>
      {!compact && <span className="t-jp ml-[0.3em] text-[max(15px,0.42em)] self-start mt-[0.15em] rounded-[3px] border px-[0.25em] py-[0.05em] text-blood-400 border-blood-700/70">記</span>}
    </span>
  )
}

export function Logo({ className, size = 34, text = true }: { className?: string; size?: number; text?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-3', className)}>
      <span className="relative grid place-items-center rounded-xl bg-ink-900 border border-white/10" style={{ width: size + 10, height: size + 10 }}>
        <Sigil size={size} />
      </span>
      {text && <Wordmark className="text-[28px]" />}
    </span>
  )
}

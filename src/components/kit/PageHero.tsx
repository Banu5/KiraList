import { useRef, type ReactNode } from 'react'
import { gsap, useGSAP, SplitText, reducedMotion } from '@/lib/gsap'
import { cn } from '@/lib/utils'

type Variant = 'wide' | 'split' | 'center'

/** Page openers. Three compositions, each with its own entrance, so no two pages arrive the same way. */
export function PageHero({ title, kanji, note, img, children, variant = 'wide', imgClass = 'grade', className }: { title: string; kanji: string; note?: string; img: string; children?: ReactNode; variant?: Variant; imgClass?: string; className?: string }) {
  const ref = useRef<HTMLElement>(null)
  useGSAP(() => {
    if (reducedMotion()) return
    const q = gsap.utils.selector(ref)
    const split = new SplitText(q('.ph-title'), { type: 'chars', mask: 'chars' })
    const tl = gsap.timeline({ delay: 0.35 })
    if (variant === 'wide') {
      tl.fromTo(q('.ph-img'), { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 1.4, ease: 'quill' })
        .from(q('.ph-img img'), { scale: 1.3, duration: 2, ease: 'ink' }, 0)
        .from(split.chars, { yPercent: 110, stagger: 0.035, duration: 1, ease: 'ink' }, 0.5)
    } else if (variant === 'split') {
      tl.fromTo(q('.ph-img'), { clipPath: 'polygon(100% 0, 100% 0, 100% 100%, 100% 100%)' }, { clipPath: 'polygon(14% 0, 100% 0, 100% 100%, 0% 100%)', duration: 1.4, ease: 'quill' })
        .from(split.chars, { xPercent: -60, opacity: 0, stagger: 0.03, duration: 0.9, ease: 'ink' }, 0.3)
    } else {
      tl.from(q('.ph-img'), { scale: 0.6, opacity: 0, filter: 'blur(20px)', duration: 1.6, ease: 'ink' })
        .from(split.chars, { yPercent: 100, rotate: 10, stagger: { each: 0.03, from: 'center' }, duration: 1, ease: 'ink' }, 0.3)
    }
    tl.from(q('.ph-kanji'), { scale: 2, opacity: 0, filter: 'blur(16px)', duration: 1.2, ease: 'ink' }, 0.4)
      .fromTo(q('.ph-note'), { clipPath: 'inset(-30% 100% -30% 0)' }, { clipPath: 'inset(-30% 0% -30% 0)', duration: 1.1, ease: 'power1.inOut' }, 0.9)
      .from(q('.ph-extra'), { y: 30, opacity: 0, duration: 0.9 }, 1)
    gsap.to(q('.ph-img img'), { yPercent: 14, ease: 'none', scrollTrigger: { trigger: ref.current, start: 'top top', end: 'bottom top', scrub: true } })
    gsap.to(q('.ph-kanji'), { yPercent: -30, rotate: -6, ease: 'none', scrollTrigger: { trigger: ref.current, start: 'top top', end: 'bottom top', scrub: true } })
    return () => split.revert()
  }, { scope: ref })

  if (variant === 'split') {
    return (
      <section ref={ref} className={cn('relative mx-auto grid max-w-[1400px] items-end gap-8 px-5 pb-10 pt-6 md:px-10 lg:grid-cols-[1.1fr_1fr]', className)}>
        <div className="relative z-10 pb-4">
          <span className="ph-kanji t-jp pointer-events-none absolute -left-4 -top-16 text-[180px] leading-none text-white/[0.04] md:text-[240px]">{kanji}</span>
          <h1 className="ph-title t-gothic relative text-[clamp(56px,9vw,128px)] text-bone-50">{title}</h1>
          {note && <p className="ph-note t-hand mt-3 text-3xl md:text-4xl" style={{ color: 'var(--accent-soft)' }}>{note}</p>}
          {children && <div className="ph-extra mt-8">{children}</div>}
        </div>
        <div className="ph-img relative h-[42vh] overflow-hidden rounded-[28px] lg:h-[52vh]" style={{ clipPath: 'polygon(14% 0, 100% 0, 100% 100%, 0% 100%)' }}>
          <img src={img} alt="" className={cn('absolute inset-0 h-[116%] w-full object-cover', imgClass)} />
          <div className="absolute inset-0 bg-gradient-to-t from-ink-950/70 to-transparent" />
        </div>
      </section>
    )
  }
  if (variant === 'center') {
    return (
      <section ref={ref} className={cn('relative overflow-hidden px-5 pb-12 pt-10 text-center md:px-10', className)}>
        <div className="ph-img pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[min(110vw,820px)] -translate-x-1/2 -translate-y-1/2">
          <img src={img} alt="" className={cn('h-full w-full rounded-full object-cover opacity-40', imgClass)} style={{ WebkitMaskImage: 'radial-gradient(circle, #000 30%, transparent 68%)', maskImage: 'radial-gradient(circle, #000 30%, transparent 68%)' }} />
        </div>
        <div className="relative mx-auto max-w-4xl">
          <span className="ph-kanji t-jp block text-7xl leading-none text-[color:var(--accent)] md:text-8xl">{kanji}</span>
          <h1 className="ph-title t-gothic mt-2 text-[clamp(56px,9vw,128px)] text-bone-50">{title}</h1>
          {note && <p className="ph-note t-hand mx-auto mt-2 w-fit text-3xl md:text-4xl" style={{ color: 'var(--accent-soft)' }}>{note}</p>}
          {children && <div className="ph-extra mt-8">{children}</div>}
        </div>
      </section>
    )
  }
  return (
    <section ref={ref} className={cn('relative -mt-[var(--topbar-h)] overflow-hidden pt-[var(--topbar-h)]', className)}>
      <div className="ph-img absolute inset-0">
        <img src={img} alt="" className={cn('absolute inset-0 h-[115%] w-full object-cover', imgClass)} />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/70 to-ink-950/40" />
      </div>
      <div className="relative mx-auto flex min-h-[46vh] max-w-[1400px] flex-col justify-end gap-6 px-5 pb-12 md:px-10 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="ph-title t-gothic text-[clamp(60px,10vw,140px)] text-bone-50">{title}</h1>
          {note && <p className="ph-note t-hand mt-2 text-3xl md:text-4xl" style={{ color: 'var(--accent-soft)' }}>{note}</p>}
        </div>
        {children && <div className="ph-extra">{children}</div>}
      </div>
      <span className="ph-kanji t-jp pointer-events-none absolute right-6 top-20 text-[160px] leading-none md:text-[260px]" style={{ WebkitTextStroke: '1.5px rgba(235,228,214,0.18)', color: 'transparent' }}>{kanji}</span>
    </section>
  )
}

import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useUI } from '@/store/useUI'
import { ACHIEVEMENTS, IMG } from '@/lib/constants'
import { gsap, SplitText } from '@/lib/gsap'
import { Feathers } from './Feathers'
import { MASK_BLOT } from '@/lib/asset'

/** Full screen ceremony when an achievement unlocks: the apple surfaces through spreading ink. */
export function AchievementReveal() {
  const key = useUI(s => s.achievementQueue[0])
  return key && ACHIEVEMENTS[key] ? <Reveal key={key} id={key} /> : null // a fresh one each time, when several arrive together
}

function Reveal({ id }: { id: string }) {
  const shift = useUI(s => s.shiftAchievement)
  const root = useRef<HTMLDivElement>(null)
  const closing = useRef(false)
  const a = ACHIEVEMENTS[id]

  useEffect(() => {
    if (!root.current) return
    const el = root.current
    el.querySelector<HTMLButtonElement>('.btn')?.focus({ preventScroll: true })
    let split: SplitText | null = null
    const ctx = gsap.context(() => {
    split = new SplitText(el.querySelector('.ach-title'), { type: 'words,chars' })
    const tl = gsap.timeline()
    tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.4 })
      .fromTo(el.querySelector('.ach-img'), { '--s': '0%' }, { '--s': '240%', duration: 1.8, ease: 'drip' }, 0.1)
      .fromTo(el.querySelector('.ach-img img'), { scale: 1.35, filter: 'blur(10px)' }, { scale: 1, filter: 'blur(0px)', duration: 2.2, ease: 'ink' }, 0.1)
      .from(el.querySelector('.ach-kanji'), { opacity: 0, scale: 2.4, filter: 'blur(14px)', duration: 1.1, ease: 'ink' }, 0.5)
      .from(el.querySelector('.ach-over'), { y: 20, opacity: 0, duration: 0.6 }, 0.8)
      .from(split!.chars, { yPercent: 120, rotate: 8, opacity: 0, stagger: 0.035, duration: 0.8, ease: 'ink' }, 0.9)
      .from(el.querySelectorAll('.ach-in'), { y: 18, opacity: 0, stagger: 0.1, duration: 0.6 }, 1.3)
    }, el)
    return () => { ctx.revert(); split?.revert() }
  }, [])

  const close = () => {
    if (closing.current) return
    closing.current = true
    gsap.to(root.current, { opacity: 0, filter: 'blur(8px)', duration: 0.45, ease: 'quill', onComplete: shift })
  }

  return createPortal(
    <div ref={root} role="dialog" aria-modal="true" aria-label={`Achievement unlocked: ${a.title}`} className="fixed inset-0 z-[120] grid place-items-center bg-ink-950/95 p-6 backdrop-blur-sm" onClick={close} onKeyDown={e => e.key === 'Escape' && close()}>
      <Feathers density={0.8} mix={0.6} />
      <div className="relative grid w-full max-w-5xl items-center gap-10 md:grid-cols-[1fr_1.1fr]" onClick={e => e.stopPropagation()}>
        <div className="ach-img relative mx-auto aspect-[4/5] w-[min(78vw,420px)] overflow-hidden rounded-[28px]"
          style={{ WebkitMaskImage: `url(${MASK_BLOT})`, maskImage: `url(${MASK_BLOT})`, WebkitMaskSize: 'var(--s)', maskSize: 'var(--s)', WebkitMaskPosition: 'center', maskPosition: 'center', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat' } as React.CSSProperties}>
          <img src={IMG[a.img]} alt="" className="h-full w-full object-cover grade-warm" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-transparent to-transparent" />
        </div>
        <div className="relative text-center md:text-left">
          <div className="ach-kanji t-jp pointer-events-none absolute -top-24 right-0 text-[180px] leading-none text-blood-500/25 md:-top-32 md:text-[240px]">{a.kanji}</div>
          <p className="ach-over t-hand text-3xl" style={{ color: 'var(--accent-soft)' }}>An achievement is written</p>
          <h2 className="ach-title t-gothic mt-3 overflow-hidden pb-2 text-6xl text-bone-50 md:text-7xl">{a.title}</h2>
          <p className="ach-in t-serif mt-5 text-2xl italic text-bone-200">{a.desc}</p>
          <button onClick={close} className="ach-in btn btn-primary mt-9">Continue writing</button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

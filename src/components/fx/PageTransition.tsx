import { forwardRef, useImperativeHandle, useRef } from 'react'
import { gsap } from '@/lib/gsap'
import { MASK_BLOT } from '@/lib/asset'

export type Variant = 'panels' | 'ink' | 'page'
export interface TransitionHandle {
  cover: (v: Variant, title: string, kanji: string) => Promise<void>
  reveal: (v: Variant) => Promise<void>
}

const maskBase = {
  WebkitMaskImage: `url(${MASK_BLOT})`, maskImage: `url(${MASK_BLOT})`,
  WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', WebkitMaskPosition: 'center', maskPosition: 'center',
}

/** Three cinematic page changes: slashed manga panels, spreading ink, and a turning page. */
export const PageTransition = forwardRef<TransitionHandle>(function PageTransition(_, ref) {
  const root = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLDivElement>(null)

  useImperativeHandle(ref, () => ({
    cover: (v, t, k) => new Promise<void>(resolve => {
      const el = root.current!
      el.querySelector('.pt-title')!.textContent = t
      el.querySelector('.pt-kanji')!.textContent = k
      gsap.set(el, { display: 'block', pointerEvents: 'auto' })
      gsap.set(el.querySelectorAll('.pt-layer'), { display: 'none' })
      const layer = el.querySelector(`.pt-${v}`) as HTMLElement
      gsap.set(layer, { display: 'block' })
      const tl = gsap.timeline({ onComplete: () => resolve() })
      if (v === 'panels') {
        const ps = layer.querySelectorAll('.pt-panel')
        tl.fromTo(ps, { scaleY: 0, transformOrigin: '50% 100%' }, { scaleY: 1, duration: 0.5, stagger: 0.06, ease: 'quill' })
      } else if (v === 'ink') {
        const blot = layer.querySelector('.pt-blot') as HTMLElement
        tl.fromTo(blot, { '--s': '0vmax', rotate: -20 }, { '--s': '330vmax', rotate: 0, duration: 0.75, ease: 'power2.in' })
      } else {
        const sheet = layer.querySelector('.pt-sheet') as HTMLElement
        tl.fromTo(sheet, { rotateY: 100, transformOrigin: '0% 50%' }, { rotateY: 0, duration: 0.6, ease: 'quill' })
          .fromTo(layer.querySelector('.pt-shade'), { opacity: 0.9 }, { opacity: 0, duration: 0.6 }, 0)
      }
      tl.fromTo(title.current, { opacity: 0, y: 24, filter: 'blur(10px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.45 }, '-=0.25')
    }),
    reveal: v => new Promise<void>(resolve => {
      const el = root.current!
      const layer = el.querySelector(`.pt-${v}`) as HTMLElement
      const tl = gsap.timeline({ onComplete: () => { gsap.set(el, { display: 'none', pointerEvents: 'none' }); resolve() } })
      tl.to(title.current, { opacity: 0, y: -16, filter: 'blur(8px)', duration: 0.3, ease: 'power2.in' })
      if (v === 'panels') {
        tl.to(layer.querySelectorAll('.pt-panel'), { scaleY: 0, transformOrigin: '50% 0%', duration: 0.55, stagger: 0.06, ease: 'quill' }, 0.12)
      } else if (v === 'ink') {
        tl.to(layer.querySelector('.pt-blot'), { opacity: 0, scale: 1.15, filter: 'blur(14px)', duration: 0.6, ease: 'power2.out' }, 0.1)
          .set(layer.querySelector('.pt-blot'), { opacity: 1, scale: 1, filter: 'blur(0px)' })
      } else {
        tl.to(layer.querySelector('.pt-sheet'), { rotateY: -100, transformOrigin: '100% 50%', duration: 0.65, ease: 'quill' }, 0.1)
          .to(layer.querySelector('.pt-shade'), { opacity: 0.9, duration: 0.65 }, 0.1)
      }
    }),
  }))

  return (
    <div ref={root} className="fixed inset-0 z-[150] hidden" aria-hidden>
      <div className="pt-layer pt-panels absolute inset-0 hidden overflow-hidden">
        <div className="absolute inset-0 flex" style={{ transform: 'skewX(-10deg) scale(1.3)' }}>
          {[0, 1, 2, 3, 4].map(i => (
            <div key={i} className="pt-panel h-full flex-1 border-x border-blood-800/60" style={{ background: i % 2 ? '#0c0c0f' : '#09090b' }} />
          ))}
        </div>
      </div>
      <div className="pt-layer pt-ink absolute inset-0 hidden">
        <div className="pt-blot absolute inset-0 bg-ink-950" style={{ ...maskBase, '--s': '0vmax', WebkitMaskSize: 'var(--s)', maskSize: 'var(--s)' } as React.CSSProperties} />
      </div>
      <div className="pt-layer pt-page absolute inset-0 hidden" style={{ perspective: '2200px' }}>
        <div className="pt-sheet absolute inset-0" style={{ background: 'linear-gradient(90deg,#0b0b0d,#141418 60%,#0e0e11)', backfaceVisibility: 'hidden' }}>
          <div className="ruled absolute inset-0 opacity-60" />
          <div className="absolute inset-y-0 left-[8%] w-px bg-blood-700/50" />
          <div className="pt-shade absolute inset-0 bg-gradient-to-r from-black via-transparent to-black/60" />
        </div>
      </div>
      <div ref={title} className="pointer-events-none absolute inset-0 grid place-items-center opacity-0">
        <div className="flex flex-col items-center gap-2">
          <span className="pt-kanji t-jp text-8xl leading-none text-blood-500 md:text-9xl" />
          <span className="pt-title t-gothic text-5xl text-bone-50 md:text-6xl" />
        </div>
      </div>
    </div>
  )
})

import { CLOUD_ON } from '@/cloud/config'
import { useEffect, useRef } from 'react'
import { gsap, reducedMotion } from '@/lib/gsap'
import { Sigil } from '@/components/brand/Logo'
import { Feathers } from './Feathers'
import { IMG } from '@/lib/constants'
import { MASK_BLOT } from '@/lib/asset'

/** First-visit ceremony: the notebook rises, its cover opens, a line is written, and ink swallows the screen. */
export function IntroLoader({ onDone }: { onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const tlRef = useRef<gsap.core.Timeline | null>(null)

  useEffect(() => {
    const el = root.current!
    if (reducedMotion()) { onDone(); return }
    const q = (s: string) => el.querySelector(s)!
    const counter = { v: 0 }
    const num = q('.il-num') as HTMLElement
    const imgs = Object.values(IMG).slice(0, 12).map(src => new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = src }))
    let cancelled = false
    Promise.race([Promise.all([document.fonts.ready, ...imgs]), new Promise(r => setTimeout(r, 2500))]).then(() => {
      if (cancelled) return
      const tl = gsap.timeline({ onComplete: onDone })
      tlRef.current = tl
      tl.to(counter, { v: 100, duration: 3.5, ease: 'quill', onUpdate: () => { num.textContent = String(Math.round(counter.v)).padStart(3, '0') } }, 0)
        .fromTo(q('.il-book'), { y: 60, rotateX: 24, opacity: 0, scale: 0.9 }, { y: 0, rotateX: 8, opacity: 1, scale: 1, duration: 1.2, ease: 'ink' }, 0)
        .fromTo(q('.il-shine'), { xPercent: -160 }, { xPercent: 260, duration: 1, ease: 'quill' }, 0.8)
        .to(q('.il-cover'), { rotateY: -168, duration: 1.25, ease: 'quill' }, 1.45)
        .to(q('.il-book'), { x: '18%', rotateX: 0, duration: 1.25, ease: 'quill' }, 1.45)
        .fromTo(q('.il-line'), { clipPath: 'inset(-20% 100% -20% 0)' }, { clipPath: 'inset(-20% 0% -20% 0)', duration: 1.2, ease: 'power1.inOut' }, 2.3)
        .fromTo(q('.il-nib'), { left: '0%', opacity: 1 }, { left: '100%', duration: 1.2, ease: 'power1.inOut' }, 2.3)
        .to(q('.il-nib'), { opacity: 0, y: -20, duration: 0.3 }, 3.5)
        .fromTo(q('.il-sub'), { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.5 }, 3.1)
        .to(q('.il-book'), { scale: 1.12, duration: 0.7, ease: 'power2.in' }, 3.65)
        .to(el, { '--hole': '320vmax', duration: 1.15, ease: 'power2.in' }, 3.95)
        .to(q('.il-meta'), { opacity: 0, duration: 0.3 }, 3.8)
    })
    return () => { cancelled = true; tlRef.current?.kill() }
  }, [])

  const skip = () => {
    tlRef.current?.kill()
    gsap.to(root.current, { opacity: 0, duration: 0.4, onComplete: onDone })
  }

  return (
    <div
      ref={root}
      className="fixed inset-0 z-[200] overflow-hidden bg-ink-950"
      style={{
        '--hole': '0vmax',
        WebkitMaskImage: `linear-gradient(#000,#000), url(${MASK_BLOT})`,
        maskImage: `linear-gradient(#000,#000), url(${MASK_BLOT})`,
        WebkitMaskComposite: 'xor', maskComposite: 'exclude',
        WebkitMaskSize: '100% 100%, var(--hole)', maskSize: '100% 100%, var(--hole)',
        WebkitMaskPosition: 'center, center', maskPosition: 'center, center',
        WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat',
      } as React.CSSProperties}
      aria-label="Opening KiraList"
      role="status"
    >
      <div className="absolute inset-0 opacity-[0.16]" style={{ backgroundImage: `url(${IMG.notebook_white_ink})`, backgroundSize: 'cover', backgroundPosition: 'center', filter: 'grayscale(1) blur(2px)' }} />
      <div className="absolute inset-0 bg-[radial-gradient(60%_60%_at_50%_45%,transparent,#070708_85%)]" />
      <Feathers density={0.5} mix={0.15} />

      <div className="absolute inset-0 grid place-items-center" style={{ perspective: '1800px' }}>
        <div className="il-book relative aspect-[3/4] w-[min(62vw,300px)]" style={{ transformStyle: 'preserve-3d' }}>
          {/* inner page */}
          <div className="paper absolute inset-0 overflow-hidden rounded-r-[10px] rounded-l-[4px] shadow-[0_50px_90px_-30px_rgba(0,0,0,0.95)]">
            <div className="absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-black/25 to-transparent" />
            <div className="absolute left-[12%] right-[10%] top-[38%]">
              <div className="relative">
                <p className="il-line t-hand whitespace-nowrap text-[clamp(34px,8vw,46px)] leading-none" style={{ color: '#1a1410', fontWeight: 700 }}>Write your fate.</p>
                <svg className="il-nib absolute -top-12 h-14 w-14 -translate-x-1" viewBox="0 0 40 40" aria-hidden>
                  <path d="M6 34 30 6l4 4L8 36z" fill="#1a1410" /><path d="M6 34l-2 4 4-2z" fill="#b0101f" />
                </svg>
              </div>
              <p className="il-sub t-serif mt-5 text-xl italic" style={{ color: '#5a4a3c' }}>{CLOUD_ON ? 'a notebook for two' : 'for Banis and Hex'}</p>
            </div>
          </div>
          {/* cover */}
          <div className="il-cover absolute inset-0 origin-left" style={{ transformStyle: 'preserve-3d' }}>
            <div className="absolute inset-0 overflow-hidden rounded-r-[12px] rounded-l-[4px] border border-white/10" style={{ background: 'linear-gradient(135deg,#1c1c22 0%,#0b0b0d 60%,#141418 100%)', backfaceVisibility: 'hidden', boxShadow: 'inset 10px 0 18px -8px rgba(0,0,0,0.9), 0 50px 90px -30px rgba(0,0,0,0.95)' }}>
              <div className="absolute inset-3 rounded-md border border-white/[0.07]" />
              <div className="absolute inset-0 grid place-items-center">
                <div className="flex flex-col items-center gap-5">
                  <Sigil size={92} draw />
                  <span className="t-gothic text-[44px] text-bone-100" style={{ textShadow: '0 1px 0 rgba(255,255,255,0.08), 0 -1px 0 rgba(0,0,0,0.8)' }}>KiraList</span>
                </div>
              </div>
              <div className="il-shine absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
            </div>
            <div className="absolute inset-0 rounded-l-[12px] rounded-r-[4px]" style={{ background: '#121216', transform: 'rotateY(180deg)', backfaceVisibility: 'hidden' }} />
          </div>
        </div>
      </div>

      <div className="il-meta pointer-events-none absolute bottom-8 right-8 text-right">
        <span className="il-num t-serif block text-7xl leading-none text-bone-50 tabular">000</span>
        <span className="t-hand text-2xl text-bone-400">opening the notebook</span>
      </div>
      <button onClick={skip} className="il-meta btn btn-ghost absolute bottom-8 left-6 text-bone-300">Skip intro</button>
    </div>
  )
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { useStore } from '@/store/useStore'
import { gsap, useGSAP, SplitText, reducedMotion } from '@/lib/gsap'
import { USERS_META } from '@/lib/constants'
import type { User, UserId } from '@/types'
import { Scene, sceneParallax } from '@/components/brand/Scene'
import { Sigil } from '@/components/brand/Logo'
import VariableProximity from '@/components/bits/VariableProximity'
import CircularText from '@/components/bits/CircularText'
import { MASK_BLOT, PORTRAIT } from '@/lib/asset'
import { CLOUD_ON } from '@/cloud/config'
import { explain, readDoor, type Door } from '@/cloud/useCloud'
import { pendingInvite } from '@/cloud/invite'
import { SeatDoor } from '@/components/account/SeatDoor'
import { cn } from '@/lib/utils'

function Portrait({ u, user, lit = false, className }: { u: UserId; user: User; lit?: boolean; className?: string }) {
  const m = USERS_META[u], p = user.portrait
  return (
    <span className={cn('relative grid shrink-0 place-items-center rounded-full border-2 bg-ink-900/80 backdrop-blur-md', className)} style={{ borderColor: `${m.color}aa`, boxShadow: `0 30px 70px -30px ${m.color}` }}>
      <span className="pointer-events-none absolute inset-0 rounded-full opacity-0 transition-opacity duration-500 group-hover:opacity-100" style={{ background: `radial-gradient(circle at 50% 40%, ${m.color}40, transparent 70%)` }} />
      {user.avatar
        ? <img src={user.avatar} alt="" className="h-full w-full rounded-full object-cover" />
        : p
          ? <span aria-hidden className="relative block h-[62%] w-[62%] transition-colors duration-500" style={{ background: lit ? m.soft : '#f4efe5', WebkitMaskImage: `url(${PORTRAIT[p]})`, maskImage: `url(${PORTRAIT[p]})`, WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', WebkitMaskPosition: 'center', maskPosition: 'center' }} />
          : <span className="t-jp text-6xl" style={{ color: m.soft }}>{user.sigil}</span>}
    </span>
  )
}

/** The front door: Banis or Hex. With sync on, whoever is picked then enters their password. */
export default function Login() {
  const users = useStore(s => s.users)
  const login = useStore(s => s.login)
  const root = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const [chosen, setChosen] = useState<UserId | null>(null)
  const [pick, setPick] = useState<UserId | null>(null)
  const [door, setDoor] = useState<Door | null>(null)
  const [trouble, setTrouble] = useState('')
  const look = useCallback(() => {
    setTrouble('')
    readDoor().then(d => {
      setDoor(d)
      // whoever opens an invite link goes straight to choosing a password
      if (pendingInvite() && d.banis === 'taken' && d.hex === 'free') setPick('hex')
      if (pendingInvite() && d.hex === 'taken' && d.banis === 'free') setPick('banis')
    }, e => setTrouble(explain(e)))
  }, [])
  useEffect(() => { if (CLOUD_ON) look() }, [look])

  useGSAP(() => {
    if (reducedMotion()) return
    const q = gsap.utils.selector(root)
    const split = new SplitText(q('.lg-q'), { type: 'words', mask: 'words' })
    gsap.timeline({ delay: 0.25 })
      .from(q('.lg-moon'), { scale: 1.25, opacity: 0, filter: 'blur(20px)', duration: 2.4, ease: 'ink' })
      .from(q('.lg-cath'), { yPercent: 30, opacity: 0, duration: 2, ease: 'ink' }, 0.2)
      .from(q('.lg-ring'), { scale: 0.6, opacity: 0, rotate: -90, duration: 1.6, ease: 'ink' }, 0.4)
      .from(q('.lg-mark'), { y: 40, opacity: 0, filter: 'blur(14px)', duration: 1.4, ease: 'ink' }, 0.6)
      .fromTo(q('.lg-tag'), { clipPath: 'inset(-30% 100% -30% 0)' }, { clipPath: 'inset(-30% 0% -30% 0)', duration: 1.3, ease: 'power1.inOut' }, 1.1)
      .from(split.words, { yPercent: 110, stagger: 0.06, duration: 0.9 }, 1.4)
      .from(q('.lg-card'), { y: 60, scale: 0.85, opacity: 0, stagger: 0.14, duration: 1.3, ease: 'ink' }, 1.5)
      .from(q('.lg-foot'), { opacity: 0, duration: 0.8 }, 2.2)
  }, { scope: root })

  const onMove = (e: React.PointerEvent) => {
    sceneParallax(e)
    if (reducedMotion() || e.pointerType !== 'mouse') return
    gsap.to('.lg-front', { x: (e.clientX / innerWidth - 0.5) * 14, y: (e.clientY / innerHeight - 0.5) * 10, duration: 1.4, ease: 'power3' })
  }

  const choose = (u: UserId, el: HTMLElement) => {
    if (CLOUD_ON) { setPick(u); return }
    if (chosen) return
    setChosen(u)
    document.documentElement.dataset.user = u
    if (reducedMotion()) { login(u); return }
    const q = gsap.utils.selector(root)
    const r = el.getBoundingClientRect()
    const blot = q('.lg-blot')[0] as HTMLElement
    gsap.set(blot, { left: r.left + r.width / 2, top: r.top + r.height / 2, background: USERS_META[u].deep })
    gsap.timeline({ onComplete: () => login(u) })
      .to(q('.lg-card').filter(c => c !== el), { opacity: 0, y: 30, filter: 'blur(8px)', duration: 0.5 })
      .to(el, { scale: 1.08, y: -10, duration: 0.6, ease: 'back.out(2)' }, 0)
      .fromTo(q('.lg-written'), { clipPath: 'inset(-30% 100% -30% 0)', opacity: 1 }, { clipPath: 'inset(-30% 0% -30% 0)', duration: 1, ease: 'power1.inOut' }, 0.3)
      .fromTo(blot, { '--s': '0vmax', opacity: 1 }, { '--s': '340vmax', duration: 1.2, ease: 'power2.in' }, 1.1)
  }

  return (
    <div ref={root} onPointerMove={onMove} className="relative min-h-[100dvh] overflow-hidden bg-ink-950">
      <Scene />

      <div ref={stage} className="lg-front relative z-10 mx-auto flex min-h-[100dvh] max-w-6xl flex-col items-center justify-center px-5 py-8">
        <div className="relative grid place-items-center">
          <div className="lg-ring pointer-events-none absolute opacity-60">
            <CircularText text="WRITE YOUR FATE ✦ KIRALIST ✦ 運命を書け ✦ " spinDuration={40} size={300} fontSize={15} fontWeight={600} letterSpacing={2} color="rgba(235,228,214,0.55)" onHover="slowDown" />
          </div>
          <div className="lg-mark flex flex-col items-center">
            <Sigil size={74} draw />
            <h1 className="mt-4 text-center leading-none text-bone-50" style={{ fontFamily: 'var(--font-gothic)', fontSize: 'clamp(64px, 12vw, 148px)' }}>
              <VariableProximity label="KiraList" style={{ fontFamily: 'var(--font-gothic)' }} fromFontVariationSettings="'wght' 380" toFontVariationSettings="'wght' 900" containerRef={stage} radius={160} falloff="exponential" />
            </h1>
          </div>
        </div>
        <p className="lg-tag t-hand mt-2 text-4xl md:text-5xl" style={{ color: 'var(--color-blood-400)' }}>Write your fate.</p>
        {pick ? <SeatDoor key={pick} seat={pick} users={users} state={door?.[pick]} trouble={trouble} reload={look} onBack={() => setPick(null)} portrait={<Portrait u={pick} user={users[pick]} className="h-20 w-20 sm:h-28 sm:w-28" />} /> : <>
        <p className="lg-q t-serif mt-10 text-center text-2xl italic text-bone-200 md:text-3xl">Who is writing tonight?</p>

        <div className="mt-12 flex w-full max-w-3xl items-start justify-center gap-10 sm:gap-20" style={{ perspective: '1200px' }}>
          {(['banis', 'hex'] as UserId[]).map(u => {
            const m = USERS_META[u]
            return (
              <button
                key={u}
                onClick={e => choose(u, e.currentTarget)}
                disabled={!!chosen}
                data-cursor
                aria-label={`Continue as ${users[u].name}`}
                className="lg-card group relative flex flex-col items-center outline-none"
              >
                <Portrait u={u} user={users[u]} lit={chosen === u} className="h-36 w-36 transition-[transform,box-shadow,border-color] duration-500 ease-[var(--ease-ink)] group-hover:-translate-y-2 group-hover:scale-105 group-focus-visible:-translate-y-2 sm:h-48 sm:w-48" />
                <span className="t-gothic mt-5 text-4xl text-bone-50 transition-colors duration-300 sm:text-5xl">{users[u].name}</span>
                <span className="mt-2 h-[2px] w-0 rounded-full transition-all duration-500 group-hover:w-16" style={{ background: m.color }} />
                {chosen === u && <span className="lg-written t-hand absolute -bottom-12 text-3xl opacity-0" style={{ color: m.soft }}>welcome back</span>}
              </button>
            )
          })}
        </div>
        <p className="lg-foot mt-9 text-center text-base text-bone-500">A private notebook for two.{!CLOUD_ON && ' Nothing here leaves this device.'}</p>
        </>}
      </div>

      <div className="lg-blot pointer-events-none fixed z-50 h-[1px] w-[1px] opacity-0" style={{ '--s': '0vmax', WebkitMaskImage: `url(${MASK_BLOT})`, maskImage: `url(${MASK_BLOT})`, WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', WebkitMaskPosition: 'center', maskPosition: 'center', WebkitMaskSize: 'var(--s)', maskSize: 'var(--s)', width: '400vmax', height: '400vmax', transform: 'translate(-50%,-50%)' } as React.CSSProperties} />
    </div>
  )
}

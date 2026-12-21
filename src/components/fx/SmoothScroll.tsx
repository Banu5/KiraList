import { useEffect, useRef, type ReactNode } from 'react'
import { ReactLenis, useLenis, type LenisRef } from 'lenis/react'
import { gsap, ScrollTrigger } from '@/lib/gsap'
import { useStore } from '@/store/useStore'

function Sync() {
  useLenis(() => ScrollTrigger.update())
  return null
}

export function SmoothScroll({ children }: { children: ReactNode }) {
  const lenisRef = useRef<LenisRef>(null)
  const motion = useStore(s => s.prefs.motion)
  useEffect(() => {
    const update = (time: number) => lenisRef.current?.lenis?.raf(time * 1000)
    gsap.ticker.add(update)
    gsap.ticker.lagSmoothing(0)
    return () => gsap.ticker.remove(update)
  }, [])
  const reduced = motion === 'reduced' || (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  return (
    <ReactLenis root ref={lenisRef} options={{ autoRaf: false, lerp: reduced ? 1 : 0.085, wheelMultiplier: 0.95, smoothWheel: !reduced, anchors: true }}>
      <Sync />
      {children}
    </ReactLenis>
  )
}

import { useEffect, useRef, useState } from 'react'
import { gsap } from '@/lib/gsap'
import { useStore } from '@/store/useStore'

/** Ink cursor: a wet dot and a trailing ring that swells over anything you can act on. */
export function Cursor() {
  const enabled = useStore(s => s.prefs.cursor)
  const [fine, setFine] = useState(false)
  const dot = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)')
    setFine(mq.matches)
    const on = () => setFine(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  const active = enabled && fine
  useEffect(() => {
    document.documentElement.dataset.cursor = active ? 'on' : 'off'
    if (!active) return
    const d = dot.current!, r = ring.current!
    gsap.set([d, r], { xPercent: -50, yPercent: -50, x: -100, y: -100 })
    const dx = gsap.quickTo(d, 'x', { duration: 0.08, ease: 'power3' })
    const dy = gsap.quickTo(d, 'y', { duration: 0.08, ease: 'power3' })
    const rx = gsap.quickTo(r, 'x', { duration: 0.45, ease: 'power3' })
    const ry = gsap.quickTo(r, 'y', { duration: 0.45, ease: 'power3' })
    let hovering: Element | null = null
    const move = (e: PointerEvent) => {
      dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY)
      const el = (e.target as Element)?.closest?.('a, button, [role="button"], [data-cursor], label, select, summary, [role="menuitem"], [role="option"], [role="tab"]')
      if (el !== hovering) {
        hovering = el
        const isText = (e.target as Element)?.closest?.('input, textarea, [contenteditable="true"]')
        r.classList.toggle('is-over', !!el && !isText)
        gsap.to(r, { scale: isText ? 0.4 : el ? 1.7 : 1, duration: 0.4, ease: 'ink' })
        gsap.to(d, { scale: el ? 0.5 : 1, duration: 0.3 })
      }
    }
    const down = () => gsap.to(r, { scale: '-=0.25', duration: 0.15 })
    const up = () => gsap.to(r, { scale: hovering ? 1.7 : 1, duration: 0.5, ease: 'back.out(3)' })
    const leave = () => gsap.to([d, r], { opacity: 0, duration: 0.2 })
    const enter = () => gsap.to([d, r], { opacity: 1, duration: 0.2 })
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    document.addEventListener('mouseleave', leave)
    document.addEventListener('mouseenter', enter)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
      document.removeEventListener('mouseleave', leave)
      document.removeEventListener('mouseenter', enter)
    }
  }, [active])

  if (!active) return null
  return (
    <>
      <div ref={ring} className="k-cursor-ring pointer-events-none fixed left-0 top-0 z-[9998] h-9 w-9 rounded-full border" />
      <div ref={dot} className="pointer-events-none fixed left-0 top-0 z-[9999] h-[7px] w-[7px] rounded-full" style={{ background: 'var(--accent)', boxShadow: '0 0 12px var(--accent)' }} />
    </>
  )
}

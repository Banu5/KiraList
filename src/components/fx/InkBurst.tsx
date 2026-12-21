import { useEffect, useRef } from 'react'
import { useUI } from '@/store/useUI'
import { reducedMotion } from '@/lib/gsap'

interface Drop { x: number; y: number; vx: number; vy: number; r: number; c: string; life: number; splat: boolean }

/** Ink droplets that fly from a completed task and land as splats. Fired through useUI.burst(x, y). */
export function InkBurst() {
  const ref = useRef<HTMLCanvasElement>(null)
  const celebrate = useUI(s => s.celebrate)
  const drops = useRef<Drop[]>([])
  const rings = useRef<{ x: number; y: number; t: number }[]>([])
  const raf = useRef(0)

  useEffect(() => {
    const c = ref.current!
    const resize = () => { const d = Math.min(2, devicePixelRatio); c.width = innerWidth * d; c.height = innerHeight * d; c.getContext('2d')!.setTransform(d, 0, 0, d, 0, 0) }
    resize(); addEventListener('resize', resize)
    return () => removeEventListener('resize', resize)
  }, [])

  useEffect(() => {
    if (!celebrate || reducedMotion()) return
    const { x, y } = celebrate
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#d4162c'
    const colors = [accent, accent, '#0a0a0c', '#e5384b', '#f4efe5']
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * Math.PI * 2
      const sp = 2 + Math.random() * 9
      drops.current.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 4, r: 1.5 + Math.random() * 4.5, c: colors[i % colors.length], life: 1, splat: false })
    }
    rings.current.push({ x, y, t: 0 })
    const ctx = ref.current!.getContext('2d')!
    const tick = () => {
      ctx.clearRect(0, 0, innerWidth, innerHeight)
      for (const r of rings.current) {
        r.t += 0.035
        ctx.beginPath()
        ctx.strokeStyle = `rgba(229,56,75,${Math.max(0, 0.7 - r.t)})`
        ctx.lineWidth = 2.5 * (1 - r.t)
        ctx.arc(r.x, r.y, 10 + r.t * 140, 0, Math.PI * 2)
        ctx.stroke()
      }
      rings.current = rings.current.filter(r => r.t < 1)
      for (const d of drops.current) {
        if (!d.splat) {
          d.vy += 0.42; d.vx *= 0.985; d.x += d.vx; d.y += d.vy
          if (d.vy > 6 && Math.random() < 0.06) { d.splat = true }
        } else d.life -= 0.018
        ctx.globalAlpha = Math.max(0, d.life)
        ctx.fillStyle = d.c
        ctx.beginPath()
        if (d.splat) {
          ctx.ellipse(d.x, d.y, d.r * 1.9, d.r * 1.2, d.vx * 0.1, 0, Math.PI * 2)
        } else {
          const sp = Math.min(3, Math.hypot(d.vx, d.vy) * 0.25)
          ctx.ellipse(d.x, d.y, d.r, d.r * (1 + sp * 0.4), Math.atan2(d.vy, d.vx) + Math.PI / 2, 0, Math.PI * 2)
        }
        ctx.fill()
      }
      ctx.globalAlpha = 1
      drops.current = drops.current.filter(d => d.life > 0 && d.y < innerHeight + 40)
      if (drops.current.length || rings.current.length) raf.current = requestAnimationFrame(tick)
    }
    cancelAnimationFrame(raf.current)
    tick()
  }, [celebrate])

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[90] h-screen w-screen" />
}

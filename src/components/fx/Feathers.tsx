import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import { reducedMotion } from '@/lib/gsap'

function featherSprite(color: string, w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const g = c.getContext('2d')!
  g.translate(w / 2, 0)
  g.fillStyle = color
  g.strokeStyle = color
  // vane
  g.beginPath()
  g.moveTo(0, h * 0.04)
  g.bezierCurveTo(w * 0.42, h * 0.2, w * 0.46, h * 0.55, w * 0.06, h * 0.86)
  g.lineTo(0, h * 0.84)
  g.lineTo(-w * 0.06, h * 0.86)
  g.bezierCurveTo(-w * 0.5, h * 0.52, -w * 0.38, h * 0.18, 0, h * 0.04)
  g.globalAlpha = 0.92
  g.fill()
  // barb cuts
  g.globalCompositeOperation = 'destination-out'
  g.lineWidth = Math.max(1, w * 0.035)
  for (let i = 0; i < 9; i++) {
    const y = h * (0.18 + i * 0.075)
    const side = i % 2 ? 1 : -1
    g.beginPath()
    g.moveTo(side * w * 0.5, y - h * 0.05)
    g.lineTo(side * w * 0.12, y + h * 0.02)
    g.stroke()
  }
  g.globalCompositeOperation = 'source-over'
  // shaft
  g.globalAlpha = 1
  g.lineWidth = Math.max(1, w * 0.04)
  g.beginPath(); g.moveTo(0, h * 0.02); g.quadraticCurveTo(w * 0.03, h * 0.6, 0, h); g.stroke()
  return c
}

interface P { x: number; y: number; vy: number; vx: number; r: number; vr: number; s: number; sway: number; phase: number; a: number; sprite: number }

/** Falling feathers drawn on canvas. Count scales with area; pauses when off screen. */
export function Feathers({ className, density = 1, color = '#0a0a0c', light = 'rgba(235,228,214,0.55)', mix = 0.25, fixed = false }: { className?: string; density?: number; color?: string; light?: string; mix?: number; fixed?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const sprites = [featherSprite(color, 60, 160), featherSprite(light, 60, 160), featherSprite(color, 48, 150)]
    let W = 0, H = 0, raf = 0, visible = true
    let ps: P[] = []
    const spawn = (initial: boolean): P => {
      const s = 0.18 + Math.random() * 0.5
      return {
        x: Math.random() * W, y: initial ? Math.random() * H : -80 - Math.random() * 120,
        vy: 0.25 + s * 0.9, vx: (Math.random() - 0.5) * 0.3, r: Math.random() * Math.PI * 2, vr: (Math.random() - 0.5) * 0.01,
        s, sway: 0.6 + Math.random() * 1.4, phase: Math.random() * 10, a: 0.35 + s * 0.9, sprite: Math.random() < mix ? 1 : Math.random() < 0.5 ? 0 : 2,
      }
    }
    const resize = () => {
      const r = canvas.getBoundingClientRect()
      W = r.width; H = r.height
      canvas.width = W * dpr; canvas.height = H * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const n = Math.round(((W * H) / 90000) * density)
      ps = Array.from({ length: Math.min(40, Math.max(4, n)) }, () => spawn(true))
    }
    resize()
    const ro = new ResizeObserver(resize); ro.observe(canvas)
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) loop() })
    io.observe(canvas)
    const still = reducedMotion()
    let t = 0
    const loop = () => {
      cancelAnimationFrame(raf)
      if (!visible) return
      t += 1
      ctx.clearRect(0, 0, W, H)
      for (const p of ps) {
        if (!still) {
          p.y += p.vy
          p.x += p.vx + Math.sin(t * 0.012 * p.sway + p.phase) * 0.6 * p.s
          p.r += p.vr + Math.cos(t * 0.01 + p.phase) * 0.004
          if (p.y > H + 120) Object.assign(p, spawn(false))
        }
        const sp = sprites[p.sprite]
        ctx.save()
        ctx.globalAlpha = p.a
        ctx.translate(p.x, p.y)
        ctx.rotate(p.r)
        ctx.scale(p.s, p.s)
        ctx.drawImage(sp, -sp.width / 2, -sp.height / 2)
        ctx.restore()
      }
      if (!still) raf = requestAnimationFrame(loop)
    }
    loop()
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect() }
  }, [density, color, light, mix])
  return <canvas ref={ref} aria-hidden className={cn('pointer-events-none', fixed ? 'fixed inset-0 h-screen w-screen' : 'absolute inset-0 h-full w-full', className)} />
}

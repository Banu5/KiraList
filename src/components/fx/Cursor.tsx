import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/store/useStore'

const INTERACTIVE = 'a, button, [role="button"], [data-cursor]:not(html), label, select, summary, [role="menuitem"], [role="option"], [role="tab"], [role="radio"], [role="switch"], [role="checkbox"]'
const TEXT = 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="file"]):not([type="button"]):not([type="submit"]), textarea, [contenteditable="true"]'

/**
 * A small, precise dot that sits exactly on the pointer, with no trailing lag.
 * Over anything you can click it opens into a thin ring; over text fields it steps aside for the native caret.
 */
export function Cursor() {
  const enabled = useStore(s => s.prefs.cursor)
  const [fine, setFine] = useState(false)
  const root = useRef<HTMLDivElement>(null)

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
    const el = root.current!
    let x = -100, y = -100, frame = 0
    const paint = () => { frame = 0; el.style.transform = `translate3d(${x}px, ${y}px, 0)` }
    const move = (e: PointerEvent) => {
      x = e.clientX; y = e.clientY
      if (!frame) frame = requestAnimationFrame(paint)
      el.dataset.hidden = 'false'
      const t = e.target as Element | null
      const text = t?.closest?.(TEXT)
      el.dataset.state = text ? 'text' : t?.closest?.(INTERACTIVE) ? 'hover' : 'idle'
    }
    const down = () => { el.dataset.press = 'true' }
    const up = () => { el.dataset.press = 'false' }
    const leave = () => { el.dataset.hidden = 'true' }
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    document.documentElement.addEventListener('mouseleave', leave)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
      document.documentElement.removeEventListener('mouseleave', leave)
    }
  }, [active])

  if (!active) return null
  return (
    <div ref={root} className="k-cursor" data-state="idle" data-hidden="true" aria-hidden>
      <span className="k-cursor-ring" />
      <span className="k-cursor-dot" />
    </div>
  )
}

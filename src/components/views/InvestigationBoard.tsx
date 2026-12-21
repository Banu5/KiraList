import { useEffect, useMemo, useRef, useState } from 'react'
import { format } from 'date-fns'
import { Link2, Minus, Plus, Maximize, Shuffle } from 'lucide-react'
import { useStore } from '@/store/useStore'
import { useUI } from '@/store/useUI'
import { gsap, Draggable, reducedMotion } from '@/lib/gsap'
import { IMG, PRIORITY, USERS_META } from '@/lib/constants'
import { isOverdue } from '@/lib/tasks'
import { cn } from '@/lib/utils'
import type { Project, Task } from '@/types'
import { useOpenTask } from '@/components/tasks/TaskBits'

const W = 2000, H = 1300
const NOTE_W = 210, CASE_W = 280

type Node = { id: string; kind: 'task' | 'project'; x: number; y: number; r: number }

function layout(tasks: Task[], projects: Project[]) {
  const nodes = new Map<string, Node>()
  projects.forEach((p, i) => nodes.set(p.id, { id: p.id, kind: 'project', x: p.board?.x ?? 200 + (i % 3) * 620, y: p.board?.y ?? 140 + Math.floor(i / 3) * 520, r: 0 }))
  const ring = new Map<string, number>()
  let loose = 0
  tasks.forEach(t => {
    if (t.board) { nodes.set(t.id, { id: t.id, kind: 'task', ...t.board }); return }
    const p = t.projectId && nodes.get(t.projectId)
    if (p) {
      const k = ring.get(p.id) ?? 0; ring.set(p.id, k + 1)
      const a = (k / 6) * Math.PI * 2 + 0.6
      nodes.set(t.id, { id: t.id, kind: 'task', x: Math.max(20, Math.min(W - NOTE_W - 20, p.x + 40 + Math.cos(a) * 300)), y: Math.max(20, Math.min(H - 220, p.y + 80 + Math.sin(a) * 240)), r: ((k * 37) % 9) - 4 })
    } else {
      const col = loose % 6, row = Math.floor(loose / 6); loose++
      nodes.set(t.id, { id: t.id, kind: 'task', x: 120 + col * 290, y: H - 300 - row * 250 + (col % 2) * 30, r: ((loose * 53) % 9) - 4 })
    }
  })
  return nodes
}

export function InvestigationBoard({ tasks }: { tasks: Task[] }) {
  const me = useStore(s => s.currentUser)!
  const allProjects = useStore(s => s.projects)
  const users = useStore(s => s.users)
  const update = useStore(s => s.updateTask)
  const updateProject = useStore(s => s.updateProject)
  const link = useStore(s => s.linkTasks)
  const unlink = useStore(s => s.unlinkTasks)
  const toast = useUI(s => s.toast)
  const open = useOpenTask()
  const visible = tasks.filter(t => t.status !== 'done' || (t.completedAt && Date.now() - new Date(t.completedAt).getTime() < 7 * 864e5)).slice(0, 40)
  const projects = allProjects.filter(p => p.members.includes(me) && (visible.some(t => t.projectId === p.id)))
  const nodes = useMemo(() => layout(visible, projects), [visible.map(t => t.id + (t.board ? 1 : 0)).join(), projects.length])
  const pos = useRef(nodes)
  pos.current = nodes

  const viewport = useRef<HTMLDivElement>(null)
  const pan = useRef<HTMLDivElement>(null)
  const zoomEl = useRef<HTMLDivElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const [zoom, setZoom] = useState(0.62)
  const [connect, setConnect] = useState<string | null | false>(false)
  const [hover, setHover] = useState<string | null>(null)
  const entered = useRef(false)

  const edges = useMemo(() => {
    const e: { a: string; b: string; kind: 'link' | 'project' }[] = []
    const ids = new Set(visible.map(t => t.id))
    visible.forEach(t => {
      if (t.projectId && projects.some(p => p.id === t.projectId)) e.push({ a: t.projectId, b: t.id, kind: 'project' })
      t.links.forEach(l => { if (ids.has(l) && !e.some(x => (x.a === l && x.b === t.id))) e.push({ a: t.id, b: l, kind: 'link' }) })
    })
    return e
  }, [visible, projects])

  const anchor = (id: string) => {
    const n = pos.current.get(id)!
    const w = n.kind === 'project' ? CASE_W : NOTE_W
    return { x: n.x + w / 2, y: n.y + 14 }
  }
  const pathFor = (a: string, b: string) => {
    const p = anchor(a), q = anchor(b)
    const d = Math.hypot(q.x - p.x, q.y - p.y)
    const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2 + Math.min(140, d * 0.18)
    return `M${p.x},${p.y} Q${mx},${my} ${q.x},${q.y}`
  }
  const redraw = () => {
    svg.current?.querySelectorAll<SVGPathElement>('path[data-a]').forEach(el => el.setAttribute('d', pathFor(el.dataset.a!, el.dataset.b!)))
  }

  // pan the wall
  useEffect(() => {
    const vp = viewport.current!
    const startX = -(W * zoom - vp.clientWidth) / 2, startY = -60
    gsap.set(pan.current, { x: Math.min(0, startX), y: startY })
    const [d] = Draggable.create(pan.current, { type: 'x,y', trigger: vp.querySelector('.ib-wall'), inertia: true, edgeResistance: 0.8, dragResistance: 0.05, cursor: 'grab', activeCursor: 'grabbing' })
    return () => { d.kill() }
  }, [])

  // zoom
  useEffect(() => { gsap.to(zoomEl.current, { scale: zoom, duration: 0.6, ease: 'ink' }) }, [zoom])
  useEffect(() => {
    const vp = viewport.current!
    const wheel = (e: WheelEvent) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); e.stopPropagation(); setZoom(z => Math.max(0.35, Math.min(1.4, z - e.deltaY * 0.0015))) }
    vp.addEventListener('wheel', wheel, { passive: false })
    return () => vp.removeEventListener('wheel', wheel)
  }, [])

  // draggable notes
  useEffect(() => {
    const els = zoomEl.current!.querySelectorAll<HTMLElement>('[data-node]')
    const ds: Draggable[] = []
    els.forEach(el => {
      const id = el.dataset.node!
      const n = pos.current.get(id)!
      gsap.set(el, { x: n.x, y: n.y, rotation: n.r })
      const [d] = Draggable.create(el, {
        type: 'x,y', zIndexBoost: true, bounds: { minX: 0, minY: 0, maxX: W - (n.kind === 'project' ? CASE_W : NOTE_W), maxY: H - 160 },
        onPress() { gsap.to(el, { scale: 1.06, rotation: 0, boxShadow: '0 40px 60px -20px rgba(0,0,0,0.95)', duration: 0.3 }) },
        onDrag() { const m = pos.current.get(id)!; m.x = this.x; m.y = this.y; redraw() },
        onRelease() { const m = pos.current.get(id)!; gsap.to(el, { scale: 1, rotation: m.r, boxShadow: '0 18px 30px -14px rgba(0,0,0,0.9)', duration: 0.6, ease: 'back.out(2)' }) },
        onDragEnd() {
          const m = pos.current.get(id)!
          if (m.kind === 'task') update(id, { board: { x: Math.round(m.x), y: Math.round(m.y), r: m.r } })
          else updateProject(id, { board: { x: Math.round(m.x), y: Math.round(m.y) } })
        },
        onClick() {
          if (m().kind !== 'task') return
          const c = connectRef.current
          if (c === false) open(id)
          else if (c === null) { setConnect(id); connectRef.current = id }
          else if (c !== id) { link(c, id); toast({ kind: 'info', title: 'Red string tied', body: 'Two tasks are now connected on the board' }); setConnect(null); connectRef.current = null }
        },
      })
      const m = () => pos.current.get(id)!
      ds.push(d)
    })
    redraw()
    if (!reducedMotion() && !entered.current) {
      entered.current = true
      gsap.from(els, { y: '-=260', opacity: 0, rotation: () => gsap.utils.random(-25, 25), duration: 1.1, stagger: 0.035, ease: 'bounce.out', clearProps: 'opacity' })
      gsap.from(zoomEl.current!.querySelectorAll('.ib-pin'), { scale: 0, duration: 0.5, stagger: 0.035, delay: 0.9, ease: 'back.out(4)' })
      gsap.fromTo(svg.current!.querySelectorAll('path[data-a]'), { drawSVG: '0%' }, { drawSVG: '100%', duration: 1.2, stagger: 0.05, delay: 1.2, ease: 'quill' })
    }
    return () => ds.forEach(d => d.kill())
  }, [nodes])

  const connectRef = useRef(connect)
  useEffect(() => { connectRef.current = connect }, [connect])

  // flashlight
  const onMove = (e: React.PointerEvent) => {
    const r = viewport.current!.getBoundingClientRect()
    viewport.current!.style.setProperty('--lx', `${e.clientX - r.left}px`)
    viewport.current!.style.setProperty('--ly', `${e.clientY - r.top}px`)
  }

  const arrange = () => {
    visible.forEach(t => update(t.id, { board: undefined }))
    toast({ kind: 'info', title: 'Board rearranged', body: 'Notes regrouped around their cases' })
  }

  const related = (id: string) => hover && (hover === id || edges.some(e => (e.a === hover && e.b === id) || (e.b === hover && e.a === id)))

  return (
    <div className="relative">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button onClick={() => setConnect(c => (c === false ? null : false))} className={cn('btn', connect !== false && 'btn-primary')}><Link2 size={18} />{connect === false ? 'Tie red string' : connect === null ? 'Pick the first note' : 'Now pick the second'}</button>
        <button onClick={arrange} className="btn"><Shuffle size={18} />Rearrange</button>
        <div className="ml-auto flex items-center gap-1 rounded-xl border border-white/10 p-1">
          <button className="btn btn-icon btn-ghost btn-sm" aria-label="Zoom out" onClick={() => setZoom(z => Math.max(0.35, z - 0.12))}><Minus size={18} /></button>
          <span className="w-14 text-center font-mono text-sm tabular text-bone-300">{Math.round(zoom * 100)}%</span>
          <button className="btn btn-icon btn-ghost btn-sm" aria-label="Zoom in" onClick={() => setZoom(z => Math.min(1.4, z + 0.12))}><Plus size={18} /></button>
          <button className="btn btn-icon btn-ghost btn-sm" aria-label="Reset zoom" onClick={() => setZoom(0.62)}><Maximize size={17} /></button>
        </div>
      </div>

      <div ref={viewport} onPointerMove={onMove} className="relative h-[76dvh] min-h-[560px] overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#0d0a09]" style={{ '--lx': '50%', '--ly': '40%' } as React.CSSProperties}>
        <div ref={pan} className="absolute left-0 top-0" style={{ width: W, height: H }}>
          <div ref={zoomEl} className="relative origin-top-left" style={{ width: W, height: H }}>
            <div className="ib-wall absolute inset-0" style={{ backgroundImage: `linear-gradient(rgba(13,10,9,0.86), rgba(13,10,9,0.9)), url(${IMG.board_red_room})`, backgroundSize: 'cover', filter: 'saturate(0.6)' }}>
              <div className="absolute inset-0 opacity-[0.06]" style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,0.6) 1px, transparent 1px)', backgroundSize: '22px 22px' }} />
              <p className="t-type pointer-events-none absolute left-10 top-8 select-none text-3xl text-bone-200/20">CASE BOARD · {users[me].name.toUpperCase()} · {format(new Date(), 'dd.MM.yyyy')}</p>
            </div>
            <svg ref={svg} className="pointer-events-none absolute inset-0 overflow-visible" width={W} height={H}>
              <defs><filter id="ib-sh"><feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#000" floodOpacity="0.8" /></filter></defs>
              {edges.map(e => {
                const lit = !hover || hover === e.a || hover === e.b
                return (
                  <path key={e.a + e.b} data-a={e.a} data-b={e.b} fill="none" filter="url(#ib-sh)"
                    stroke={e.kind === 'link' ? '#d4162c' : '#b0101f'} strokeWidth={e.kind === 'link' ? 3.2 : 2.2} strokeDasharray={e.kind === 'project' ? '1 0' : undefined}
                    style={{ opacity: lit ? 1 : 0.15, transition: 'opacity 0.35s', pointerEvents: connect !== false && e.kind === 'link' ? 'stroke' : 'none', cursor: 'pointer' }}
                    onClick={() => { unlink(e.a, e.b); toast({ kind: 'info', title: 'String cut', body: 'Those tasks are no longer connected' }) }} />
                )
              })}
            </svg>
            {projects.map(p => (
              <div key={p.id} data-node={p.id} onPointerEnter={() => setHover(p.id)} onPointerLeave={() => setHover(null)}
                className={cn('absolute left-0 top-0 rounded-[6px] p-4 transition-opacity duration-300', hover && !related(p.id) && 'opacity-40')}
                style={{ width: CASE_W, background: 'linear-gradient(160deg,#d9c79f,#bfa877)', color: '#20180f', boxShadow: '0 18px 30px -14px rgba(0,0,0,0.9)' }}>
                <span className="ib-pin absolute -top-2 left-1/2 h-6 w-6 -translate-x-1/2 rounded-full" style={{ background: 'radial-gradient(circle at 35% 30%, #ffb3b3, #c4162c 55%, #5a0710)', boxShadow: '0 4px 6px rgba(0,0,0,0.6)' }} />
                <p className="t-type text-sm tracking-widest text-[#5a4630]">CASE FILE</p>
                <div className="mt-2 aspect-[4/3] overflow-hidden rounded-sm border-[6px] border-[#f3ecdc] shadow-md" style={{ transform: 'rotate(-2deg)' }}>
                  <img src={IMG[p.cover as keyof typeof IMG] ?? IMG.cologne} alt="" className="h-full w-full object-cover grade-mono" draggable={false} />
                </div>
                <p className="mt-3 text-2xl font-bold leading-tight tracking-tight">{p.name}</p>
                {p.deadline && <p className="t-type mt-1 text-base text-[#6b5236]">DUE {format(new Date(p.deadline), 'dd MMM yyyy').toUpperCase()}</p>}
                <span className="t-jp absolute bottom-3 right-3 grid h-12 w-12 place-items-center rounded-md border-2 border-[#9c1020] text-2xl text-[#9c1020]" style={{ transform: 'rotate(-10deg)' }}>{p.kanji}</span>
              </div>
            ))}
            {visible.map(t => {
              const done = t.status === 'done'
              const over = isOverdue(t)
              const picked = connect === t.id
              return (
                <div key={t.id} data-node={t.id} onPointerEnter={() => setHover(t.id)} onPointerLeave={() => setHover(null)}
                  className={cn('absolute left-0 top-0 rounded-[3px] px-4 pb-4 pt-6 transition-opacity duration-300', hover && !related(t.id) && 'opacity-40', picked && 'ring-4 ring-blood-500')}
                  style={{ width: NOTE_W, background: done ? '#cfc6b4' : '#ece4d2', color: '#1b1510', boxShadow: '0 18px 30px -14px rgba(0,0,0,0.9)', backgroundImage: 'repeating-linear-gradient(180deg, transparent 0 25px, rgba(86,8,18,0.12) 25px 26px)' }}>
                  <span className="ib-pin absolute -top-2 left-1/2 h-5 w-5 -translate-x-1/2 rounded-full" style={{ background: 'radial-gradient(circle at 35% 30%, #ffb3b3, #c4162c 55%, #5a0710)', boxShadow: '0 4px 6px rgba(0,0,0,0.6)' }} />
                  <div className="flex items-start justify-between gap-2">
                    <span className="t-type text-sm" style={{ color: over ? '#b0101f' : '#6b5a48' }}>{t.dueDate ? format(new Date(t.dueDate), 'dd.MM') : 'NO DATE'}{over ? ' · LATE' : ''}</span>
                    <span className="t-jp grid h-8 w-8 shrink-0 place-items-center rounded border-2 text-base" style={{ borderColor: PRIORITY[t.priority].color === '#c9c0ae' ? '#6b5a48' : PRIORITY[t.priority].color, color: t.priority === 'fatal' ? '#b0101f' : '#4a3d30', transform: 'rotate(6deg)' }}>{PRIORITY[t.priority].kanji}</span>
                  </div>
                  <p className="mt-2 text-lg font-semibold leading-snug">{t.title}</p>
                  <div className="mt-3 flex gap-1.5">
                    {t.assignees.map(a => <span key={a} className="t-hand rounded-full px-2 text-xl leading-tight" style={{ background: `${USERS_META[a].color}2a`, color: USERS_META[a].deep }}>{users[a].name}</span>)}
                  </div>
                  {done && <span className="t-type pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-12 rounded border-4 border-[#b0101f] px-3 py-1 text-3xl text-[#b0101f] opacity-80">SEALED</span>}
                </div>
              )
            })}
          </div>
        </div>
        <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(circle 420px at var(--lx) var(--ly), rgba(255,214,170,0.07), rgba(0,0,0,0.5) 70%)' }} />
        {nodes.size === 0 && (
          <div className="absolute inset-0 grid place-items-center p-6 text-center">
            <div className="max-w-md rotate-[-1.5deg] rounded-sm bg-[#efe6d2] px-8 py-7 text-ink-900 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.9)]">
              <p className="t-type text-2xl">CASE FILE: EMPTY</p>
              <p className="mt-3 text-base text-ink-700">The wall is bare. Every open task and project you write gets pinned here, ready to be tied together with red string.</p>
              <button className="btn btn-primary mt-5" onClick={() => useUI.getState().openQuickAdd()}>Write the first task</button>
            </div>
          </div>
        )}
        <div className="pointer-events-none absolute bottom-4 left-4 rounded-xl bg-ink-950/80 px-4 py-2.5 text-sm text-bone-300 backdrop-blur">
          Drag notes to rearrange. Pull the wall to move. Hold Ctrl and scroll to zoom. Click a note to open it.
        </div>
      </div>
    </div>
  )
}

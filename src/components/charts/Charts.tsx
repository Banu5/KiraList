import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { gsap, reducedMotion } from '@/lib/gsap'
import { cn } from '@/lib/utils'

/** Validated on #111115 (dark): crimson and gold pass lightness, chroma, CVD and contrast checks. */
export const SERIES = { banis: '#e5384b', hex: '#c4923a' } as const
const AXIS = '#a39a8a'
const GRID = 'rgba(235,228,214,0.07)'
const FONT = '600 15px "Manrope Variable", sans-serif'

function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(600)
  useLayoutEffect(() => {
    const el = ref.current!
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

export interface Series { key: string; label: string; color: string; values: number[] }

export function Legend({ series }: { series: { label: string; color: string }[] }) {
  return (
    <div className="flex flex-wrap gap-5 text-sm font-semibold text-bone-200">
      {series.map(s => <span key={s.label} className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded-[3px]" style={{ background: s.color }} />{s.label}</span>)}
    </div>
  )
}

function Tip({ x, y, children, w }: { x: number; y: number; children: ReactNode; w: number }) {
  const left = Math.min(Math.max(x, 90), w - 90)
  return (
    <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-xl border border-white/10 bg-ink-800/95 px-3.5 py-2.5 text-sm shadow-xl backdrop-blur" style={{ left, top: y - 12 }}>
      {children}
    </div>
  )
}

export function ChartFrame({ title, note, children, table, series }: { title: string; note?: string; children: ReactNode; table: { head: string[]; rows: (string | number)[][] }; series?: { label: string; color: string }[] }) {
  const [showTable, setShowTable] = useState(false)
  return (
    <figure className="min-w-0 rounded-[26px] border border-white/[0.07] bg-ink-900/50 p-5 md:p-7">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <figcaption className="text-xl font-bold text-bone-50">{title}</figcaption>
          {note && <p className="text-base font-medium text-bone-400">{note}</p>}
        </div>
        <div className="flex items-center gap-4">
          {series && series.length > 1 && <Legend series={series} />}
          <button onClick={() => setShowTable(s => !s)} className="ink-link text-sm font-semibold text-bone-300 hover:text-bone-50" aria-pressed={showTable}>{showTable ? 'Show chart' : 'Show table'}</button>
        </div>
      </div>
      {showTable ? (
        <div className="max-h-[360px] overflow-auto" data-lenis-prevent>
          <table className="w-full text-left text-sm">
            <thead><tr>{table.head.map(h => <th key={h} className="sticky top-0 border-b border-white/10 bg-ink-900 py-2 pr-4 font-bold text-bone-300">{h}</th>)}</tr></thead>
            <tbody>{table.rows.map((r, i) => <tr key={i} className="border-b border-white/[0.05]">{r.map((c, j) => <td key={j} className="py-2 pr-4 tabular text-bone-100">{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : children}
    </figure>
  )
}

/* ---------- Line chart with crosshair, direct end labels ---------- */
export function LineChart({ labels, series, height = 300, fmt = (v: number) => String(v) }: { labels: string[]; series: Series[]; height?: number; fmt?: (v: number) => string }) {
  const [ref, w] = useWidth()
  const svg = useRef<SVGSVGElement>(null)
  const [hover, setHover] = useState<number | null>(null)
  const pad = { l: 40, r: 70, t: 20, b: 40 }
  const iw = w - pad.l - pad.r, ih = height - pad.t - pad.b
  const max = Math.max(1, ...series.flatMap(s => s.values))
  const nice = Math.ceil(max / 2) * 2
  const x = (i: number) => pad.l + (labels.length < 2 ? iw / 2 : (i / (labels.length - 1)) * iw)
  const y = (v: number) => pad.t + ih - (v / nice) * ih
  const ticks = [0, nice / 2, nice]
  const every = Math.ceil(labels.length / Math.max(2, Math.floor(iw / 90)))

  useEffect(() => {
    if (reducedMotion() || !svg.current) return
    const ctx = gsap.context(() => gsap.fromTo(svg.current!.querySelectorAll('.ln'), { drawSVG: '0%' }, { drawSVG: '100%', duration: 1.6, ease: 'quill', stagger: 0.15, scrollTrigger: { trigger: svg.current, start: 'top 85%', once: true } }))
    return () => ctx.revert()
  }, [labels.length, series.length])

  const onMove = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect()
    const px = e.clientX - r.left - pad.l
    const i = Math.round((px / iw) * (labels.length - 1))
    setHover(Math.max(0, Math.min(labels.length - 1, i)))
  }
  const path = (vals: number[]) => vals.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ')
  // direct end labels, pushed apart so they never collide
  const ends = series.map(s => ({ key: s.key, y: y(s.values[s.values.length - 1]) + 5 })).sort((a, b) => a.y - b.y)
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 20) ends[i].y = ends[i - 1].y + 20
  const overflow = ends.length ? Math.max(0, ends[ends.length - 1].y - (pad.t + ih + 5)) : 0
  ends.forEach(e => (e.y -= overflow))
  const endY = (k: string) => ends.find(e => e.key === k)!.y

  return (
    <div ref={ref} className="relative w-full min-w-0">
      <svg ref={svg} width={w} height={height} onPointerMove={onMove} onPointerLeave={() => setHover(null)} role="img" aria-label={`Line chart: ${series.map(s => s.label).join(' and ')}`} className="block touch-pan-y">
        {ticks.map(t => <g key={t}><line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} stroke={GRID} /><text x={pad.l - 10} y={y(t) + 5} textAnchor="end" fill={AXIS} style={{ font: FONT }}>{fmt(t)}</text></g>)}
        {labels.map((l, i) => i % every === 0 && <text key={i} x={x(i)} y={height - 12} textAnchor="middle" fill={AXIS} style={{ font: FONT }}>{l}</text>)}
        {series.map(s => (
          <g key={s.key}>
            <path d={`${path(s.values)} L${x(s.values.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill={s.color} opacity={0.06} />
            <path className="ln" d={path(s.values)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            <text x={x(s.values.length - 1) + 10} y={endY(s.key)} fill="#ebe4d6" style={{ font: FONT }}>{s.label}</text>
          </g>
        ))}
        {hover != null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} stroke="rgba(235,228,214,0.35)" strokeDasharray="3 4" />
            {series.map(s => <circle key={s.key} cx={x(hover)} cy={y(s.values[hover])} r={5} fill={s.color} stroke="#111115" strokeWidth={2} />)}
          </g>
        )}
      </svg>
      {hover != null && (
        <Tip x={x(hover)} y={Math.min(...series.map(s => y(s.values[hover])))} w={w}>
          <p className="font-bold text-bone-50">{labels[hover]}</p>
          {series.map(s => <p key={s.key} className="flex items-center gap-2 text-bone-200"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />{s.label}: <b className="tabular text-bone-50">{fmt(s.values[hover])}</b></p>)}
        </Tip>
      )}
    </div>
  )
}

/* ---------- Grouped vertical bars ---------- */
export function GroupedBars({ labels, series, height = 280, fmt = (v: number) => String(v) }: { labels: string[]; series: Series[]; height?: number; fmt?: (v: number) => string }) {
  const [ref, w] = useWidth()
  const svg = useRef<SVGSVGElement>(null)
  const [hover, setHover] = useState<number | null>(null)
  const pad = { l: 40, r: 10, t: 24, b: 40 }
  const iw = w - pad.l - pad.r, ih = height - pad.t - pad.b
  const max = Math.max(1, ...series.flatMap(s => s.values))
  const nice = Math.ceil(max / 4) * 4
  const band = iw / labels.length
  const bw = Math.min(28, (band * 0.7 - (series.length - 1) * 2) / series.length)
  const y = (v: number) => pad.t + ih - (v / nice) * ih

  useEffect(() => {
    if (reducedMotion() || !svg.current) return
    const ctx = gsap.context(() => gsap.from(svg.current!.querySelectorAll('.br'), { scaleY: 0, transformOrigin: '50% 100%', duration: 1, stagger: 0.03, ease: 'ink', scrollTrigger: { trigger: svg.current, start: 'top 85%', once: true } }))
    return () => ctx.revert()
  }, [labels.length])

  return (
    <div ref={ref} className="relative w-full min-w-0">
      <svg ref={svg} width={w} height={height} role="img" aria-label={`Bar chart by ${labels.length} periods`} className="block">
        {[0, nice / 2, nice].map(t => <g key={t}><line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} stroke={GRID} /><text x={pad.l - 10} y={y(t) + 5} textAnchor="end" fill={AXIS} style={{ font: FONT }}>{fmt(t)}</text></g>)}
        {labels.map((l, i) => {
          const gx = pad.l + i * band + (band - (bw * series.length + 2 * (series.length - 1))) / 2
          return (
            <g key={i} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
              <rect x={pad.l + i * band} y={pad.t} width={band} height={ih} fill={hover === i ? 'rgba(235,228,214,0.04)' : 'transparent'} />
              {series.map((s, k) => {
                const h = Math.max(0, ih - (y(s.values[i]) - pad.t))
                return <rect key={s.key} className="br" x={gx + k * (bw + 2)} y={y(s.values[i])} width={bw} height={h} rx={4} fill={s.color} opacity={hover == null || hover === i ? 1 : 0.45} style={{ transition: 'opacity 0.25s' }} />
              })}
              <text x={pad.l + i * band + band / 2} y={height - 12} textAnchor="middle" fill={AXIS} style={{ font: FONT }}>{l}</text>
            </g>
          )
        })}
      </svg>
      {hover != null && (
        <Tip x={pad.l + hover * band + band / 2} y={Math.min(...series.map(s => y(s.values[hover])))} w={w}>
          <p className="font-bold text-bone-50">{labels[hover]}</p>
          {series.map(s => <p key={s.key} className="flex items-center gap-2 text-bone-200"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />{s.label}: <b className="tabular text-bone-50">{fmt(s.values[hover])}</b></p>)}
        </Tip>
      )}
    </div>
  )
}

/* ---------- Horizontal bars, labelled ---------- */
export function HBars({ rows, color = 'var(--accent)', fmt = (v: number) => String(v) }: { rows: { label: string; value: number; sub?: string }[]; color?: string; fmt?: (v: number) => string }) {
  const ref = useRef<HTMLDivElement>(null)
  const max = Math.max(1, ...rows.map(r => r.value))
  useEffect(() => {
    if (reducedMotion() || !ref.current) return
    const ctx = gsap.context(() => gsap.from(ref.current!.querySelectorAll('.hb'), { scaleX: 0, transformOrigin: '0% 50%', duration: 1.2, stagger: 0.06, ease: 'ink', scrollTrigger: { trigger: ref.current, start: 'top 85%', once: true } }))
    return () => ctx.revert()
  }, [rows.length])
  return (
    <div ref={ref} className="space-y-4">
      {rows.map(r => (
        <div key={r.label} className="group">
          <div className="mb-1.5 flex items-baseline justify-between gap-3">
            <span className="font-semibold text-bone-100">{r.label}</span>
            <span className="tabular text-bone-200">{fmt(r.value)}{r.sub && <span className="ml-2 text-sm text-bone-400">{r.sub}</span>}</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-white/[0.05]"><div className="hb h-full rounded-full transition-[filter] group-hover:brightness-125" style={{ width: `${(r.value / max) * 100}%`, background: color }} /></div>
        </div>
      ))}
    </div>
  )
}

/* ---------- Heatmap (sequential, one hue) ---------- */
export function Heatmap({ rows, cols, data, fmt = (v: number) => String(v) }: { rows: string[]; cols: string[]; data: number[][]; fmt?: (v: number) => string }) {
  const [hover, setHover] = useState<[number, number] | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const max = Math.max(1, ...data.flat())
  useEffect(() => {
    if (reducedMotion() || !ref.current) return
    const ctx = gsap.context(() => gsap.from(ref.current!.querySelectorAll('.hm'), { opacity: 0, scale: 0.4, duration: 0.5, stagger: { each: 0.004, from: 'random' }, scrollTrigger: { trigger: ref.current, start: 'top 85%', once: true } }))
    return () => ctx.revert()
  }, [])
  return (
    <div ref={ref} className="overflow-x-auto" data-lenis-prevent-touch>
      <div className="inline-grid min-w-full gap-[3px]" style={{ gridTemplateColumns: `52px repeat(${cols.length}, minmax(20px, 1fr))` }}>
        <span />
        {cols.map((c, j) => <span key={j} className="text-center text-xs text-bone-500">{j % 3 === 0 ? c : ''}</span>)}
        {rows.map((r, i) => (
          <Fragment key={r}>
            <span className="self-center pr-2 text-sm font-semibold text-bone-300">{r}</span>
            {cols.map((c, j) => {
              const v = data[i][j]
              const a = v ? 0.15 + (v / max) * 0.85 : 0.04
              return (
                <span key={`${i}-${j}`} onPointerEnter={() => setHover([i, j])} onPointerLeave={() => setHover(null)}
                  className={cn('hm relative aspect-square rounded-[4px] transition-transform duration-200 hover:scale-125', hover && hover[0] === i && hover[1] === j && 'z-10 ring-2 ring-bone-50')}
                  style={{ background: v ? `color-mix(in oklab, var(--accent) ${Math.round(a * 100)}%, #111115)` : 'rgba(235,228,214,0.04)' }}
                  aria-label={`${r} ${c}: ${fmt(v)}`} />
              )
            })}
          </Fragment>
        ))}
      </div>
      <p className="mt-3 h-6 text-sm text-bone-300">{hover ? <><b className="text-bone-50">{rows[hover[0]]}, {cols[hover[1]]}</b>: {fmt(data[hover[0]][hover[1]])}</> : 'Hover a cell for the count. Brighter means more.'}</p>
    </div>
  )
}

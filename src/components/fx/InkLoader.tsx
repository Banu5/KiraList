import { cn } from '@/lib/utils'

/** Inline loader: a nib writes a line of script, lifts, and writes it again. No spinners. */
export function InkLoader({ label = 'Writing', className }: { label?: string; className?: string }) {
  return (
    <div className={cn('inline-flex flex-col items-center gap-3', className)} role="status" aria-live="polite">
      <svg width="180" height="54" viewBox="0 0 180 54" fill="none" aria-hidden>
        <path
          d="M6 36c10-18 18-22 22-14s-6 18 2 16 12-22 20-20-4 22 4 20 10-18 16-18 0 18 8 17 10-20 18-19-2 19 6 18 12-16 18-16 2 15 8 15 10-12 16-12 8 6 16 2"
          stroke="var(--accent)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"
          style={{ strokeDasharray: 520, strokeDashoffset: 520, animation: 'ink-write 2.2s cubic-bezier(0.65,0,0.35,1) infinite' }}
        />
        <circle r="3" fill="var(--color-bone-50)" style={{ offsetPath: "path('M6 36c10-18 18-22 22-14s-6 18 2 16 12-22 20-20-4 22 4 20 10-18 16-18 0 18 8 17 10-20 18-19-2 19 6 18 12-16 18-16 2 15 8 15 10-12 16-12 8 6 16 2')", animation: 'ink-nib 2.2s cubic-bezier(0.65,0,0.35,1) infinite' } as React.CSSProperties} />
      </svg>
      <span className="t-hand text-2xl text-bone-300">{label}<span className="inline-block w-6 text-left animate-pulse">...</span></span>
      <style>{`
        @keyframes ink-write { 0% { stroke-dashoffset: 520; opacity: 1 } 70% { stroke-dashoffset: 0; opacity: 1 } 90%,100% { stroke-dashoffset: 0; opacity: 0 } }
        @keyframes ink-nib { 0% { offset-distance: 0%; opacity: 1 } 70% { offset-distance: 100%; opacity: 1 } 80%,100% { offset-distance: 100%; opacity: 0 } }
      `}</style>
    </div>
  )
}

export function PageLoader() {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <InkLoader label="Turning the page" />
    </div>
  )
}

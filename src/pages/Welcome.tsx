import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { Scene, sceneParallax } from '@/components/brand/Scene'
import { Sigil } from '@/components/brand/Logo'
import { Problem } from '@/components/account/parts'
import { openCloud, useCloud } from '@/cloud/useCloud'

/** Shown for the moment it takes to open the notebook, and when that did not work. */
export default function Welcome() {
  const trouble = useCloud(s => s.trouble)
  const root = useRef<HTMLDivElement>(null)
  const [slow, setSlow] = useState(false)
  useEffect(() => { const t = setTimeout(() => setSlow(true), 500); return () => clearTimeout(t) }, [])
  return (
    <div ref={root} onPointerMove={sceneParallax} className="relative min-h-[100dvh] overflow-hidden bg-ink-950">
      <Scene />
      <main className="relative z-10 mx-auto flex min-h-[100dvh] max-w-[440px] flex-col items-center justify-center px-5 py-8 text-center">
        <Sigil size={60} draw />
        <h1 className="t-gothic mt-3 text-[clamp(56px,9vw,120px)] leading-none text-bone-50">KiraList</h1>
        {trouble ? (
          <div className="mt-8 w-full space-y-4 rounded-[26px] border border-white/10 bg-ink-900/90 p-5 sm:p-7">
            <Problem>{trouble}</Problem>
            <button className="btn btn-primary w-full" onClick={() => void openCloud()}>Try again</button>
          </div>
        ) : <p role="status" className={cn('mt-6 text-lg font-medium text-bone-300 transition-opacity', slow ? 'opacity-100' : 'opacity-0')}>Opening your notebook</p>}
      </main>
    </div>
  )
}

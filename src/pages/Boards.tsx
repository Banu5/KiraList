import { useMemo, useState } from 'react'
import { useStore } from '@/store/useStore'
import { IMG } from '@/lib/constants'
import { mine, sharedOnly } from '@/lib/tasks'
import { cn } from '@/lib/utils'
import { PageHero } from '@/components/kit/PageHero'
import { InvestigationBoard } from '@/components/views/InvestigationBoard'

export default function Boards() {
  const me = useStore(s => s.currentUser)!
  const tasks = useStore(s => s.tasks)
  const [scope, setScope] = useState<'all' | 'mine' | 'shared'>('all')
  const list = useMemo(() => {
    if (scope === 'mine') return mine(tasks, me).filter(t => t.scope === 'personal')
    if (scope === 'shared') return sharedOnly(tasks)
    return [...new Map([...mine(tasks, me), ...sharedOnly(tasks)].map(t => [t.id, t])).values()]
  }, [tasks, me, scope])

  return (
    <div>
      <PageHero variant="wide" title="Investigation" kanji="盤" note="every thread leads somewhere" img={IMG.board_red_wall} imgClass="grade opacity-70" />
      <div className="mx-auto max-w-[1600px] px-5 pb-10 md:px-10">
        <div className="mb-5 flex flex-wrap items-center gap-2" role="group" aria-label="Whose tasks">
          {(['all', 'mine', 'shared'] as const).map(s => (
            <button key={s} aria-pressed={scope === s} onClick={() => setScope(s)} className={cn('chip min-h-[40px] px-4 text-sm transition-colors', scope === s ? 'border-white/30 bg-white/10 text-bone-50' : 'hover:text-bone-50')}>
              {s === 'all' ? 'Everything I can see' : s === 'mine' ? 'Only my personal tasks' : 'Only shared tasks'}
            </button>
          ))}
        </div>
        <InvestigationBoard key={scope} tasks={list} />
      </div>
    </div>
  )
}

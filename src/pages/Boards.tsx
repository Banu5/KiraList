import { useMemo, useState } from 'react'
import { Network, Columns3 } from 'lucide-react'
import { useStore } from '@/store/useStore'
import { IMG } from '@/lib/constants'
import { mine, sharedOnly } from '@/lib/tasks'
import { cn } from '@/lib/utils'
import { PageHero } from '@/components/kit/PageHero'
import { InvestigationBoard } from '@/components/views/InvestigationBoard'
import { KanbanView } from '@/components/views/KanbanView'

export default function Boards() {
  const me = useStore(s => s.currentUser)!
  const tasks = useStore(s => s.tasks)
  const [board, setBoard] = useState<'case' | 'kanban'>('case')
  const [scope, setScope] = useState<'all' | 'mine' | 'shared'>('all')
  const list = useMemo(() => {
    if (scope === 'mine') return mine(tasks, me).filter(t => t.scope === 'personal')
    if (scope === 'shared') return sharedOnly(tasks)
    return [...new Map([...mine(tasks, me), ...sharedOnly(tasks)].map(t => [t.id, t])).values()]
  }, [tasks, me, scope])
  const kanbanList = list.filter(t => t.status !== 'done' || (t.completedAt && Date.now() - new Date(t.completedAt).getTime() < 5 * 864e5))

  return (
    <div>
      <PageHero variant="wide" title="Boards" kanji="盤" note="every thread leads somewhere" img={IMG.board_red_wall} imgClass="grade opacity-70">
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setBoard('case')} className={cn('btn', board === 'case' && 'btn-primary')}><Network size={18} />Investigation board</button>
          <button onClick={() => setBoard('kanban')} className={cn('btn', board === 'kanban' && 'btn-primary')}><Columns3 size={18} />Kanban</button>
        </div>
      </PageHero>
      <div className="mx-auto max-w-[1600px] px-5 pb-10 md:px-10">
        <div className="mb-5 flex flex-wrap items-center gap-2" role="tablist" aria-label="Board scope">
          {(['all', 'mine', 'shared'] as const).map(s => (
            <button key={s} role="tab" aria-selected={scope === s} onClick={() => setScope(s)} className={cn('chip min-h-[40px] px-4 text-sm transition-colors', scope === s ? 'border-white/30 bg-white/10 text-bone-50' : 'hover:text-bone-50')}>
              {s === 'all' ? 'Everything I can see' : s === 'mine' ? 'Only my personal tasks' : 'Only shared tasks'}
            </button>
          ))}
        </div>
        <div key={board + scope} style={{ animation: 'pop-in 0.5s var(--ease-ink)' }}>
          {board === 'case' ? <InvestigationBoard tasks={list} /> : <KanbanView tasks={kanbanList} scope={scope === 'shared' ? 'shared' : 'personal'} />}
        </div>
      </div>
    </div>
  )
}

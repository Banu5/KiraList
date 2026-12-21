import { useMemo, useState } from 'react'
import { useStore } from '@/store/useStore'
import { IMG } from '@/lib/constants'
import { whose, type Whose } from '@/lib/tasks'
import { PageHero } from '@/components/kit/PageHero'
import { InvestigationBoard } from '@/components/views/InvestigationBoard'
import { WhoseFilter } from '@/components/tasks/Pick'

export default function Boards() {
  const me = useStore(s => s.currentUser)!
  const tasks = useStore(s => s.tasks)
  const [show, setShow] = useState<Whose>('all')
  const list = useMemo(() => whose(tasks, me, show), [tasks, me, show])

  return (
    <div>
      <PageHero variant="wide" title="Investigation" kanji="盤" note="every thread leads somewhere" img={IMG.board_red_wall} imgClass="grade opacity-70" />
      <div className="mx-auto max-w-[1600px] px-5 pb-10 md:px-10">
        <WhoseFilter value={show} onChange={setShow} className="mb-5 w-full sm:w-fit" />
        <InvestigationBoard key={show} tasks={list} />
      </div>
    </div>
  )
}

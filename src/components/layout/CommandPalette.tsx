import { useCloud } from '@/cloud/useCloud'
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Command } from 'cmdk'
import { Dialog as D } from 'radix-ui'
import { Plus, Crosshair, Repeat2, FolderKanban, Target, Search } from 'lucide-react'
import { useStore, other } from '@/store/useStore'
import { useUI } from '@/store/useUI'
import { FLAT_NAV } from './nav'
import { mine, sharedOnly, dueLabel } from '@/lib/tasks'
import { PriorityTag } from '@/components/kit'
import { useSwitchUser } from './UserMenu'

const item = 'flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-base text-bone-200 outline-none data-[selected=true]:bg-white/[0.07] data-[selected=true]:text-bone-50'
const group = '[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:text-bone-500'

export function CommandPalette() {
  const open = useUI(s => s.commandOpen)
  const setOpen = useUI(s => s.setCommand)
  const openQuickAdd = useUI(s => s.openQuickAdd)
  const me = useStore(s => s.currentUser)!
  const users = useStore(s => s.users)
  const tasks = useStore(s => s.tasks)
  const projects = useStore(s => s.projects)
  const goals = useStore(s => s.goals)
  const nav = useNavigate()
  const switchUser = useSwitchUser()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest('input, textarea, select, [contenteditable="true"]')
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen(!useUI.getState().commandOpen) }
      else if (!typing && e.key === '/') { e.preventDefault(); setOpen(true) }
      else if (!typing && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'n' && !useUI.getState().quickAddOpen) { e.preventDefault(); openQuickAdd() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const run = (fn: () => void) => { setOpen(false); setTimeout(fn, 60) }
  const onDevice = useCloud(s => s.phase === 'device')
  const visible = [...mine(tasks, me), ...sharedOnly(tasks).filter(t => !t.assignees.includes(me))].filter(t => t.status !== 'done')

  return (
    <D.Root open={open} onOpenChange={setOpen}>
      <D.Portal>
        <D.Overlay className="k-overlay fixed inset-0 z-[100] bg-ink-950/70 backdrop-blur-[3px]" />
        <D.Content aria-describedby={undefined} className="k-dialog fixed left-1/2 top-[38%] z-[101] w-[min(94vw,680px)] overflow-hidden rounded-3xl border border-white/10 bg-ink-850/95 shadow-[0_50px_100px_-20px_rgba(0,0,0,0.95)] backdrop-blur-2xl">
          <D.Title className="sr-only">Search KiraList</D.Title>
          <Command loop label="Search KiraList">
            <div className="flex items-center gap-3 border-b border-white/[0.07] px-5">
              <Search size={20} className="text-bone-400" />
              <Command.Input autoFocus placeholder="Search or type a command" className="h-16 w-full bg-transparent text-lg text-bone-50 outline-none placeholder:text-bone-500" />
            </div>
            <Command.List className="max-h-[56vh] overflow-y-auto p-2" data-lenis-prevent>
              <Command.Empty className="t-hand py-12 text-center text-3xl text-bone-400">No such name in the notebook.</Command.Empty>
              <Command.Group heading="Actions" className={group}>
                <Command.Item className={item} onSelect={() => run(() => openQuickAdd())}><Plus size={19} />Write a new task<kbd className="ml-auto font-mono text-sm text-bone-500">N</kbd></Command.Item>
                <Command.Item className={item} onSelect={() => run(() => openQuickAdd({ scope: 'shared' }))}><Plus size={19} />Write a shared task</Command.Item>
                <Command.Item className={item} onSelect={() => run(() => nav('/focus'))}><Crosshair size={19} />Start a focus session</Command.Item>
                {onDevice && <Command.Item className={item} onSelect={() => run(() => switchUser(other(me)))}><Repeat2 size={19} />Pass the notebook to {users[other(me)].name}</Command.Item>}
              </Command.Group>
              <Command.Group heading="Go to" className={group}>
                {FLAT_NAV.map(n => (
                  <Command.Item key={n.to} value={`go ${n.label}`} className={item} onSelect={() => run(() => nav(n.to))}>
                    <n.icon size={19} />{n.label}<span className="t-jp ml-auto text-lg text-bone-500">{n.kanji}</span>
                  </Command.Item>
                ))}
              </Command.Group>
              <Command.Group heading="Tasks" className={group}>
                {visible.slice(0, 40).map(t => (
                  <Command.Item key={t.id} value={`${t.title} ${t.tags.join(' ')} ${t.id}`} className={item} onSelect={() => run(() => nav(`${t.scope === 'shared' ? '/shared' : '/tasks'}?task=${t.id}`))}>
                    <span className="truncate">{t.title}</span><PriorityTag p={t.priority} className="ml-auto" /><span className="shrink-0 text-sm text-bone-500">{dueLabel(t.dueDate)}</span>
                  </Command.Item>
                ))}
              </Command.Group>
              <Command.Group heading="Projects" className={group}>
                {projects.filter(p => p.members.includes(me)).map(p => (
                  <Command.Item key={p.id} value={`project ${p.name}`} className={item} onSelect={() => run(() => nav(`/projects/${p.id}`))}><FolderKanban size={19} />{p.name}<span className="t-jp ml-auto text-lg text-bone-500">{p.kanji}</span></Command.Item>
                ))}
              </Command.Group>
              <Command.Group heading="Goals" className={group}>
                {goals.filter(g => g.owner === me || g.scope === 'shared').map(g => (
                  <Command.Item key={g.id} value={`goal ${g.title}`} className={item} onSelect={() => run(() => nav('/goals'))}><Target size={19} />{g.title}</Command.Item>
                ))}
              </Command.Group>
            </Command.List>
          </Command>
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}

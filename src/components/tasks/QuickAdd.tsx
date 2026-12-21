import { useEffect, useMemo, useRef, useState } from 'react'
import { addDays, format, setHours, setMinutes } from 'date-fns'
import { useStore, other } from '@/store/useStore'
import { useUI } from '@/store/useUI'
import { PRIORITIES, PRIORITY, CATEGORIES } from '@/lib/constants'
import { cn } from '@/lib/utils'
import type { Priority, Scope, UserId } from '@/types'
import { Avatar, Modal, PriorityTag } from '@/components/kit'
import { DateField } from '@/components/kit/DateField'

/** What to type after @ for each person: the first word of their name. Two people with the same name become @me and @partner. */
function handles(users: Record<UserId, { name: string }>, me: UserId): Record<UserId, string> {
  const h = (u: UserId) => users[u].name.toLowerCase().match(/[\p{L}\d_-]+/u)?.[0] ?? ''
  const o = other(me), mine = h(me) || 'me', theirs = users[o].name === 'Your partner' ? 'partner' : h(o) || 'partner'
  return (mine === theirs ? { [me]: 'me', [o]: 'partner' } : { [me]: mine, [o]: theirs }) as Record<UserId, string>
}

function parse(raw: string, at: Record<UserId, string>) {
  let title = raw
  const tags: string[] = []
  let priority: Priority | undefined
  let due: Date | undefined
  const assignees = new Set<UserId>()
  title = title.replace(/#([\p{L}\d_-]+)/gu, (_, t) => { tags.push(t.toLowerCase()); return '' })
  title = title.replace(/@([\p{L}\d_-]+)/gu, (whole, w) => {
    const u = (['banis', 'hex'] as UserId[]).find(x => at[x] === w.toLowerCase())
    if (!u) return whole
    assignees.add(u); return ''
  })
  title = title.replace(/!(urgent|fatal|high|medium|low|[1-4])\b/gi, (_, p) => {
    const map: Record<string, Priority> = { urgent: 'fatal', '4': 'fatal', '3': 'high', '2': 'medium', '1': 'low' }
    priority = (map[p.toLowerCase()] ?? p.toLowerCase()) as Priority; return ''
  })
  title = title.replace(/\b(today|tonight|tomorrow)\b/gi, (_, w) => {
    const base = w.toLowerCase() === 'tomorrow' ? addDays(new Date(), 1) : new Date()
    due = setMinutes(setHours(base, w.toLowerCase() === 'tonight' ? 21 : 18), 0); return ''
  })
  return { title: title.replace(/\s+/g, ' ').trim(), tags, priority, due, assignees: [...assignees] as UserId[] }
}

export function QuickAdd() {
  const open = useUI(s => s.quickAddOpen)
  const preset = useUI(s => s.quickAddPreset)
  const close = useUI(s => s.closeQuickAdd)
  const toast = useUI(s => s.toast)
  const me = useStore(s => s.currentUser) ?? 'banis'
  const users = useStore(s => s.users)
  const projects = useStore(s => s.projects)
  const addTask = useStore(s => s.addTask)
  const [raw, setRaw] = useState('')
  const [priority, setPriority] = useState<Priority>('medium')
  const [scope, setScope] = useState<Scope>('personal')
  const [due, setDue] = useState('')
  const [projectId, setProjectId] = useState('')
  const [category, setCategory] = useState('Personal')
  const [invalid, setInvalid] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setRaw(''); setPriority('medium'); setInvalid(false)
    setScope(preset?.scope ?? 'personal')
    setDue(preset?.dueDate ? format(new Date(preset.dueDate), "yyyy-MM-dd'T'HH:mm") : '')
    setProjectId(preset?.projectId ?? '')
    setTimeout(() => input.current?.focus(), 80)
  }, [open])

  const at = handles(users, me)
  const parsed = useMemo(() => parse(raw, at), [raw, at.banis, at.hex])

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!parsed.title) { setInvalid(true); input.current?.focus(); return }
    const sc: Scope = parsed.assignees.some(a => a !== me) ? 'shared' : scope
    const assignees: UserId[] = parsed.assignees.length ? parsed.assignees : sc === 'shared' ? [me, other(me)] : [me]
    const t = addTask({
      title: parsed.title, priority: parsed.priority ?? priority, scope: sc, assignees, tags: parsed.tags, category,
      dueDate: parsed.due?.toISOString() ?? (due ? new Date(due).toISOString() : undefined), projectId: projectId || undefined,
      status: preset?.status ?? 'todo',
    })
    toast({ kind: 'success', title: 'Written in the notebook', body: t.title, link: `${sc === 'shared' ? '/shared' : '/tasks'}?task=${t.id}` })
    close()
  }

  return (
    <Modal open={open} onOpenChange={v => !v && close()} title="Write a task" className="w-[min(94vw,700px)]">
      <form onSubmit={submit} className="mt-6 space-y-6">
        <div className="ruled relative rounded-2xl border border-white/10 bg-ink-950/70 px-5 pb-3 pt-4">
          <span className="absolute bottom-0 left-12 top-0 w-px bg-blood-700/50" />
          <input
            ref={input}
            value={raw}
            onChange={e => { setRaw(e.target.value); setInvalid(false) }}
            aria-invalid={invalid}
            aria-label="Task title"
            placeholder="Finish the report tomorrow #work !high"
            className={cn('w-full bg-transparent pl-10 text-[26px] font-semibold leading-[48px] tracking-tight text-bone-50 outline-none placeholder:text-bone-500/70', invalid && 'animate-[ink-shake_0.45s]')}
          />
          {invalid && <p className="pl-10 text-sm font-semibold text-blood-300">A task needs a name before it can be written.</p>}
          {(parsed.tags.length > 0 || parsed.priority || parsed.due || parsed.assignees.length > 0) && (
            <div className="flex flex-wrap gap-2 pb-1 pl-10 pt-1">
              {parsed.priority && <span className="chip" style={{ color: PRIORITY[parsed.priority].color }}>{PRIORITY[parsed.priority].label}</span>}
              {parsed.due && <span className="chip">{format(parsed.due, 'EEE d MMM, HH:mm')}</span>}
              {parsed.assignees.map(a => <span key={a} className="chip">@{users[a].name}</span>)}
              {parsed.tags.map(t => <span key={t} className="chip">#{t}</span>)}
            </div>
          )}
        </div>
        <p className="-mt-3 text-sm text-bone-400">Shortcuts: <b className="text-bone-200">#tag</b>, <b className="text-bone-200">@{at.hex}</b> or <b className="text-bone-200">@{at.banis}</b> to assign, <b className="text-bone-200">!urgent</b> to <b className="text-bone-200">!low</b>, and <b className="text-bone-200">today</b> or <b className="text-bone-200">tomorrow</b>.</p>

        <div>
          <span className="label">Priority</span>
          <div className="grid grid-cols-4 gap-2">
            {PRIORITIES.slice().reverse().map(p => (
              <button type="button" key={p} onClick={() => setPriority(p)} className={cn('flex min-h-[48px] items-center justify-center rounded-xl border transition-all', (parsed.priority ?? priority) === p ? 'border-white/30 bg-white/[0.06]' : 'border-white/10 hover:border-white/25')}>
                <PriorityTag p={p} />
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <span className="label">Whose task</span>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setScope('personal')} className={cn('flex min-h-[52px] items-center justify-center gap-2 rounded-xl border font-semibold transition-all', scope === 'personal' ? 'border-white/30 bg-white/[0.06]' : 'border-white/10 text-bone-300')}><Avatar id={me} size={26} />Mine</button>
              <button type="button" onClick={() => setScope('shared')} className={cn('flex min-h-[52px] items-center justify-center gap-2 rounded-xl border font-semibold transition-all', scope === 'shared' ? 'border-white/30 bg-white/[0.06]' : 'border-white/10 text-bone-300')}><span className="-space-x-2 inline-flex"><Avatar id="banis" size={24} /><Avatar id="hex" size={24} /></span>Shared</button>
            </div>
          </div>
          <div><span className="label">Deadline</span><DateField label="Deadline" time value={due} onChange={setDue} placeholder="No deadline" /></div>
          <label><span className="label">Project</span>
            <select className="field" value={projectId} onChange={e => setProjectId(e.target.value)}>
              <option value="">No project</option>
              {projects.filter(p => p.members.includes(me)).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label><span className="label">Category</span>
            <select className="field" value={category} onChange={e => setCategory(e.target.value)}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>
          </label>
        </div>
        <div className="flex items-center justify-end gap-3 pt-2">
          <button type="button" className="btn btn-ghost" onClick={close}>Cancel</button>
          <button className="btn btn-primary min-w-[160px]"><span className="t-jp text-lg leading-none">記</span>Write it</button>
        </div>
      </form>
    </Modal>
  )
}

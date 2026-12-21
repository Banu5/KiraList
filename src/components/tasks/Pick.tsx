import { useStore, other } from '@/store/useStore'
import type { Whose } from '@/lib/tasks'
import { cn } from '@/lib/utils'
import type { Scope, UserId } from '@/types'
import { Avatar } from '@/components/kit'

const SEATS: UserId[] = ['banis', 'hex']

/** Who does the task: one of you, or both. Someone always stays assigned. */
export function AssignPick({ value, onChange }: { value: UserId[]; onChange: (v: UserId[]) => void }) {
  const users = useStore(s => s.users)
  const toggle = (u: UserId) => {
    const next = value.includes(u) ? value.filter(x => x !== u) : SEATS.filter(x => x === u || value.includes(x))
    if (next.length) onChange(next)
  }
  return (
    <div role="group" aria-label="Assigned to">
      <span className="label">Assigned to</span>
      <div className="grid grid-cols-2 gap-2">
        {SEATS.map(u => (
          <button type="button" key={u} aria-pressed={value.includes(u)} onClick={() => toggle(u)} className={cn('flex min-h-[52px] min-w-0 items-center gap-3 rounded-xl border px-3 transition-all', value.includes(u) ? 'border-white/30 bg-white/[0.06]' : 'border-white/10 opacity-60 hover:opacity-100')}>
            <Avatar id={u} size={32} /><span className="truncate font-semibold">{users[u].name}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

/** Who sees the task. Shared means both of you, whoever it is assigned to. */
export function VisibilityPick({ value, onChange }: { value: Scope; onChange: (v: Scope) => void }) {
  return (
    <div role="group" aria-label="Visibility">
      <span className="label">Visibility</span>
      <div className="grid grid-cols-2 gap-2">
        {(['shared', 'personal'] as const).map(s => (
          <button type="button" key={s} aria-pressed={value === s} onClick={() => onChange(s)}
            className={cn('min-h-[52px] rounded-xl border font-semibold capitalize transition-all', value === s ? 'border-white/30 bg-white/[0.06] text-bone-50' : 'border-white/10 text-bone-300 hover:border-white/25')}>{s}</button>
        ))}
      </div>
    </div>
  )
}

/** Whose tasks a page shows. All is everything you can see, so only the other person's personal tasks are missing. */
export function WhoseFilter({ value, onChange, personal = true, className }: { value: Whose; onChange: (v: Whose) => void; personal?: boolean; className?: string }) {
  const me = useStore(s => s.currentUser)!
  const theirs = useStore(s => s.users[other(me)].name)
  const options: [Whose, string][] = [['all', 'All'], ['mine', 'Mine'], ['theirs', theirs], ...(personal ? [['personal', 'Personal'] as [Whose, string]] : [])]
  return (
    <div role="group" aria-label="Whose tasks" className={cn('flex max-w-full gap-1 rounded-2xl border border-white/10 bg-ink-900/60 p-1.5', className)}>
      {options.map(([v, label]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}
          className={cn('min-h-[44px] min-w-0 flex-auto truncate rounded-xl px-2 font-semibold transition-colors sm:flex-none sm:px-4', value === v ? 'text-bone-50' : 'text-bone-400 hover:text-bone-100')}
          style={value === v ? { background: 'color-mix(in oklab, var(--accent) 20%, transparent)', boxShadow: 'inset 0 0 0 1px color-mix(in oklab, var(--accent) 40%, transparent)' } : undefined}>
          {label}
        </button>
      ))}
    </div>
  )
}

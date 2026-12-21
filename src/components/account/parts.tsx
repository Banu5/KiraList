import { useState, type ReactNode } from 'react'
import { Check, Copy, Eye, EyeOff } from 'lucide-react'
import { cn } from '@/lib/utils'
import { PORTRAIT } from '@/lib/asset'
import { inviteLink, retrySync, useCloud, type SyncState } from '@/cloud/useCloud'
import { useUI } from '@/store/useUI'

export function Problem({ children }: { children: ReactNode }) {
  return <p role="alert" className="rounded-xl border border-blood-500/40 bg-blood-950/50 px-4 py-3 text-base font-medium text-blood-300">{children}</p>
}

export function PasswordField({ value, onChange, label, isNew }: { value: string; onChange: (v: string) => void; label: string; isNew: boolean }) {
  const [show, setShow] = useState(false)
  return (
    <label className="block"><span className="label">{label}</span>
      <span className="relative block">
        <input className="field pr-14" aria-label={label} type={show ? 'text' : 'password'} value={value} onChange={e => onChange(e.target.value)} required minLength={isNew ? 8 : undefined} maxLength={72} autoComplete={isNew ? 'new-password' : 'current-password'} />
        <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-1.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-lg text-bone-400 hover:text-bone-50">{show ? <EyeOff size={19} /> : <Eye size={19} />}</button>
      </span>
    </label>
  )
}

export function LetterPick({ value, onChange }: { value: 'L' | 'N'; onChange: (v: 'L' | 'N') => void }) {
  return (
    <div className="flex gap-2" role="radiogroup" aria-label="Portrait letter">
      {(['L', 'N'] as const).map(l => (
        <button key={l} type="button" role="radio" aria-checked={value === l} aria-label={`Use the ${l} portrait`} onClick={() => onChange(l)}
          className={cn('grid h-[52px] w-[52px] place-items-center rounded-full border-2 bg-ink-900 transition-colors', value === l ? 'border-[color:var(--accent)]' : 'border-white/10 hover:border-white/30')}>
          <span aria-hidden className="block h-[62%] w-[62%]" style={{ background: value === l ? 'var(--accent-soft)' : '#f4efe5', WebkitMask: `url(${PORTRAIT[l]}) center/contain no-repeat`, mask: `url(${PORTRAIT[l]}) center/contain no-repeat` }} />
        </button>
      ))}
    </div>
  )
}

const SYNC: Record<SyncState, [string, string]> = {
  saved: ['Saved and synced', '#7fb08a'],
  saving: ['Saving', '#f0a93c'],
  offline: ['Offline, saved here', '#f0a93c'],
  error: ['Not synced yet', '#ff4d5e'],
}
export function SyncLine({ className }: { className?: string }) {
  const sync = useCloud(s => s.sync)
  const [text, color] = SYNC[sync]
  return (
    <span role="status" className={cn('inline-flex items-center gap-2 text-sm font-medium text-bone-300', className)}>
      <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} />{text}
      {(sync === 'offline' || sync === 'error') && <button type="button" onClick={() => retrySync()} className="ink-link whitespace-nowrap font-semibold text-bone-100">Try now</button>}
    </span>
  )
}

/** The code and a link that carries it. Whoever opens the link and signs up lands in this notebook. Compact shows the link only. */
export function InviteShare({ compact = false }: { compact?: boolean }) {
  const invite = useCloud(s => s.invite)
  const toast = useUI(s => s.toast)
  const [copied, setCopied] = useState(false)
  if (!invite) return null
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink(invite))
      setCopied(true); setTimeout(() => setCopied(false), 2000)
    } catch { toast({ kind: 'error', title: 'Could not copy the link', body: `Send the code instead: ${invite}` }) }
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      {!compact && <code className="select-all rounded-xl border border-white/10 bg-ink-950/70 px-4 py-3 font-mono text-lg font-semibold tracking-wide text-bone-50">{invite}</code>}
      <button type="button" className={cn('btn', compact ? 'btn-sm w-full' : 'btn-primary')} onClick={copy}>{copied ? <Check size={18} /> : <Copy size={18} />}{copied ? 'Link copied' : 'Copy invite link'}</button>
    </div>
  )
}

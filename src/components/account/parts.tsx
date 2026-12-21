import { useState, type ReactNode } from 'react'
import { Check, Copy, Eye, EyeOff } from 'lucide-react'
import { cn } from '@/lib/utils'
import { inviteLink, retrySync, useCloud, type SyncState } from '@/cloud/useCloud'
import { useUI } from '@/store/useUI'

export function Problem({ children }: { children: ReactNode }) {
  return <p role="alert" className="rounded-xl border border-blood-500/40 bg-blood-950/50 px-4 py-3 text-base font-medium text-blood-300">{children}</p>
}

export function PasswordField({ value, onChange, label, isNew, focus = false }: { value: string; onChange: (v: string) => void; label: string; isNew: boolean; focus?: boolean }) {
  const [show, setShow] = useState(false)
  return (
    <label className="block"><span className="label">{label}</span>
      <span className="relative block">
        <input className="field pr-14" aria-label={label} type={show ? 'text' : 'password'} value={value} onChange={e => onChange(e.target.value)} autoFocus={focus} required minLength={isNew ? 8 : undefined} maxLength={72} autoComplete={isNew ? 'new-password' : 'current-password'} />
        <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-1.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-lg text-bone-400 hover:text-bone-50">{show ? <EyeOff size={19} /> : <Eye size={19} />}</button>
      </span>
    </label>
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

/** Copies the link that lets the other person choose a password. It works once. */
export function InviteShare({ compact = false }: { compact?: boolean }) {
  const invite = useCloud(s => s.invite)
  const toast = useUI(s => s.toast)
  const [copied, setCopied] = useState(false)
  if (!invite) return null
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink(invite))
      setCopied(true); setTimeout(() => setCopied(false), 2000)
    } catch { toast({ kind: 'error', title: 'Could not copy the link', body: `Send this instead: ${inviteLink(invite)}` }) }
  }
  return (
    <button type="button" className={cn('btn', compact ? 'btn-sm w-full' : 'btn-primary')} onClick={copy}>{copied ? <Check size={18} /> : <Copy size={18} />}{copied ? 'Link copied' : 'Copy invite link'}</button>
  )
}

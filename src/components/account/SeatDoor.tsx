import { useState, type FormEvent, type ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { other } from '@/store/useStore'
import type { User, UserId } from '@/types'
import { claim, explain, signIn, type Door } from '@/cloud/useCloud'
import { pendingInvite } from '@/cloud/invite'
import { PasswordField, Problem } from './parts'

/** The second step at the front door: this person's password, or choosing one on the very first visit. */
export function SeatDoor({ seat, users, portrait, state, trouble, reload, onBack }: { seat: UserId; users: Record<UserId, User>; portrait: ReactNode; state?: Door[UserId]; trouble: string; reload: () => void; onBack: () => void }) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const name = users[seat].name, them = users[other(seat)].name
  const isNew = state === 'free'
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true); setProblem('')
    ;(isNew ? claim : signIn)(seat, password)
      .catch(err => { setProblem(explain(err)); if (isNew) reload() })
      .finally(() => setBusy(false))
  }
  return (
    <div className="mt-8 w-full max-w-[600px] rounded-[26px] border border-white/10 bg-ink-900/90 p-5 shadow-[0_40px_90px_-30px_rgba(0,0,0,0.95)] sm:p-7" style={{ animation: 'pop-in 0.3s var(--ease-ink)' }}>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-7">
        <div className="flex items-center gap-4 sm:w-[132px] sm:shrink-0 sm:flex-col sm:gap-2 sm:text-center">
          {portrait}
          <p className="t-gothic min-w-0 max-w-full truncate text-4xl text-bone-50">{name}</p>
        </div>
        <div className="min-w-0 flex-1">
          {trouble ? (
            <div className="space-y-4"><Problem>{trouble}</Problem><button className="btn btn-primary w-full" onClick={reload}>Try again</button></div>
          ) : !state ? <p role="status" className="py-6 text-lg font-medium text-bone-300">One moment</p>
          : state === 'waiting' ? (
            <div className="space-y-2">
              <p className="text-xl font-bold text-bone-50">{name} needs an invite link</p>
              <p className="text-lg text-bone-200">{pendingInvite() ? `This link has been used or replaced. Ask ${them} for a new one.` : `${them} can copy it on the dashboard. Open it on this device, then choose a password.`}</p>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <input type="text" name="username" autoComplete="username" value={name} readOnly tabIndex={-1} aria-hidden className="sr-only" />
              <PasswordField key={state} label={isNew ? 'Choose a password' : 'Password'} value={password} onChange={setPassword} isNew={isNew} focus />
              <p className="text-base text-bone-300">{isNew ? 'At least 8 characters. Keep it safe, it cannot be reset by email.' : 'You stay signed in on this device.'}</p>
              {problem && <Problem>{problem}</Problem>}
              <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'One moment' : 'Open the notebook'}</button>
            </form>
          )}
        </div>
      </div>
      <button type="button" onClick={onBack} className="ink-link mt-5 inline-flex items-center gap-2 text-base font-semibold text-bone-300 hover:text-bone-50"><ArrowLeft size={17} />Not {name}?</button>
    </div>
  )
}

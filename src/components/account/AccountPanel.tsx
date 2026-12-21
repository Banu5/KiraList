import { useState, type FormEvent } from 'react'
import { KeyRound, LogOut, RefreshCw, Trash2 } from 'lucide-react'
import { other, useStore } from '@/store/useStore'
import { useUI } from '@/store/useUI'
import { Avatar, Modal } from '@/components/kit'
import { changePassword, deleteAccount, explain, newInvite, useCloud } from '@/cloud/useCloud'
import { InviteShare, PasswordField, Problem, SyncLine } from './parts'
import { useSignOut } from './useSignOut'

type Ask = 'password' | 'delete' | null

/** Settings, account section. */
export function AccountPanel() {
  const partner = useCloud(s => s.partner)
  const me = useStore(s => s.currentUser)!
  const users = useStore(s => s.users)
  const toast = useUI(s => s.toast)
  const signOut = useSignOut()
  const [ask, setAsk] = useState<Ask>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const them = users[other(me)]
  const show = (a: Ask) => { setAsk(a); setText(''); setProblem('') }
  const act = (fn: () => Promise<unknown>, done?: string) => (e?: FormEvent) => {
    e?.preventDefault()
    if (busy) return
    setBusy(true); setProblem('')
    fn().then(() => { setAsk(null); if (done) toast({ kind: 'success', title: done }) }, err => setProblem(explain(err))).finally(() => setBusy(false))
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4"><Avatar id={me} size={52} ring /><div className="min-w-0"><p className="truncate text-lg font-bold text-bone-50">{users[me].name}</p><SyncLine className="mt-1" /></div></div>
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={() => show('password')}><KeyRound size={18} />Change password</button>
          <button className="btn" onClick={signOut}><LogOut size={18} />Sign out</button>
        </div>
      </div>

      <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5">
        {partner ? (
          <div className="flex flex-wrap items-center gap-4">
            <Avatar id={other(me)} size={52} ring />
            <div className="min-w-0 flex-1"><p className="truncate text-lg font-bold text-bone-50">You write with {them.name}</p><p className="text-base text-bone-300">They see every task you do not mark Personal, and your focus minutes.</p></div>
          </div>
        ) : (
          <div className="space-y-4">
            <div><p className="text-lg font-bold text-bone-50">Invite {them.name}</p><p className="mt-1 text-base text-bone-300">Send {them.name} this link to choose a password. It works once.</p></div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-base">
              <InviteShare />
              <button className="ink-link inline-flex items-center gap-2 font-semibold text-bone-300 hover:text-bone-50" onClick={() => newInvite().then(() => toast({ kind: 'success', title: 'New invite ready', body: 'The old one no longer works.' }), e => toast({ kind: 'error', title: 'No new invite', body: explain(e) }))}><RefreshCw size={16} />Make a new link</button>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-blood-700/40 bg-blood-950/30 p-5">
        <p className="text-lg font-bold text-bone-50">Delete this account</p>
        <p className="mt-1 text-base text-bone-300">Removes your account and all your personal pages for good.{partner && ` Shared pages stay with ${them.name}.`} Export a copy first if you want to keep anything.</p>
        <button className="btn mt-4" style={{ background: 'var(--color-blood-700)', color: 'white' }} onClick={() => show('delete')}><Trash2 size={18} />Delete account</button>
      </div>

      <Modal open={ask === 'password'} onOpenChange={() => setAsk(null)} title="Change password">
        <form className="mt-6 space-y-4" onSubmit={act(() => changePassword(text), 'Password changed')}>
          <PasswordField label="New password" value={text} onChange={setText} isNew />
          {problem && <Problem>{problem}</Problem>}
          <div className="flex justify-end gap-3"><button type="button" className="btn btn-ghost" onClick={() => setAsk(null)}>Cancel</button><button className="btn btn-primary" disabled={busy}>Save password</button></div>
        </form>
      </Modal>
      <Modal open={ask === 'delete'} onOpenChange={() => setAsk(null)} title="Delete your account?">
        <p className="mt-4 text-lg text-bone-200">Your account and every personal task, project, goal and event in it are deleted. This cannot be undone.</p>
        {problem && <div className="mt-4"><Problem>{problem}</Problem></div>}
        <div className="mt-6 flex flex-wrap justify-end gap-3"><button className="btn btn-ghost" onClick={() => setAsk(null)}>Keep my account</button><button className="btn" disabled={busy} style={{ background: 'var(--color-blood-600)', color: 'white' }} onClick={() => act(deleteAccount)()}><Trash2 size={18} />Delete for good</button></div>
      </Modal>
    </>
  )
}

import { create } from 'zustand'
import { Modal } from '@/components/kit'
import { explain, signOut, signOutAnyway } from '@/cloud/useCloud'
import { useUI } from '@/store/useUI'

const useAsk = create<{ open: boolean }>(() => ({ open: false }))

export function useSignOut() {
  const toast = useUI(s => s.toast)
  return () => {
    signOut().catch((e: Error) => { if (e.message === 'unsent') useAsk.setState({ open: true }); else toast({ kind: 'error', title: 'Could not sign out', body: explain(e) }) })
  }
}

/** Shown only when signing out would leave changes behind that never reached the server. */
export function UnsentPrompt() {
  const open = useAsk(s => s.open)
  const close = () => useAsk.setState({ open: false })
  return (
    <Modal open={open} onOpenChange={v => !v && close()} title="Some changes are not synced">
      <p className="mt-4 text-lg text-bone-200">There is no connection right now. If you sign out, your latest changes and a copy of your notebook stay in this browser and sync the next time you sign in here. Do not do this on a computer you share.</p>
      <div className="mt-6 flex flex-wrap justify-end gap-3"><button className="btn btn-ghost" onClick={() => { close(); void signOutAnyway() }}>Sign out anyway</button><button className="btn btn-primary" onClick={close}>Stay signed in</button></div>
    </Modal>
  )
}

import { useState } from 'react'
import { useCloud } from '@/cloud/useCloud'
import { forgetInvite, pendingInvite } from '@/cloud/invite'
import { JoinModal } from './AccountPanel'

/** For someone who already has a notebook and opens an invite link. */
export function InvitePrompt() {
  const signed = useCloud(s => s.phase === 'ready')
  const [code, setCode] = useState(pendingInvite)
  if (!signed || !code) return null
  return <JoinModal open code={code} onClose={() => { forgetInvite(); setCode('') }} />
}

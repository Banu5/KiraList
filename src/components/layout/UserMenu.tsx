import { useRef, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { DropdownMenu as DM } from 'radix-ui'
import { Check, LogOut, Settings, Repeat2, Users } from 'lucide-react'
import { useStore, other } from '@/store/useStore'
import { useUI } from '@/store/useUI'
import { Avatar } from '@/components/kit'
import { gsap } from '@/lib/gsap'
import { PORTRAIT } from '@/lib/asset'
import type { UserId } from '@/types'
import { useCloud } from '@/cloud/useCloud'
import { useSignOut } from '@/components/account/useSignOut'
import { SyncLine } from '@/components/account/parts'

export function useSwitchUser() {
  const login = useStore(s => s.login)
  const users = useStore(s => s.users)
  const toast = useUI(s => s.toast)
  return (to: UserId) => {
    const veil = document.createElement('div')
    veil.className = 'fixed inset-0 z-[160] grid place-items-center bg-ink-950'
    veil.innerHTML = `<div style="text-align:center"><div style="width:120px;height:120px;margin:0 auto;background:${to === 'banis' ? '#d4162c' : '#c49a4c'};-webkit-mask:url(${PORTRAIT[users[to].portrait ?? 'L']}) center/contain no-repeat;mask:url(${PORTRAIT[users[to].portrait ?? 'L']}) center/contain no-repeat"></div><div class="t-hand" style="font-size:40px;color:#ebe4d6;margin-top:20px">The notebook changes hands</div></div>`
    document.body.appendChild(veil)
    gsap.timeline()
      .fromTo(veil, { clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(150% at 50% 50%)', duration: 0.7, ease: 'power2.in' })
      .add(() => { login(to); toast({ kind: 'info', title: `Welcome back, ${users[to].name}`, body: users[to].motto || undefined }) })
      .to(veil, { opacity: 0, filter: 'blur(10px)', duration: 0.6, delay: 0.35, ease: 'ink', onComplete: () => veil.remove() })
  }
}

export function UserMenu({ children, side = 'bottom', align = 'end' }: { children: ReactNode; side?: 'top' | 'bottom'; align?: 'start' | 'end' }) {
  const me = useStore(s => s.currentUser)!
  const users = useStore(s => s.users)
  const logout = useStore(s => s.logout)
  const nav = useNavigate()
  const switchUser = useSwitchUser()
  const signOut = useSignOut()
  const { phase, email, partner } = useCloud()
  const trigger = useRef<HTMLButtonElement>(null)
  // back to the button as usual, but without the browser scrolling the page up to show it
  const backToButton = (e: Event) => { e.preventDefault(); trigger.current?.focus({ preventScroll: true }) }
  const row = 'flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-base font-semibold outline-none data-[highlighted]:bg-white/[0.06]'
  if (phase === 'ready') return (
    <DM.Root>
      <DM.Trigger asChild ref={trigger}>{children}</DM.Trigger>
      <DM.Portal>
        <DM.Content side={side} align={align} sideOffset={10} onCloseAutoFocus={backToButton} className="k-pop z-[70] w-[300px] rounded-2xl border border-white/10 bg-ink-850/95 p-2 shadow-[0_30px_70px_-20px_rgba(0,0,0,0.95)] backdrop-blur-xl">
          <div className="flex items-center gap-3 px-3 pb-3 pt-2">
            <Avatar id={me} size={42} />
            <div className="min-w-0"><p className="truncate font-bold text-bone-50">{users[me].name}</p><p className="truncate text-sm text-bone-400">{email}</p></div>
          </div>
          <SyncLine className="px-3 pb-2" />
          <DM.Separator className="my-2 h-px bg-white/[0.07]" />
          <DM.Item onSelect={() => nav('/settings')} className={row}><Settings size={18} />Profile and settings</DM.Item>
          <DM.Item onSelect={() => nav('/settings#account')} className={row}><Users size={18} className="shrink-0" /><span className="truncate">{partner ? `Sharing with ${users[other(me)].name}` : 'Invite someone'}</span></DM.Item>
          <DM.Item onSelect={signOut} className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-base font-semibold text-blood-300 outline-none data-[highlighted]:bg-blood-900/40"><LogOut size={18} />Sign out</DM.Item>
        </DM.Content>
      </DM.Portal>
    </DM.Root>
  )
  return (
    <DM.Root>
      <DM.Trigger asChild ref={trigger}>{children}</DM.Trigger>
      <DM.Portal>
        <DM.Content side={side} align={align} sideOffset={10} onCloseAutoFocus={backToButton} className="k-pop z-[70] w-[300px] rounded-2xl border border-white/10 bg-ink-850/95 p-2 shadow-[0_30px_70px_-20px_rgba(0,0,0,0.95)] backdrop-blur-xl">
          <DM.Label className="px-3 pb-2 pt-2 text-xs font-bold text-bone-500">Who holds the notebook</DM.Label>
          {(['banis', 'hex'] as UserId[]).map(u => (
            <DM.Item key={u} onSelect={() => u !== me && switchUser(u)} className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 outline-none transition-colors data-[highlighted]:bg-white/[0.06]">
              <Avatar id={u} size={38} />
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-bone-50">{users[u].name}</span>
                <span className="block truncate text-sm text-bone-400">{u === me ? 'Writing now' : 'Switch to this notebook'}</span>
              </span>
              {u === me ? <Check size={18} className="text-[color:var(--accent-soft)]" /> : <Repeat2 size={18} className="text-bone-400" />}
            </DM.Item>
          ))}
          <DM.Separator className="my-2 h-px bg-white/[0.07]" />
          <DM.Item onSelect={() => nav('/settings')} className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-base font-semibold outline-none data-[highlighted]:bg-white/[0.06]"><Settings size={18} />Profile and settings</DM.Item>
          <DM.Item onSelect={() => switchUser(other(me))} className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-base font-semibold outline-none data-[highlighted]:bg-white/[0.06]"><Repeat2 size={18} />Pass to {users[other(me)].name}</DM.Item>
          <DM.Item onSelect={() => { logout(); nav('/') }} className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-base font-semibold text-blood-300 outline-none data-[highlighted]:bg-blood-900/40"><LogOut size={18} />Close the notebook</DM.Item>
        </DM.Content>
      </DM.Portal>
    </DM.Root>
  )
}

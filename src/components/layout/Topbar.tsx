import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLenis } from 'lenis/react'
import { Bell, Search, Plus } from 'lucide-react'
import { Popover } from 'radix-ui'
import { formatDistanceToNow } from 'date-fns'
import { useNavigate } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { gsap } from '@/lib/gsap'
import { useStore } from '@/store/useStore'
import { NOTICE_KANJI } from '@/lib/constants'
import { useUI } from '@/store/useUI'
import { Avatar } from '@/components/kit'
import { Sigil } from '@/components/brand/Logo'
import { UserMenu } from './UserMenu'
import Magnet from '@/components/bits/Magnet'


function Notifications() {
  const me = useStore(s => s.currentUser)!
  const all = useStore(s => s.notices)
  const read = useStore(s => s.readNotice)
  const readAll = useStore(s => s.readAll)
  const clear = useStore(s => s.clearNotices)
  const [tab, setTab] = useState<'all' | 'unread'>('all')
  const nav = useNavigate()
  const notices = all.filter(n => n.to === me)
  const unread = notices.filter(n => !n.read).length
  const shown = tab === 'all' ? notices : notices.filter(n => !n.read)
  const bell = useRef<HTMLSpanElement>(null)
  const prev = useRef(unread)
  useEffect(() => {
    if (unread > prev.current) gsap.fromTo(bell.current, { rotate: -22 }, { rotate: 0, duration: 1.2, ease: 'elastic.out(1.2, 0.25)' })
    prev.current = unread
  }, [unread])
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button className="btn btn-icon btn-ghost relative" aria-label={`Notifications, ${unread} unread`}>
          <span ref={bell} className="inline-flex origin-top"><Bell size={21} /></span>
          {unread > 0 && (
            <span className="absolute right-1.5 top-1.5 grid h-[22px] min-w-[22px] place-items-center rounded-full px-1 text-[15px] font-bold leading-none text-[color:var(--on-accent)]" style={{ background: 'var(--accent)' }}>
              {unread}
              <span className="absolute inset-0 rounded-full" style={{ background: 'var(--accent)', animation: 'pulse-ring 1.8s ease-out infinite' }} />
            </span>
          )}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={12} className="k-pop z-[70] w-[min(94vw,420px)] overflow-hidden rounded-2xl border border-white/10 bg-ink-850/95 shadow-[0_40px_80px_-20px_rgba(0,0,0,0.95)] backdrop-blur-xl">
          <div className="flex items-center justify-between border-b border-white/[0.07] px-5 pb-3 pt-4">
            <p className="t-gothic text-3xl text-bone-50">Notices</p>
            <button onClick={readAll} className="ink-link text-sm font-semibold text-bone-300 hover:text-bone-50">Mark all read</button>
          </div>
          <div className="flex gap-1 px-4 pt-3" role="tablist">
            {(['all', 'unread'] as const).map(t => (
              <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn('rounded-full px-4 py-1.5 text-sm font-semibold capitalize transition-colors', tab === t ? 'bg-white/10 text-bone-50' : 'text-bone-400 hover:text-bone-100')}>
                {t}{t === 'unread' && unread ? ` (${unread})` : ''}
              </button>
            ))}
          </div>
          <div className="max-h-[60vh] overflow-y-auto p-2" data-lenis-prevent>
            {shown.length === 0 && <p className="t-hand px-4 py-10 text-center text-3xl text-bone-400">Silence. Nothing new is written.</p>}
            {shown.map(n => (
              <button key={n.id} onClick={() => { read(n.id); if (n.link) nav(n.link) }} className="group flex w-full items-start gap-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-white/[0.04]">
                <span className={cn('t-jp grid h-11 w-11 shrink-0 place-items-center rounded-xl text-xl', n.type === 'overdue' ? 'bg-blood-900/60 text-blood-300' : 'bg-white/[0.05]')} style={n.type !== 'overdue' ? { color: 'var(--accent-soft)' } : undefined}>{NOTICE_KANJI[n.type] ?? '記'}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2"><span className="font-bold text-bone-50">{n.title}</span>{!n.read && <span className="h-2 w-2 rounded-full" style={{ background: 'var(--accent)' }} />}</span>
                  <span className="block truncate text-sm text-bone-300">{n.body}</span>
                  <span className="block text-xs text-bone-500">{formatDistanceToNow(new Date(n.at), { addSuffix: true })}</span>
                </span>
              </button>
            ))}
          </div>
          {notices.length > 0 && <div className="border-t border-white/[0.07] p-2"><button onClick={clear} className="w-full rounded-xl py-2.5 text-sm font-semibold text-bone-400 hover:bg-white/[0.04] hover:text-bone-100">Clear all notices</button></div>}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

export function Topbar() {
  const me = useStore(s => s.currentUser)!
  const setCommand = useUI(s => s.setCommand)
  const openQuickAdd = useUI(s => s.openQuickAdd)
  const bar = useRef<HTMLElement>(null)
  const hidden = useRef(false)
  const [scrolled, setScrolled] = useState(false)
  useLenis(({ scroll, direction }) => {
    setScrolled(scroll > 20)
    const hide = direction === 1 && scroll > 220
    if (hide !== hidden.current) {
      hidden.current = hide
      gsap.to(bar.current, { yPercent: hide ? -110 : 0, duration: 0.5, ease: 'ink' })
    }
  })
  return (
    <header ref={bar} className={cn('sticky top-0 z-30 flex h-[var(--topbar-h)] items-center gap-3 px-4 transition-[background,border-color] duration-500 md:px-8', scrolled ? 'border-b border-white/[0.06] bg-ink-950/80 backdrop-blur-xl' : 'border-b border-transparent')}>
      <Link to="/" className="grid h-11 w-11 place-items-center rounded-xl border border-white/10 bg-ink-900 md:hidden" aria-label="KiraList home"><Sigil size={26} /></Link>
      <button onClick={() => setCommand(true)} className="group flex h-12 min-w-0 flex-1 items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 text-left text-bone-400 transition-all duration-300 hover:border-white/20 hover:bg-white/[0.05] md:max-w-[460px]" data-cursor>
        <Search size={19} className="shrink-0 transition-transform duration-500 group-hover:scale-110" />
        <span className="truncate text-base">Search tasks, projects, pages</span>
        <kbd className="ml-auto hidden shrink-0 whitespace-nowrap rounded-md border border-white/15 px-2 py-0.5 font-mono text-sm text-bone-400 lg:inline">Ctrl K</kbd>
      </button>
      <div className="ml-auto flex items-center gap-1.5 md:gap-2">
        <Magnet padding={40} magnetStrength={4} wrapperClassName="!hidden sm:!inline-block">
          <button className="btn btn-primary" onClick={() => openQuickAdd()}><Plus size={19} strokeWidth={2.4} />Write a task</button>
        </Magnet>
        <Notifications />
        <UserMenu>
          <button className="rounded-full p-1 transition-transform duration-300 hover:scale-105" aria-label="Account and notebook switcher" data-cursor><Avatar id={me} size={40} ring /></button>
        </UserMenu>
      </div>
    </header>
  )
}

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { gsap, useGSAP, reducedMotion } from '@/lib/gsap'
import { cn } from '@/lib/utils'
import type { UserId } from '@/types'
import { Scene, sceneParallax } from '@/components/brand/Scene'
import { Sigil } from '@/components/brand/Logo'
import { LetterPick, PasswordField, Problem } from '@/components/account/parts'
import { bringIn, deviceNotebook, explain, goDevice, openCloud, setUp, signIn, signOut, signUp, useCloud } from '@/cloud/useCloud'
import { pendingInvite } from '@/cloud/invite'

function Choice<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: [T, string][]; label: string }) {
  return (
    <div role="group" aria-label={label} className="grid grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-ink-950/60 p-1.5">
      {options.map(([v, l]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)} className={cn('min-h-[44px] rounded-xl px-3 text-base font-semibold transition-colors', value === v ? 'bg-white/[0.12] text-bone-50' : 'text-bone-400 hover:text-bone-100')}>{l}</button>
      ))}
    </div>
  )
}

/** Runs a form action once at a time and turns a failure into a sentence. */
function useAction() {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const run = (fn: () => Promise<unknown>) => {
    if (busy) return
    setBusy(true); setProblem('')
    fn().catch(e => setProblem(explain(e))).finally(() => setBusy(false))
  }
  return { busy, problem, setProblem, run }
}

function Door() {
  const invited = !!pendingInvite()
  const [mode, setMode] = useState<'in' | 'up'>(invited ? 'up' : 'in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState(false)
  const { busy, problem, setProblem, run } = useAction()
  const submit = (e: FormEvent) => {
    e.preventDefault()
    setConfirm(false)
    run(async () => {
      if (mode === 'in') return signIn(email.trim(), password)
      if ((await signUp(email.trim(), password)) === 'confirm') { setConfirm(true); setMode('in') }
    })
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      {invited && <p className="text-center text-lg font-medium text-bone-100">You are invited to share a notebook.</p>}
      <Choice label="Sign in or create an account" value={mode} onChange={m => { setMode(m); setProblem('') }} options={[['in', 'Sign in'], ['up', 'Sign up']]} />
      {confirm && <p role="status" className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-base text-bone-100">Almost there. Open the link we sent to {email}, then sign in here.</p>}
      <label className="block"><span className="label">Email</span><input className="field" type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" inputMode="email" /></label>
      <PasswordField label="Password" value={password} onChange={setPassword} isNew={mode === 'up'} />
      {mode === 'up' && <p className="text-sm text-bone-400">At least 8 characters. Keep it somewhere safe, it cannot be reset by email yet.</p>}
      {problem && <Problem>{problem}</Problem>}
      <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'One moment' : mode === 'in' ? 'Sign in' : 'Create account'}</button>
      <p className="text-center text-base text-bone-400"><button type="button" onClick={goDevice} className="ink-link font-semibold text-bone-200 hover:text-bone-50">Use it without an account</button><br />Everything then stays in this browser.</p>
    </form>
  )
}

function Setup() {
  const nav = useNavigate()
  const email = useCloud(s => s.email)
  const device = useMemo(deviceNotebook, [])
  const [from, setFrom] = useState<UserId>(device?.last ?? 'banis')
  const [bring, setBring] = useState(true)
  const [name, setName] = useState(device ? device.users[device.last].name : '')
  const [how, setHow] = useState<'new' | 'join'>(pendingInvite() ? 'join' : 'new')
  const [code, setCode] = useState(pendingInvite())
  const [letter, setLetter] = useState<'L' | 'N'>(device?.users[device.last].portrait ?? (pendingInvite() ? 'N' : 'L'))
  const { busy, problem, run } = useAction()
  const both = !!device && device.count.banis > 0 && device.count.hex > 0
  const submit = (e: FormEvent) => {
    e.preventDefault()
    run(async () => {
      const old = device && bring ? device.users[from] : {}
      await setUp({ ...old, name: name.trim(), portrait: letter, sigil: letter }, how === 'join' ? code : undefined)
      if (device && bring) bringIn(device.pages, from)
      nav('/', { replace: true })
    })
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <h2 className="t-gothic text-center text-4xl text-bone-50">Your page</h2>
      <div className="flex items-end gap-4">
        <label className="block min-w-0 flex-1"><span className="label">Your name</span><input className="field" value={name} onChange={e => setName(e.target.value)} required maxLength={24} autoComplete="given-name" /></label>
        <LetterPick value={letter} onChange={setLetter} />
      </div>
      <Choice label="New notebook or join one" value={how} onChange={setHow} options={[['new', 'Start new'], ['join', 'I have a code']]} />
      {how === 'join'
        ? <label className="block"><span className="label">Invite code</span><input className="field font-mono uppercase tracking-wide" value={code} onChange={e => setCode(e.target.value)} required placeholder="XXXX-XXXX-XXXX" autoComplete="off" spellCheck={false} /></label>
        : <p className="text-base text-bone-300">You can invite one person later.</p>}
      {device && (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
          <label className="flex cursor-pointer items-center gap-3 text-base font-semibold text-bone-100"><input type="checkbox" checked={bring} onChange={e => setBring(e.target.checked)} className="h-5 w-5 shrink-0 accent-[color:var(--accent)]" />Bring in what is saved here</label>
          {bring && both && <select aria-label="Whose pages to bring in" className="field mt-3" value={from} onChange={e => setFrom(e.target.value as UserId)}>{(['banis', 'hex'] as UserId[]).map(u => <option key={u} value={u}>{device.users[u].name} and shared pages</option>)}</select>}
        </div>
      )}
      <p className="text-sm text-bone-400">The person you share with sees what you mark Shared and your focus minutes. Everything personal stays with you.</p>
      {problem && <Problem>{problem}</Problem>}
      <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'One moment' : 'Open the notebook'}</button>
      <p className="truncate text-center text-base text-bone-400">{email} · <button type="button" onClick={() => run(signOut)} className="ink-link font-semibold text-bone-200 hover:text-bone-50">Sign out</button></p>
    </form>
  )
}

function Opening() {
  const trouble = useCloud(s => s.trouble)
  const [slow, setSlow] = useState(false)
  useEffect(() => { const t = setTimeout(() => setSlow(true), 500); return () => clearTimeout(t) }, [])
  if (trouble) return (
    <div className="space-y-4">
      <Problem>{trouble}</Problem>
      <button className="btn btn-primary w-full" onClick={() => void openCloud()}>Try again</button>
      <button className="btn btn-ghost w-full" onClick={goDevice}>Use it without an account</button>
    </div>
  )
  return <p role="status" className={cn('py-6 text-center text-lg font-medium text-bone-300 transition-opacity', slow ? 'opacity-100' : 'opacity-0')}>Opening your notebook</p>
}

/** The front door when KiraList has accounts: sign in, create an account, or set up the first page. */
export default function Welcome() {
  const phase = useCloud(s => s.phase)
  const trouble = useCloud(s => s.trouble)
  const root = useRef<HTMLDivElement>(null)
  const bare = phase === 'opening' && !trouble
  useGSAP(() => {
    if (reducedMotion() || bare) return
    gsap.from('.lg-card', { y: 16, opacity: 0, duration: 0.4, ease: 'ink' })
  }, { scope: root, dependencies: [phase, bare] })
  const body: ReactNode = phase === 'signed-out' ? <Door /> : phase === 'setup' ? <Setup /> : <Opening />
  return (
    <div ref={root} onPointerMove={sceneParallax} className="relative min-h-[100dvh] overflow-hidden bg-ink-950">
      <Scene />
      <div className="relative z-10 mx-auto flex min-h-[100dvh] max-w-[1080px] flex-col items-center justify-center gap-8 px-5 py-8 lg:flex-row lg:justify-between lg:gap-16">
        <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
          <Sigil size={60} draw />
          <h1 className="t-gothic mt-3 text-[clamp(56px,9vw,120px)] leading-none text-bone-50">KiraList</h1>
          <p className="t-hand mt-1 text-4xl" style={{ color: 'var(--color-blood-400)' }}>Write your fate.</p>
          <p className="mt-4 hidden max-w-[400px] text-lg text-bone-200 lg:block">A notebook for your own tasks, and one you can share with one other person.</p>
        </div>
        <main key={phase} className={cn('w-full max-w-[440px]', !bare && 'lg-card rounded-[26px] border border-white/10 bg-ink-900/90 p-5 shadow-[0_40px_90px_-30px_rgba(0,0,0,0.95)] sm:p-7')}>{body}</main>
      </div>
    </div>
  )
}

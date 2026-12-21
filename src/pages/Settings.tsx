import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { useLenis } from 'lenis/react'
import { Camera, Download, Upload, RotateCcw, Trash2, Check } from 'lucide-react'
import { useStore } from '@/store/useStore'
import { useUI } from '@/store/useUI'
import { gsap, useGSAP, reducedMotion, onArrival } from '@/lib/gsap'
import { ACCENTS, IMG, accentFor } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { asset, PORTRAIT } from '@/lib/asset'
import type { Prefs } from '@/types'
import { PageHero } from '@/components/kit/PageHero'
import { Avatar, Modal, Reveal } from '@/components/kit'
import { AccountPanel } from '@/components/account/AccountPanel'
import { bringIn, useCloud } from '@/cloud/useCloud'
import { CLOUD_ON } from '@/cloud/config'
import { shrinkImage } from '@/lib/image'
import { Sigil, Wordmark } from '@/components/brand/Logo'

/** Each block enters differently: the number slides, the card unfolds from its top edge. */
function Block({ id, n, title, note, children, className }: { id?: string; n: string; title: string; note?: string; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLElement>(null)
  useGSAP(() => {
    if (reducedMotion() || onArrival(ref.current)) return
    const q = gsap.utils.selector(ref)
    const tl = gsap.timeline({ scrollTrigger: { trigger: ref.current, start: 'top 82%', once: true } })
    tl.from(q('.bl-n'), { xPercent: -60, opacity: 0, duration: 0.9, ease: 'ink' })
      .from(q('.bl-card'), { rotateX: -18, y: 40, opacity: 0, transformOrigin: '50% 0%', duration: 1, ease: 'ink' }, 0.1)
      .from(q('.bl-card > *'), { y: 16, opacity: 0, stagger: 0.06, duration: 0.6 }, 0.35)
  }, { scope: ref })
  return (
    <section id={id} ref={ref} className={cn('grid scroll-mt-[calc(var(--topbar-h)+24px)] gap-6 lg:grid-cols-[280px_1fr] lg:gap-12', className)} style={{ perspective: 1200 }}>
      <div className="lg:sticky lg:top-[calc(var(--topbar-h)+24px)] lg:self-start">
        <span className="bl-n t-gothic block text-6xl leading-none text-white/[0.12]">{n}</span>
        <h2 className="t-gothic mt-2 text-4xl text-bone-50">{title}</h2>
        {note && <p className="t-hand mt-1 text-2xl text-bone-400">{note}</p>}
      </div>
      <div className="bl-card space-y-6 rounded-[26px] border border-white/[0.07] bg-ink-900/55 p-5 md:p-8">{children}</div>
    </section>
  )
}

function Toggle({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <button role="switch" aria-checked={on} onClick={() => onChange(!on)} className="group flex w-full items-center justify-between gap-6 rounded-2xl px-1 py-2 text-left">
      <span><span className="block text-lg font-semibold text-bone-50">{label}</span><span className="block text-base text-bone-400">{hint}</span></span>
      <span className={cn('relative h-8 w-14 shrink-0 rounded-full border transition-colors duration-300', on ? 'border-transparent bg-[color:var(--accent)]' : 'border-white/15 bg-white/[0.05]')}>
        <span className={cn('absolute top-1/2 h-6 w-6 -translate-y-1/2 rounded-full bg-bone-50 shadow transition-all duration-300 ease-[cubic-bezier(.2,.9,.3,1.3)] group-active:w-7', on ? 'left-[calc(100%-28px)]' : 'left-[3px]')} />
      </span>
    </button>
  )
}

function Stepper({ label, value, onChange, min, max, step, unit }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step: number; unit: string }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between"><span className="label">{label}</span><span className="t-num text-3xl text-bone-50">{value}<span className="ml-1 text-lg text-bone-400">{unit}</span></span></div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} aria-label={label} className="h-2 w-full cursor-pointer accent-[color:var(--accent)]" />
      <div className="mt-1 flex justify-between text-sm text-bone-500"><span>{min}{unit}</span><span>{max}{unit}</span></div>
    </div>
  )
}

export default function Settings() {
  const me = useStore(s => s.currentUser) ?? 'banis'
  const user = useStore(s => s.users[me])
  const prefs = useStore(s => s.prefs)
  const updateUser = useStore(s => s.updateUser)
  const setPrefs = useStore(s => s.setPrefs)
  const resetData = useStore(s => s.resetData)
  const importData = useStore(s => s.importData)
  const toast = useUI(s => s.toast)
  const [name, setName] = useState(user.name)
  const [motto, setMotto] = useState(user.motto)
  const [resetOpen, setResetOpen] = useState(false)
  const avatarInput = useRef<HTMLInputElement>(null)
  const importInput = useRef<HTMLInputElement>(null)
  const current = accentFor(user.accent)
  const signed = useCloud(s => s.phase === 'ready')
  const { hash } = useLocation()
  const lenis = useLenis()
  useEffect(() => {
    if (hash !== '#account') return
    const t = setTimeout(() => {
      const el = document.getElementById('account')
      if (!el) return
      if (!lenis) return el.scrollIntoView()
      lenis.resize() // it may still have the height of the page before this one
      lenis.scrollTo(el, { immediate: true, force: true, offset: -100 })
    }, 60)
    return () => clearTimeout(t)
  }, [hash, lenis])

  const saveProfile = () => {
    if (!name.trim()) { toast({ kind: 'error', title: 'A name is required', body: 'The book cannot hold a blank name.' }); return }
    updateUser(me, { name: name.trim(), motto: motto.trim() })
    toast({ kind: 'success', title: 'Profile saved', body: 'Your name is written.' })
  }
  const dirty = name !== user.name || motto !== user.motto

  const onAvatar = async (f?: File) => {
    if (!f) return
    if (!f.type.startsWith('image/')) { toast({ kind: 'error', title: 'That is not an image', body: 'Choose a JPG, PNG or WebP file.' }); return }
    try { updateUser(me, { avatar: await shrinkImage(f, 256, true) }); toast({ kind: 'success', title: 'Portrait updated' }) }
    catch { toast({ kind: 'error', title: 'Could not read that image', body: 'Try a different file.' }) }
  }

  const exportData = () => {
    const s = useStore.getState()
    const data = { app: 'KiraList', version: 1, exportedAt: new Date().toISOString(), seat: me, users: s.users, tasks: s.tasks, events: s.events, projects: s.projects, goals: s.goals, focus: s.focus, activity: s.activity, notices: s.notices, achievements: s.achievements, prefs: s.prefs }
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `kiralist-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    toast({ kind: 'success', title: 'Ledger exported', body: 'A copy of everything was saved as JSON.' })
  }
  const onImport = async (f?: File) => {
    if (!f) return
    try {
      const d = JSON.parse(await f.text())
      if (d?.app !== 'KiraList' || !Array.isArray(d.tasks)) throw new Error('shape')
      if (signed) {
        // an account only takes in your own pages and the shared ones, and never replaces what is already here
        const n = bringIn(d, d.seat === 'hex' || d.seat === 'banis' ? d.seat : me)
        toast({ kind: 'success', title: 'Import finished', body: n ? `${n} ${n === 1 ? 'task' : 'tasks'} added.` : 'No new tasks in that file.' })
      } else {
        importData(d)
        toast({ kind: 'success', title: 'Ledger restored', body: `${d.tasks.length} tasks brought back.` })
      }
    } catch {
      toast({ kind: 'error', title: 'Import failed', body: 'That file is not a KiraList export.' })
    }
    if (importInput.current) importInput.current.value = ''
  }

  const pref = <K extends keyof Prefs>(k: K, v: Prefs[K]) => setPrefs({ [k]: v } as Partial<Prefs>)

  return (
    <div className="pb-28">
      <PageHero variant="split" title="Settings" kanji="設" note="Shape the book to your hand." img={IMG.fountain_pen} imgClass="grade" />

      <div className="mx-auto max-w-[1200px] space-y-20 px-5 md:px-10">
        <Block n="01" title="Your name" note="how the book knows you">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
            <div className="relative w-fit">
              <Avatar id={me} size={112} ring />
              <button onClick={() => avatarInput.current?.click()} aria-label="Upload a portrait" className="absolute -bottom-1 -right-1 grid h-11 w-11 place-items-center rounded-full border border-white/15 bg-ink-850 text-bone-100 transition-transform hover:scale-110"><Camera size={19} /></button>
              <input ref={avatarInput} type="file" accept="image/*" hidden onChange={e => onAvatar(e.target.files?.[0])} />
            </div>
            <div className="space-y-1">
              <p className="t-gothic text-4xl text-bone-50">{name || 'Unnamed'}</p>
              <p className="t-hand text-2xl text-bone-300">{motto || 'No motto yet'}</p>
              {user.avatar && <button onClick={() => updateUser(me, { avatar: undefined })} className="ink-link text-base font-semibold text-bone-400 hover:text-bone-50">Remove photo, use letter</button>}
            </div>
          </div>
          <div>
            <span className="label">Portrait letter</span>
            <div className="mt-2 flex gap-3" role="radiogroup" aria-label="Portrait letter">
              {(['L', 'N'] as const).map(l => {
                const on = user.portrait === l && !user.avatar
                return (
                  <button key={l} role="radio" aria-checked={on} aria-label={`Use the ${l} portrait`} onClick={() => updateUser(me, { portrait: l, avatar: undefined })}
                    className={cn('grid h-20 w-20 place-items-center rounded-full border-2 bg-ink-900 transition-all duration-300 hover:-translate-y-0.5', on ? 'border-[color:var(--accent)]' : 'border-white/10 hover:border-white/30')}>
                    <span aria-hidden className="block h-[62%] w-[62%]" style={{ background: on ? 'var(--accent-soft)' : '#f4efe5', WebkitMaskImage: `url(${PORTRAIT[l]})`, maskImage: `url(${PORTRAIT[l]})`, WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', WebkitMaskPosition: 'center', maskPosition: 'center' }} />
                  </button>
                )
              })}
            </div>
          </div>
          <label className="block"><span className="label">Name</span><input className="field mt-2" value={name} maxLength={24} onChange={e => setName(e.target.value)} /></label>
          <label className="block"><span className="label">Motto</span><input className="field mt-2" value={motto} maxLength={80} onChange={e => setMotto(e.target.value)} /></label>
          <div className="flex justify-end"><button className="btn btn-primary" disabled={!dirty} onClick={saveProfile}><Check size={18} /> Save profile</button></div>
        </Block>

        <Block n="02" title="Your ink" note="the color you write in">
          <p className="text-lg text-bone-300">Changes buttons, highlights and progress for {user.name} only. Charts keep each person's identity color so the two of you stay easy to tell apart.</p>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {ACCENTS.map(a => {
              const on = a.id === current.id
              return (
                <button key={a.id} onClick={() => updateUser(me, { accent: a.color })} aria-pressed={on}
                  className={cn('group relative flex items-center gap-3 overflow-hidden rounded-2xl border p-4 text-left transition-all duration-300 hover:-translate-y-0.5', on ? 'border-transparent' : 'border-white/[0.08] hover:border-white/20')}
                  style={on ? { boxShadow: `inset 0 0 0 2px ${a.color}`, background: `color-mix(in oklab, ${a.color} 10%, transparent)` } : undefined}>
                  <span className="t-jp grid h-12 w-12 shrink-0 place-items-center rounded-full text-2xl transition-transform duration-500 group-hover:rotate-12" style={{ background: `radial-gradient(circle at 30% 30%, ${a.soft}, ${a.color} 55%, ${a.deep})`, color: '#0b0b0d' }}>{a.kanji}</span>
                  <span className="font-semibold text-bone-50">{a.name}</span>
                  {on && <Check size={18} className="ml-auto" style={{ color: a.soft }} />}
                </button>
              )
            })}
          </div>
        </Block>

        <Block n="03" title="Focus ritual" note="how long you stay in the quiet room">
          <div className="grid gap-8 sm:grid-cols-2 xl:grid-cols-3">
            <Stepper label="Focus length" value={user.focusMinutes} min={10} max={90} step={5} unit="m" onChange={v => updateUser(me, { focusMinutes: v })} />
            <Stepper label="Break length" value={user.breakMinutes} min={3} max={30} step={1} unit="m" onChange={v => updateUser(me, { breakMinutes: v })} />
            <Stepper label="Daily target" value={user.dailyFocusTarget} min={30} max={480} step={15} unit="m" onChange={v => updateUser(me, { dailyFocusTarget: v })} />
          </div>
        </Block>

        <Block n="04" title="Atmosphere" note={signed ? 'for this device only' : 'shared by both of you on this device'}>
          <div className="divide-y divide-white/[0.06]">
            <Toggle on={prefs.motion === 'full'} onChange={v => pref('motion', v ? 'full' : 'reduced')} label="Cinematic motion" hint="Page transitions, scroll scenes and ink effects. Turn off for calmer, instant changes." />
            <Toggle on={prefs.cursor} onChange={v => pref('cursor', v)} label="Custom cursor" hint="A small dot that opens into a ring over anything you can click. Turn it off to use your system pointer." />
            <Toggle on={prefs.sound} onChange={v => pref('sound', v)} label="Chime when a focus session ends" hint="A soft bell from the browser. No sound files are downloaded." />
          </div>
          <div>
            <span className="label">Week starts on</span>
            <div className="mt-3 inline-flex rounded-full border border-white/10 p-1" role="radiogroup" aria-label="Week starts on">
              {([[1, 'Monday'], [0, 'Sunday']] as const).map(([v, l]) => (
                <button key={v} role="radio" aria-checked={prefs.weekStartsOn === v} onClick={() => pref('weekStartsOn', v)}
                  className={cn('rounded-full px-5 py-2 text-base font-semibold transition-colors', prefs.weekStartsOn === v ? 'bg-bone-50 text-ink-950' : 'text-bone-300 hover:text-bone-50')}>{l}</button>
              ))}
            </div>
          </div>
        </Block>

        {CLOUD_ON && <Block id="account" n="05" title="Account" note={signed ? 'your notebook, everywhere' : 'take the notebook with you'}><AccountPanel /></Block>}

        <Block n={CLOUD_ON ? '06' : '05'} title="The ledger" note={signed ? 'a copy for safekeeping' : 'everything lives in this browser'}>
          <p className="text-lg text-bone-300">{signed ? 'Export a copy of everything you can see. Importing a file adds what is missing and leaves the rest alone.' : "KiraList keeps all tasks, projects and history in this browser's storage. Export a copy to move it to another device or keep it safe."}</p>
          <div className="flex flex-wrap gap-3">
            <button className="btn btn-primary" onClick={exportData}><Download size={18} /> Export as JSON</button>
            <button className="btn btn-ghost" onClick={() => importInput.current?.click()}><Upload size={18} /> Import a file</button>
            <input ref={importInput} type="file" accept="application/json,.json" hidden onChange={e => onImport(e.target.files?.[0])} />
          </div>
          {!signed && <div className="rounded-2xl border border-blood-700/40 bg-blood-950/30 p-5">
            <p className="text-lg font-bold text-bone-50">Erase everything and start blank</p>
            <p className="mt-1 text-base text-bone-300">Deletes every task, project, goal, event and history entry for both of you and resets both profiles. This cannot be undone.</p>
            <button className="btn mt-4" style={{ background: 'var(--color-blood-700)', color: 'white' }} onClick={() => setResetOpen(true)}><RotateCcw size={18} /> Reset all data</button>
          </div>}
        </Block>

        <Reveal kind="blur">
          <section className="relative overflow-hidden rounded-[30px] border border-white/[0.07]">
            <img src={IMG.manga_cathedral} alt="" className="grade-mono absolute inset-0 h-full w-full object-cover opacity-25" />
            <div className="relative grid items-center gap-10 p-8 md:grid-cols-[auto_1fr] md:p-12">
              <div className="flex items-center gap-6">
                <img src={asset('/app-icon.svg')} alt="KiraList app icon" className="h-28 w-28 rounded-[26px] shadow-[0_30px_60px_-20px_rgba(0,0,0,0.9)] transition-transform duration-700 hover:rotate-[-6deg] hover:scale-105" />
                <Sigil size={72} draw drop={'var(--accent)'} />
              </div>
              <div>
                <Wordmark className="text-6xl" />
                <p className="t-hand mt-2 text-3xl text-bone-200">Write your fate.</p>
                <p className="mt-4 max-w-lg text-base text-bone-300">A private notebook for two. Version 1.0. Nib-K sigil, kanji seals and ink masks are original to KiraList; photography is graded reference imagery.</p>
              </div>
            </div>
          </section>
        </Reveal>
      </div>

      <Modal open={resetOpen} onOpenChange={setResetOpen} title="Erase the notebook?">
        <p className="text-lg text-bone-200">Every task, project, goal, event and history entry will be deleted for both of you, and both profiles go back to their defaults. Exported files are not affected.</p>
        <div className="mt-6 flex justify-end gap-3">
          <button className="btn btn-ghost" onClick={() => setResetOpen(false)}>Keep my data</button>
          <button className="btn" style={{ background: 'var(--color-blood-600)', color: 'white' }} onClick={() => { resetData(); setResetOpen(false); toast({ kind: 'info', title: 'Notebook erased', body: 'Every page is blank again.' }) }}><Trash2 size={18} /> Erase and reset</button>
        </div>
      </Modal>
    </div>
  )
}

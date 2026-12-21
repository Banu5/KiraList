import { create } from 'zustand'
import type { Session } from '@supabase/supabase-js'
import type { Prefs, User, UserId } from '@/types'
import { emptyData, freshUsers } from '@/data/seed'
import { useStore } from '@/store/useStore'
import { useTimer } from '@/store/useTimer'
import { useUI } from '@/store/useUI'
import { SyncEngine, profileOf, type Host, type Snapshot } from './engine'
import { ALL_KINDS, KINDS, PAGE_KEYS, blankPages, pagesFor, type Item, type Pages } from './items'
import { CLOUD_ON, loginOf } from './config'
import { gate, loadPrefs, savePrefs } from './gate'
import { forgetInvite, pendingInvite } from './invite'
import { same } from './merge'

/** device: no server is set up, everything stays in this browser. The rest is the way from the front door to an open notebook. */
export type Phase = 'device' | 'opening' | 'signed-out' | 'ready'
export type SyncState = 'saved' | 'saving' | 'offline' | 'error'

interface CloudState {
  phase: Phase
  /** Why opening the notebook failed, if it did. */
  trouble: string | null
  sync: SyncState
  invite: string | null
  /** Has the other person joined? */
  partner: boolean
}

export const useCloud = create<CloudState>(() => ({ phase: CLOUD_ON ? 'opening' : 'device', trouble: null, sync: 'saved', invite: null, partner: false }))
const set = useCloud.setState

type Client = typeof import('./client')
let client: Client | null = null
const load = async () => (client ??= await import('./client'))

/* ---------- plain words for what can go wrong ---------- */

const WORDS: [RegExp, string][] = [
  [/invalid login credentials/i, 'That is not the right password.'],
  [/already registered|already been registered/i, 'This page already has a password. Go back and enter it.'],
  [/invite_not_found|not_invited|database error saving new user/i, 'That invite link has been used or replaced. Ask for a new one.'],
  [/email not confirmed/i, 'Turn off Confirm email in the Supabase project, then try again.'],
  [/password.*(at least|short|weak|characters)|weak.?password/i, 'Choose a longer password, at least 8 characters.'],
  [/different from the old/i, 'The new password has to be different from the old one.'],
  [/rate limit|too many|security purposes/i, 'Too many tries in a short time. Wait a minute and try again.'],
  [/notebook_full/, 'You are both here already, so no invite is needed.'],
  [/could not find the function|schema cache/i, 'The database is not set up yet. Run supabase/schema.sql in the Supabase SQL Editor, then try again.'],
  [/invalid api key|no api key/i, 'The Supabase key in src/cloud/config.ts is not right.'],
  [/failed to fetch|networkerror|load failed|network request failed/i, 'No connection to the server. Check your internet and try again.'],
]
export const explain = (e: unknown) => {
  const m = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e)
  return WORDS.find(([r]) => r.test(m))?.[1] ?? 'Something went wrong on the server. Try again in a moment.'
}
const isOffline = (e: unknown) => !navigator.onLine || /fetch|network|load failed/i.test(e instanceof Error ? e.message : '')

/* ---------- the notebook that is open ---------- */

const snapKey = (uid: string) => `kiralist.cloud.${uid}`
const readSnap = (uid: string): Snapshot | null => {
  try { const s = JSON.parse(localStorage.getItem(snapKey(uid)) ?? 'null'); return s?.v === 1 && s.notebook ? s : null } catch { return null }
}

let open: { uid: string; engine: SyncEngine; now: () => Promise<void>; tell: () => void; stop: () => void } | null = null

const seatOf = (e: SyncEngine, seat: UserId): User => {
  const blank = freshUsers()[seat]
  const p = e.profiles[seat]
  return { ...blank, ...p, id: seat }
}

function start(uid: string, client: Client, snap: Snapshot | null) {
  gate.account = true
  const engine = new SyncEngine(client.api, host())
  let live = false, channel: ReturnType<Client['listen']> | null = null, channelFor = ''
  let timer = 0, saver = 0, tries = 0, lastFetch = 0, ended = false, wantFetch = false

  function host(): Host {
    return {
      pages: () => useStore.getState(),
      setPages: p => useStore.setState(p),
      profile: () => useStore.getState().users[engine.seat],
      onPeople: e => {
        const s = useStore.getState(), other: UserId = e.seat === 'banis' ? 'hex' : 'banis'
        const mine: User = e.mineMerged ? { ...freshUsers()[e.seat], ...e.mineMerged, id: e.seat } : s.users[e.seat]
        const users = { ...s.users, [e.seat]: mine, [other]: seatOf(e, other) } as Record<UserId, User>
        useStore.setState({ users, currentUser: e.seat })
        set({ invite: e.invite, partner: e.seats.length > 1 })
      },
      onNotices: list => list.slice(0, 3).forEach(n => useUI.getState().toast({ kind: n.type, title: n.title, body: n.body, link: n.link })),
      onTooLarge: item => useUI.getState().toast({ kind: 'error', title: 'Too large to sync', body: `"${(item as { title?: string }).title ?? 'One item'}" stays on this device. Remove an attachment to sync it.` }),
    }
  }

  const save = () => {
    clearTimeout(saver)
    if (ended || !engine.notebook) return
    try { localStorage.setItem(snapKey(uid), JSON.stringify(engine.snapshot())) } catch { /* the browser's storage is full: the server still has everything that was sent */ }
  }
  const saveSoon = () => { clearTimeout(saver); saver = window.setTimeout(save, 250) }

  const run = async (fetchToo: boolean) => {
    clearTimeout(timer)
    if (ended) return
    fetchToo ||= wantFetch
    wantFetch = false
    if (engine.pending()) set({ sync: 'saving' })
    try {
      if (fetchToo) lastFetch = Date.now()
      const r = await engine.sync(fetchToo)
      if (ended) return
      if (r === 'none') { // the account was deleted on another device
        localStorage.removeItem(snapKey(uid))
        void client.supabase.auth.signOut({ scope: 'local' }).catch(() => {})
        shut('signed-out')
        return
      }
      tries = 0
      if (r === 'sent') channel?.tell()
      if (channelFor !== engine.notebook) {
        channel?.stop()
        channelFor = engine.notebook
        channel = client.listen(engine.notebook, () => plan(150, true), v => { live = v; if (v) channel?.tell() })
      }
      set({ sync: engine.pending() ? 'saving' : 'saved' })
      if (engine.pending()) plan(400, false)
      save()
    } catch (e) {
      if (ended) return
      set({ sync: isOffline(e) ? 'offline' : 'error' })
      plan(Math.min(60_000, 2000 * 2 ** tries++), true)
      save()
      throw e
    }
  }
  const plan = (ms: number, fetchToo: boolean) => { wantFetch ||= fetchToo; clearTimeout(timer); timer = window.setTimeout(() => { run(fetchToo).catch(() => {}) }, ms) }

  const unsub = useStore.subscribe((s, p) => {
    if (s.prefs !== p.prefs) savePrefs(s.prefs)
    if (PAGE_KEYS.every(k => s[k] === p[k]) && s.users === p.users) return
    saveSoon()
    if (tries === 0) plan(600, false)
  })
  const look = () => { if (document.visibilityState === 'visible' && Date.now() - lastFetch > 3000) plan(0, true) }
  const back = () => { tries = 0; plan(0, true) }
  const hide = () => { if (document.visibilityState === 'hidden') { save(); if (engine.pending() && tries === 0) plan(0, false) } }
  // open devices are told at once over the live channel; this is the safety net for when that is down
  const poll = window.setInterval(() => { if (document.visibilityState === 'visible' && tries === 0 && Date.now() - lastFetch > (live ? 120_000 : 15_000)) plan(0, true) }, 5000)
  window.addEventListener('focus', look)
  window.addEventListener('online', back)
  window.addEventListener('pagehide', save)
  document.addEventListener('visibilitychange', look)
  document.addEventListener('visibilitychange', hide)

  const finish = () => {
    if (ended) return
    ended = true
    clearTimeout(timer); clearTimeout(saver); clearInterval(poll)
    unsub(); channel?.stop()
    window.removeEventListener('focus', look); window.removeEventListener('online', back); window.removeEventListener('pagehide', save)
    document.removeEventListener('visibilitychange', look); document.removeEventListener('visibilitychange', hide)
    open = null
  }

  useStore.setState({ ...blankPages(), prefs: { ...useStore.getState().prefs, ...(loadPrefs() as Partial<Prefs> | null) } })
  if (snap) engine.restore(snap)
  open = { uid, engine, now: () => run(true), tell: () => channel?.tell(), stop: finish }
}

/** Puts the notebook of this account away and brings back the one kept on this device, if any. */
function shut(phase: Phase) {
  open?.stop()
  useTimer.setState({ taskId: null })
  if (gate.account) {
    useStore.setState({ ...emptyData(), currentUser: null }) // out of memory first, still without touching this device's notebook
    gate.account = false
    void useStore.persist.rehydrate()
  }
  set({ phase, invite: null, partner: false, sync: 'saved', trouble: null })
}

async function enter(session: Session) {
  if (open?.uid === session.user.id) return
  open?.stop()
  const c = await load()
  set({ trouble: null })
  const snap = readSnap(session.user.id)
  start(session.user.id, c, snap)
  if (snap) { set({ phase: 'ready' }); bringDevice(); open!.now().catch(() => {}); return } // open at once from this device, then catch up
  try {
    await open!.now()
    if (open) { set({ phase: 'ready' }); bringDevice() }
  } catch (e) {
    open?.stop()
    set({ phase: 'opening', trouble: explain(e) })
  }
}

/** Called once when the app starts, and again by the retry button. */
let watching = false
export async function openCloud() {
  if (!CLOUD_ON || open) return
  set({ phase: 'opening', trouble: null })
  try {
    const { supabase } = await load()
    const { data } = await supabase.auth.getSession()
    if (data.session) await enter(data.session)
    else set({ phase: 'signed-out' })
    if (watching) return
    watching = true
    supabase.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && open) shut('signed-out') }) // also when it happens in another tab
  } catch (e) { set({ phase: 'opening', trouble: explain(e) }) }
}

/* ---------- what the screens can do ---------- */

/** What the front door shows for a seat: ask for the password, let them choose one, or wait for an invite link. */
export type Door = Record<UserId, 'taken' | 'free' | 'waiting'>
export const readDoor = async () => (await load()).call<Door>('kl_door', { p_code: pendingInvite() || null })

export async function signIn(seat: UserId, password: string) {
  const { supabase } = await load()
  const { data, error } = await supabase.auth.signInWithPassword({ email: loginOf(seat), password })
  if (error) throw error
  await enter(data.session)
}

/** The first visit: the password is chosen here. The database seats the person, or refuses when the invite is not right. */
export async function claim(seat: UserId, password: string) {
  const { supabase } = await load()
  const { data, error } = await supabase.auth.signUp({ email: loginOf(seat), password, options: { data: { invite: pendingInvite() } } })
  if (error) throw error
  if (!data.session) throw new Error('email not confirmed')
  forgetInvite() // used up
  await enter(data.session)
}

export async function signOut() {
  const c = await load()
  if (open) {
    const { uid, engine } = open
    await open.now().catch(() => {})
    if (engine.pending()) throw new Error('unsent')
    open?.stop()
    localStorage.removeItem(snapKey(uid)) // nothing of this account stays behind on a shared computer
  }
  await c.supabase.auth.signOut({ scope: 'local' })
  shut('signed-out')
}
/** Signs out even though the last changes could not be sent. They wait on this device for the next sign-in. */
export async function signOutAnyway() {
  const c = await load()
  open?.stop()
  await c.supabase.auth.signOut({ scope: 'local' }).catch(() => {})
  shut('signed-out')
}

export async function newInvite() { const c = await load(); set({ invite: await c.call<string>('kl_new_invite') }); await open?.now() }

export async function changePassword(password: string) {
  const { supabase } = await load()
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw error
}

export async function deleteAccount() {
  const c = await load()
  const uid = open?.uid
  await c.call('kl_delete_account')
  open?.tell() // so the other person sees at once that the seat is free
  open?.stop()
  if (uid) localStorage.removeItem(snapKey(uid))
  await c.supabase.auth.signOut({ scope: 'local' }).catch(() => {})
  shut('signed-out')
}

export const retrySync = () => open?.now().catch(() => {})

export const inviteLink = (code: string) => `${location.origin}${import.meta.env.BASE_URL}?invite=${code}`

/* ---------- bringing in pages written before there was a password ---------- */

/** What this person wrote in this browser before signing in comes along once. The old copy stays where it is. */
function bringDevice() {
  const s = useStore.getState(), me = s.currentUser
  const done = `kiralist.brought.${me}`
  if (!me || localStorage.getItem(done)) return
  try {
    const old = JSON.parse(localStorage.getItem('kiralist.v1') ?? 'null')?.state as (Partial<Pages> & { users?: Record<UserId, User> }) | undefined
    if (old) {
      const n = bringIn(old, me), was = old.users?.[me]
      if (was && same(profileOf(s.users[me]), profileOf(freshUsers()[me]))) s.updateUser(me, profileOf(was))
      if (n) useUI.getState().toast({ kind: 'success', title: 'Your tasks came along', body: `${n} ${n === 1 ? 'task' : 'tasks'} from this browser.` })
    }
    localStorage.setItem(done, '1')
  } catch { /* unreadable or full storage: the notebook opens without them */ }
}

/** Adds one person's pages to the open notebook. Items that are already there are left alone. */
export function bringIn(pages: Partial<Pages>, from: UserId) {
  const s = useStore.getState(), me = s.currentUser
  if (!me) return 0
  const add = pagesFor(pages, from, me), patch: Partial<Pages> = {}
  let n = 0
  for (const kind of ALL_KINDS) {
    const { key, order } = KINDS[kind], have = new Set((s[key] as Item[]).map(x => x.id))
    const fresh = (add[key] as Item[]).filter(x => !have.has(x.id))
    if (!fresh.length) continue
    ;(patch[key] as Item[]) = [...(s[key] as Item[]), ...fresh].sort(order)
    if (key === 'tasks') n = fresh.length
  }
  useStore.setState(patch)
  return n
}

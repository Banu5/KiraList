import type { Notice, User, UserId } from '@/types'
import { ALL_KINDS, KINDS, blankPages, indexOf, swapSeats, type Item, type Kind, type Pages } from './items'
import { merge3, plain, same } from './merge'

export interface Row { id: string; kind: Kind; rev: number; data?: unknown; gone?: boolean }
export interface Pull {
  notebook: string; rev: number; seat: UserId; seats: UserId[]; invite: string | null
  profiles: Partial<Record<UserId, Partial<User>>>; items: Row[]
}
export interface Change { id: string; kind: Kind; seat: UserId; shared: boolean; base: number; data?: unknown; gone?: boolean }
export interface Result extends Partial<Row> { id: string; status: 'ok' | 'conflict' | 'denied' | 'too_large' }

export interface Api {
  pull(since: number): Promise<Pull | null>
  push(changes: Change[]): Promise<Result[]>
  saveProfile(p: Partial<User>): Promise<void>
}

/** The app as the engine sees it. */
export interface Host {
  pages(): Pages
  setPages(p: Partial<Pages>): void
  profile(): Partial<User>
  /** The notebook, the people in it or their profiles changed. */
  onPeople(e: SyncEngine): void
  onNotices(list: Notice[]): void
  onTooLarge(item: Item): void
}

interface Shadow { kind: Kind; rev: number; data: unknown; ref?: Item }
export interface Snapshot {
  v: 1; notebook: string; seat: UserId; seats: UserId[]; invite: string | null; cursor: number
  profiles: Partial<Record<UserId, Partial<User>>>; mine: Partial<User>
  rows: [string, Kind, number, unknown][]
  /** What is not on the server yet: a changed or new item, or null for a deletion. */
  over: [string, Kind, unknown][]
}

export const PROFILE_KEYS = ['name', 'motto', 'sigil', 'portrait', 'accent', 'avatar', 'focusMinutes', 'breakMinutes', 'dailyFocusTarget'] as const
export const profileOf = (u: Partial<User>) => Object.fromEntries(PROFILE_KEYS.filter(k => u[k] !== undefined).map(k => [k, u[k]])) as Partial<User>

const BATCH_ITEMS = 100, BATCH_CHARS = 1_500_000

/** A merged task must not end up both open and completed. */
function tidy(kind: Kind, x: any): Item {
  if (kind !== 'task') return x
  if (x.status !== 'done' && (x.completedAt || x.completedBy)) { const { completedAt: _a, completedBy: _b, ...rest } = x; return rest }
  if (x.status === 'done' && !x.completedAt) return { ...x, completedAt: x.updatedAt }
  return x
}

/**
 * Keeps the notebook on this device and the one on the server the same.
 * The app always writes to its own copy first. `shadow` remembers what the server last had, so whatever
 * differs from it is still to be sent. That makes it safe to close the tab, go offline or retry at any moment.
 */
export class SyncEngine {
  notebook = ''
  seat: UserId = 'banis'
  seats: UserId[] = []
  invite: string | null = null
  profiles: Partial<Record<UserId, Partial<User>>> = {}
  private cursor = 0
  private shadow = new Map<string, Shadow>()
  private blocked = new WeakSet<Item>()
  private tail: Promise<unknown> = Promise.resolve()

  constructor(private api: Api, private host: Host) {}

  /* ---------- one thing at a time ---------- */

  private lock<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.tail.then(fn, fn)
    this.tail = run.catch(() => {})
    return run
  }

  /** Sends what is new here and, unless told otherwise, fetches what is new there. Returns 'none' when the account has no notebook. */
  sync(fetchToo = true): Promise<'ok' | 'sent' | 'none'> {
    return this.lock(async () => {
      if ((fetchToo || !this.notebook) && !(await this.fetch())) return 'none'
      return (await this.send()) ? 'sent' : 'ok'
    })
  }

  /** Runs something that moves this account to another notebook, after everything here is safely stored. */
  move(fn: () => Promise<unknown>): Promise<void> {
    return this.lock(async () => {
      if (this.notebook) { await this.fetch(); await this.send() }
      await fn()
      await this.fetch()
    })
  }

  /* ---------- fetching ---------- */

  private async fetch() {
    let p = await this.api.pull(this.cursor)
    if (!p) return false
    const first = !this.notebook
    if (p.notebook !== this.notebook) {
      if (this.cursor > 0) p = (await this.api.pull(0)) ?? p
      this.moveTo(p)
    }
    const people = first || !same(p.seats, this.seats) || p.invite !== this.invite || Object.keys(p.profiles).length > 0
    this.seats = p.seats
    this.invite = p.invite
    const mineBefore = this.profiles[this.seat]
    for (const s of Object.keys(p.profiles) as UserId[]) {
      const theirs = p.profiles[s]!
      this.profiles[s] = theirs
      if (s === this.seat && mineBefore) this.mineMerged = merge3(mineBefore, profileOf(this.host.profile()), theirs) as Partial<User>
      else if (s === this.seat) this.mineMerged = theirs
    }
    for (const s of ['banis', 'hex'] as UserId[]) if (!p.seats.includes(s)) delete this.profiles[s]
    const fresh = this.apply(p.items)
    this.cursor = p.rev
    if (people) this.host.onPeople(this)
    this.mineMerged = null
    if (!first && fresh.length) this.host.onNotices(fresh)
    return true
  }

  /** Set while people are being announced: what this person's own profile should now be. */
  mineMerged: Partial<User> | null = null

  private moveTo(p: Pull) {
    // edits made here that never reached the old notebook come along to the new one
    const waiting = this.notebook ? this.diff().filter(c => !c.gone) : []
    const old = this.shadow, swap = this.notebook && p.seat !== this.seat
    this.notebook = p.notebook
    this.seat = p.seat
    this.profiles = {}
    this.cursor = 0
    this.shadow = new Map()
    this.host.setPages(blankPages())
    if (!waiting.length) return
    const arrived = new Map(p.items.map(r => [r.id, r]))
    const pages = blankPages()
    for (const c of waiting) {
      const at = <T,>(v: T) => (swap ? swapSeats(v) : v)
      const base = old.get(c.id), there = arrived.get(c.id)
      if (there && base) this.shadow.set(c.id, { kind: c.kind, rev: -1, data: at(base.data) })
      ;(pages[KINDS[c.kind].key] as Item[]).push(at(c.data) as Item)
    }
    this.host.setPages(pages)
  }

  /** Brings rows from the server into the notebook, keeping edits that are still waiting to be sent. */
  private apply(rows: Row[]): Notice[] {
    if (!rows.length) return []
    const here = indexOf(this.host.pages())
    const put = new Map<Kind, Map<string, Item>>(), drop = new Set<string>(), fresh: Notice[] = []
    for (const r of rows) {
      const sh = this.shadow.get(r.id), mine = here.get(r.id)?.item
      if (r.gone) {
        if (sh) { this.shadow.delete(r.id); if (mine) drop.add(r.id) }
        continue
      }
      if (sh && sh.rev === r.rev) continue
      if (!mine && sh) { this.shadow.set(r.id, { kind: r.kind, rev: r.rev, data: r.data }); continue } // deleted here, not sent yet
      const edited = !!mine && !(sh && (sh.ref === mine || same(sh.data, mine)))
      const next = edited ? tidy(r.kind, merge3(sh?.data, mine, r.data)) : (r.data as Item)
      this.shadow.set(r.id, { kind: r.kind, rev: r.rev, data: r.data, ref: edited ? undefined : next })
      if (!put.has(r.kind)) put.set(r.kind, new Map())
      put.get(r.kind)!.set(r.id, next)
      if (!mine && r.kind === 'notice' && !(next as Notice).read) fresh.push(next as Notice)
    }
    this.write(put, drop)
    return fresh
  }

  private write(put: Map<Kind, Map<string, Item>>, drop: Set<string>) {
    const pages = this.host.pages(), patch: Partial<Pages> = {}
    for (const kind of ALL_KINDS) {
      const d = KINDS[kind], list = pages[d.key] as Item[], add = new Map(put.get(kind) ?? [])
      if (!add.size && !list.some(x => drop.has(x.id))) continue
      const next = list.filter(x => !drop.has(x.id)).map(x => { const n = add.get(x.id); add.delete(x.id); return n ?? x })
      ;(patch[d.key] as Item[]) = add.size ? [...next, ...add.values()].sort(d.order) : next
    }
    if (Object.keys(patch).length) this.host.setPages(patch)
  }

  /* ---------- sending ---------- */

  private diff(): Change[] {
    const here = indexOf(this.host.pages()), out: Change[] = []
    for (const [id, { kind, item }] of here) {
      const sh = this.shadow.get(id)
      if (sh?.ref === item || this.blocked.has(item)) continue
      if (sh && same(sh.data, item)) { sh.ref = item; continue }
      const d = KINDS[kind]
      out.push({ id, kind, seat: d.seat(item), shared: d.shared(item), base: Math.max(0, sh?.rev ?? 0), data: item })
    }
    for (const [id, sh] of this.shadow) if (!here.has(id)) out.push({ id, kind: sh.kind, seat: this.seat, shared: false, base: Math.max(0, sh.rev), gone: true })
    return out
  }

  private async send() {
    let sent = false
    const mine = profileOf(this.host.profile())
    if (!same(mine, this.profiles[this.seat])) {
      await this.api.saveProfile(mine)
      this.profiles[this.seat] = mine
      sent = true
    }
    // a conflict is merged and tried again; two people cannot keep that going, but never loop forever
    for (let round = 0; round < 8; round++) {
      const todo = this.diff()
      if (!todo.length) break
      let again = false
      for (const batch of batches(todo)) {
        const byId = new Map(batch.map(c => [c.id, c]))
        const drop = new Set<string>(), clash: Row[] = []
        for (const r of await this.api.push(batch)) {
          const c = byId.get(r.id)!
          if (r.status === 'conflict') { clash.push(r as Row); again = true }
          else if (r.status === 'too_large') { this.blocked.add(c.data as Item); this.host.onTooLarge(c.data as Item) }
          else if (r.status === 'denied' || (!c.gone && !c.shared && c.seat !== this.seat)) { this.shadow.delete(r.id); drop.add(r.id) } // not ours to keep, such as a notice for the partner
          else if (c.gone) this.shadow.delete(r.id)
          else this.shadow.set(r.id, { kind: c.kind, rev: r.rev!, data: plain(c.data), ref: c.data as Item })
        }
        if (drop.size) this.write(new Map(), drop)
        for (const r of clash) if (r.gone && !this.shadow.has(r.id)) this.shadow.set(r.id, { kind: r.kind, rev: r.rev, data: null })
        this.apply(clash)
        sent = true
      }
      if (!again) break
    }
    return sent
  }

  /** Is anything here still waiting to be sent? */
  pending() {
    return this.diff().length > 0 || (!!this.notebook && !same(profileOf(this.host.profile()), this.profiles[this.seat]))
  }

  /* ---------- remembering between visits ---------- */

  snapshot(): Snapshot {
    return {
      v: 1, notebook: this.notebook, seat: this.seat, seats: this.seats, invite: this.invite, cursor: this.cursor,
      profiles: this.profiles, mine: profileOf(this.host.profile()),
      rows: [...this.shadow].map(([id, s]) => [id, s.kind, s.rev, s.data]),
      over: this.diff().map(c => [c.id, c.kind, c.gone ? null : c.data]),
    }
  }

  restore(s: Snapshot) {
    this.notebook = s.notebook; this.seat = s.seat; this.seats = s.seats; this.invite = s.invite; this.cursor = s.cursor
    this.profiles = s.profiles
    this.shadow = new Map(s.rows.map(([id, kind, rev, data]) => [id, { kind, rev, data }]))
    const over = new Map(s.over.map(o => [o[0], o]))
    const pages = blankPages()
    const add = (kind: Kind, item: unknown) => (pages[KINDS[kind].key] as Item[]).push(item as Item)
    for (const [id, sh] of this.shadow) if (!over.has(id)) { sh.ref = sh.data as Item; add(sh.kind, sh.data) }
    for (const [, kind, data] of over.values()) if (data) add(kind, data)
    for (const kind of ALL_KINDS) (pages[KINDS[kind].key] as Item[]).sort(KINDS[kind].order)
    this.host.setPages(pages)
    this.mineMerged = s.mine
    this.host.onPeople(this)
    this.mineMerged = null
  }
}

function* batches(all: Change[]) {
  let batch: Change[] = [], size = 0
  for (const c of all) {
    const n = JSON.stringify(c).length
    if (batch.length && (batch.length >= BATCH_ITEMS || size + n > BATCH_CHARS)) { yield batch; batch = []; size = 0 }
    batch.push(c); size += n
  }
  if (batch.length) yield batch
}

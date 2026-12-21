import type { PGlite } from '@electric-sql/pglite'
import { SyncEngine, type Api, type Host, type Snapshot } from '@/cloud/engine'
import { blankPages, type Item, type Pages } from '@/cloud/items'
import type { Notice, Task, User } from '@/types'
import { newUser, rpc } from './db'

/** One person on one device: their own copy of the notebook, wired to the real database functions. */
export class Person implements Host {
  state: Pages = blankPages()
  me: Partial<User> = {}
  online = true
  loseNextAnswer = false
  notices: Notice[] = []
  tooLarge: Item[] = []
  calls = { pull: 0, push: 0 }
  engine: SyncEngine
  constructor(private pg: PGlite, public uid: string, snap?: Snapshot) {
    const net = async <T,>(fn: () => Promise<T>) => {
      if (!this.online) throw new TypeError('Failed to fetch')
      const out = await fn()
      if (this.loseNextAnswer) { this.loseNextAnswer = false; throw new TypeError('Failed to fetch') }
      return JSON.parse(JSON.stringify(out ?? null)) as T
    }
    const api: Api = {
      pull: p_since => { this.calls.pull++; return net(() => rpc(pg, uid, 'kl_pull', { p_since })) },
      push: p_changes => { this.calls.push++; return net(() => rpc(pg, uid, 'kl_push', { p_changes })) },
      saveProfile: p_profile => net(() => rpc(pg, uid, 'kl_save_profile', { p_profile })),
    }
    this.engine = new SyncEngine(api, this)
    if (snap) this.engine.restore(JSON.parse(JSON.stringify(snap)))
  }
  pages() { return this.state }
  setPages(p: Partial<Pages>) { this.state = { ...this.state, ...p } }
  profile() { return this.me }
  onPeople(e: SyncEngine) { if (e.mineMerged) this.me = { ...e.mineMerged } }
  onNotices(l: Notice[]) { this.notices.push(...l) }
  onTooLarge(i: Item) { this.tooLarge.push(i) }

  static async start(pg: PGlite, name: string, code?: string) {
    const p = new Person(pg, await newUser(pg))
    await (code ? rpc(pg, p.uid, 'kl_join', { p_code: code, p_profile: { name } }) : rpc(pg, p.uid, 'kl_create_notebook', { p_profile: { name } }))
    await p.engine.sync()
    return p
  }
  /** The same account, reopened from what the browser had stored. */
  reopen() { return new Person(this.pg, this.uid, this.engine.snapshot()) }
  sync() { return this.engine.sync() }

  add(id: string, patch: Partial<Task> = {}) {
    const t = { id, title: id, description: '', status: 'todo', priority: 'medium', scope: 'shared', owner: this.engine.seat, assignees: [this.engine.seat], tags: [], comments: [], subtasks: [], timeLogs: [], links: [], createdAt: new Date(1e12 + this.state.tasks.length).toISOString(), ...patch } as unknown as Task
    this.setPages({ tasks: [t, ...this.state.tasks] })
  }
  edit(id: string, patch: Partial<Task>) { this.setPages({ tasks: this.state.tasks.map(t => (t.id === id ? { ...t, ...patch } : t)) }) }
  drop(id: string) { this.setPages({ tasks: this.state.tasks.filter(t => t.id !== id) }) }
  task(id: string) { return this.state.tasks.find(t => t.id === id) }
  ids() { return this.state.tasks.map(t => t.id).sort() }
}

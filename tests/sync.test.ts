import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { same } from '@/cloud/merge'
import type { Comment, Notice } from '@/types'
import { openDb, rpc } from './db'
import { Person } from './person'

let pg: PGlite, ann: Person, ben: Person
const both = async () => { for (const p of [ann, ben, ann, ben]) await p.sync() }
const say = (id: string, author: 'banis' | 'hex'): Comment => ({ id, author, text: id, at: '2026-01-01' })

beforeAll(async () => { pg = await openDb() })
beforeEach(async () => { ann = await Person.start(pg, 'Ann'); ben = await Person.start(pg, 'Ben', ann.engine.invite!); await both() })

describe('two people, one notebook', () => {
  it('shares shared tasks and keeps personal ones apart', async () => {
    ann.add('ours'); ann.add('mine', { scope: 'personal' }); ben.add('his', { scope: 'personal' })
    await both()
    expect(ann.ids()).toEqual(['mine', 'ours']); expect(ben.ids()).toEqual(['his', 'ours'])
    expect(ann.engine.profiles.hex?.name).toBe('Ben'); expect(ann.engine.invite).toBeNull()
  })
  it('takes a task away from the partner when it turns personal, and gives it back when shared again', async () => {
    ann.add('t'); await both()
    ann.edit('t', { scope: 'personal' }); await both(); expect(ben.ids()).toEqual([]); expect(ann.ids()).toEqual(['t'])
    ann.edit('t', { scope: 'shared' }); await both(); expect(ben.ids()).toEqual(['t'])
    ben.edit('t', { scope: 'personal' }); await both(); expect(ben.ids()).toEqual([]); expect(ann.task('t')?.scope).toBe('personal')
  })
  it('delivers a notice once and does not leave a copy with the sender', async () => {
    const n = { id: 'n1', to: 'hex', type: 'assigned', title: 'Hi', body: '', at: '2026-01-01', read: false } as Notice
    ann.setPages({ notices: [n] }); await both()
    expect(ben.notices.map(x => x.id)).toEqual(['n1']); expect(ann.state.notices).toEqual([])
    ben.setPages({ notices: [{ ...n, read: true }] }); await both(); expect(ben.notices).toHaveLength(1)
  })
  it('sends profile changes and goes quiet when nothing is new', async () => {
    ann.me = { ...ann.me, motto: 'Write' }; await both()
    expect(ben.engine.profiles.banis?.motto).toBe('Write'); expect(ann.engine.pending()).toBe(false)
    const { push } = ann.calls; await both(); expect(ann.calls.push).toBe(push)
  })
})

describe('both edit the same task', () => {
  it('keeps both changes, both comments and both subtask ticks', async () => {
    ann.add('t', { subtasks: [{ id: 's1', title: 'a', done: false }, { id: 's2', title: 'b', done: false }] }); await both()
    const [s1, s2] = ann.task('t')!.subtasks
    ann.edit('t', { title: 'New title', comments: [say('c1', 'banis')], subtasks: [{ ...s1, done: true }, s2] })
    ben.edit('t', { priority: 'high', comments: [say('c2', 'hex')], subtasks: [s1, { ...s2, done: true }] })
    await both()
    for (const p of [ann, ben]) {
      const t = p.task('t')!
      expect(t).toMatchObject({ title: 'New title', priority: 'high' })
      expect(t.comments.map(c => c.id).sort()).toEqual(['c1', 'c2']); expect(t.subtasks.every(s => s.done)).toBe(true)
    }
  })
  it('never leaves a task open and completed at once', async () => {
    ann.add('t'); await both()
    ann.edit('t', { status: 'done', completedAt: '2026-01-01', completedBy: 'banis' }); ben.edit('t', { status: 'doing' })
    await both(); expect(ann.task('t')).toEqual(ben.task('t'))
    expect(!!ann.task('t')!.completedAt).toBe(ann.task('t')!.status === 'done')
  })
  it('lets a deletion win over an edit', async () => {
    ann.add('t'); await both(); ann.drop('t'); ben.edit('t', { title: 'x' }); await both()
    expect(ann.ids()).toEqual([]); expect(ben.ids()).toEqual([])
  })
})

describe('bad connections', () => {
  it('keeps offline work through a restart and sends it later', async () => {
    ann.add('a'); ann.add('b'); await both()
    ann.online = false; ann.edit('a', { title: 'edited offline' }); ann.drop('b'); ann.add('c'); ann.me = { ...ann.me, motto: 'offline' }
    await expect(ann.sync()).rejects.toThrow()
    ben.edit('a', { priority: 'low' }); await ben.sync()
    ann = ann.reopen(); expect(ann.ids()).toEqual(['a', 'c']); expect(ann.engine.pending()).toBe(true)
    await both(); expect(ben.ids()).toEqual(['a', 'c']); expect(ben.task('a')).toMatchObject({ title: 'edited offline', priority: 'low' })
    expect(ben.engine.profiles.banis?.motto).toBe('offline')
  })
  it('does not duplicate or lose anything when the answer to a save never arrives', async () => {
    ann.add('t'); ann.online = true
    await ann.engine.sync(false).catch(() => {}); ann.edit('t', { title: 'two' }); ann.loseNextAnswer = true
    await expect(ann.engine.sync(false)).rejects.toThrow()
    ann = ann.reopen(); await both(); expect(ben.task('t')?.title).toBe('two'); expect(ann.state.tasks).toEqual(ben.state.tasks)
  })
  it('keeps typing that happens while a save is on its way', async () => {
    ann.add('t'); const going = ann.sync(); ann.edit('t', { title: 'typed meanwhile' }); await going
    await both(); expect(ben.task('t')?.title).toBe('typed meanwhile'); expect(ann.task('t')?.title).toBe('typed meanwhile')
  })
  it('sets an oversized item aside instead of blocking the rest', async () => {
    ann.add('huge', { description: 'x'.repeat(2_100_000) }); ann.add('small'); await both()
    expect(ann.tooLarge).toHaveLength(1); expect(ben.ids()).toEqual(['small']); expect(ann.ids()).toEqual(['huge', 'small'])
  })
})

describe('moving between notebooks', () => {
  it('brings a solo notebook along when joining', async () => {
    const eve = await Person.start(pg, 'Eve'), dan = await Person.start(pg, 'Dan')
    dan.add('private', { scope: 'personal' }); dan.add('open')
    await dan.engine.move(() => rpc(pg, dan.uid, 'kl_join', { p_code: eve.engine.invite! }))
    expect(dan.engine.seat).toBe('hex'); expect(dan.task('private')).toMatchObject({ owner: 'hex', assignees: ['hex'] })
    await eve.sync(); expect(eve.ids()).toEqual(['open']); expect(dan.me.name).toBe('Dan')
  })
  it('notices a move made on another device and keeps what was written offline', async () => {
    const eve = await Person.start(pg, 'Eve'), phone = await Person.start(pg, 'Dan'); phone.add('old', { scope: 'personal' }); await phone.sync()
    const laptop = phone.reopen(); laptop.add('offline', { scope: 'personal' }); laptop.edit('old', { title: 'changed' })
    await phone.engine.move(() => rpc(pg, phone.uid, 'kl_join', { p_code: eve.engine.invite! }))
    await laptop.sync(); await phone.sync()
    expect(phone.ids()).toEqual(['offline', 'old']); expect(phone.task('old')).toMatchObject({ title: 'changed', owner: 'hex' }); expect(phone.task('offline')!.owner).toBe('hex')
  })
  it('leaves with a copy, and nothing personal stays behind', async () => {
    ann.add('ours'); ann.add('mine', { scope: 'personal' }); await both()
    await ann.engine.move(() => rpc(pg, ann.uid, 'kl_leave')); await ben.sync()
    expect(ann.ids()).toEqual(['mine', 'ours']); expect(ben.ids()).toEqual(['ours']); expect(ben.engine.seats).toEqual(['hex']); expect(ben.engine.invite).toBeTruthy()
  })
})

describe('stress', () => {
  // STRESS=40 npm test tries many more random runs
  const runs = Array.from({ length: Number(process.env.STRESS ?? 3) }, (_, i) => i + 1)
  it.each(runs)('two people and a spare phone always end up identical (run %i)', async seed => {
    let s = seed * 7919
    const rnd = (n: number) => { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor((s / 2147483648) * n) }
    let phone = ann.reopen()
    for (let i = 0; i < 160; i++) {
      const p = [ann, ben, phone][rnd(3)], own = p.state.tasks, t = own[rnd(own.length || 1)]
      const act = rnd(9)
      if (act < 2 || !t) p.add(`r${seed}-${i}`, { scope: rnd(3) ? 'shared' : 'personal' })
      else if (act === 2) p.edit(t.id, { title: `title ${i}` })
      else if (act === 3) p.edit(t.id, { comments: [...t.comments, say(`c${i}`, p.engine.seat)] })
      else if (act === 4) p.edit(t.id, { scope: t.scope === 'shared' ? 'personal' : 'shared' })
      else if (act === 5) p.drop(t.id)
      else { p.online = rnd(5) > 0; p.loseNextAnswer = rnd(6) === 0; await p.sync().catch(() => {}); p.loseNextAnswer = false }
      if (i % 40 === 39) phone = phone.reopen()
    }
    const all = [ann, ben, phone]
    all.forEach(p => { p.online = true })
    for (let i = 0; i < 4; i++) for (const p of all) await p.sync()
    const pick = (p: Person, f: (t: { scope: string }) => boolean) => p.state.tasks.filter(f).sort((a, b) => a.id.localeCompare(b.id))
    expect(pick(ann, () => true)).toEqual(pick(phone, () => true))
    expect(same(pick(ann, t => t.scope === 'shared'), pick(ben, t => t.scope === 'shared'))).toBe(true)
    expect(ann.state.tasks.length).toBeGreaterThan(5)
    for (const p of all) { expect(p.engine.pending()).toBe(false); expect(p.state.tasks.filter(t => t.scope === 'personal' && t.owner !== p.engine.seat)).toEqual([]) }
  })
})

import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { as, newUser, openDb, rpc } from './db'

let pg: PGlite, ann: string, ben: string, eve: string
const push = (u: string, ...changes: object[]) => rpc(pg, u, 'kl_push', { p_changes: changes })
const pull = (u: string, since = 0) => rpc(pg, u, 'kl_pull', { p_since: since })
const ids = async (u: string, since = 0) => (await pull(u, since)).items.map((i: any) => i.id + (i.gone ? ':gone' : '')).sort()
const task = (id: string, seat: string, shared: boolean, extra: object = {}) => ({ id, kind: 'task', seat, shared, base: 0, data: { id, title: id, owner: seat }, ...extra })

beforeAll(async () => { pg = await openDb() })
beforeEach(async () => {
  ann = await newUser(pg); ben = await newUser(pg); eve = await newUser(pg)
  await rpc(pg, ann, 'kl_create_notebook', { p_profile: { name: 'Ann' } })
  await rpc(pg, ben, 'kl_join', { p_code: (await pull(ann)).invite, p_profile: { name: 'Ben' } })
  await rpc(pg, eve, 'kl_create_notebook', { p_profile: { name: 'Eve' } })
})

describe('who can read what', () => {
  it('shows shared items to both and private items only to their owner', async () => {
    await push(ann, task('secret', 'banis', false), task('both', 'banis', true))
    expect(await ids(ann)).toEqual(['both', 'secret'])
    expect(await ids(ben)).toEqual(['both'])
    expect(JSON.stringify(await pull(ben))).not.toContain('secret')
    expect(await ids(eve)).toEqual([])
  })
  it('gives nothing to people who are signed out, and no direct access to tables or helpers', async () => {
    await expect(rpc(pg, null, 'kl_pull', { p_since: 0 })).rejects.toThrow(/permission denied/)
    for (const t of ['items', 'members', 'notebooks']) await expect(as(pg, ann, `select * from kira.${t}`)).rejects.toThrow(/permission denied/)
    await expect(as(pg, ann, `select kira.vacate('${ben}', gen_random_uuid())`)).rejects.toThrow(/permission denied/)
  })
  it('does not reveal that a partner has private items, not even by id', async () => {
    const before = (await pull(ben)).rev
    await push(ann, task('hush', 'banis', false))
    expect(await ids(ben, before)).toEqual([])
  })
})

describe('who can write what', () => {
  it('refuses to touch a private item of the partner, or one in another notebook', async () => {
    await push(ann, task('secret', 'banis', false))
    expect((await push(ben, { ...task('secret', 'hex', true), data: { stolen: 1 } }))[0].status).toBe('denied')
    expect((await push(ben, { id: 'secret', kind: 'task', seat: 'banis', gone: true, base: 0 }))[0].status).toBe('denied')
    await push(eve, task('secret', 'banis', false, { data: { eve: 1 } }))
    expect((await pull(ann)).items[0].data.title).toBe('secret')
  })
  it('refuses to plant a private task on the partner but delivers a notice', async () => {
    expect((await push(ann, task('planted', 'hex', false)))[0].status).toBe('denied')
    expect((await push(ann, { ...task('note', 'hex', false), kind: 'notice' }))[0].status).toBe('ok')
    expect(await ids(ben)).toEqual(['note'])
    expect(await ids(ann)).toEqual([])
  })
  it('rejects unknown kinds and oversized items', async () => {
    await expect(push(ann, { ...task('x', 'banis', false), kind: 'virus' })).rejects.toThrow()
    expect((await push(ann, task('big', 'banis', false, { data: { t: 'x'.repeat(2_100_000) } })))[0].status).toBe('too_large')
  })
})

describe('changes over time', () => {
  it('reports a conflict instead of overwriting', async () => {
    const [{ rev }] = await push(ann, task('t', 'banis', true))
    await push(ben, task('t', 'banis', true, { base: rev, data: { title: 'ben' } }))
    const [r] = await push(ann, task('t', 'banis', true, { base: rev, data: { title: 'ann' } }))
    expect(r).toMatchObject({ status: 'conflict', data: { title: 'ben' } })
  })
  it('takes an item back from the partner when it becomes private or is deleted', async () => {
    const [{ rev }] = await push(ann, task('a', 'banis', true), task('b', 'banis', true))
    const seen = (await pull(ben)).rev
    await push(ann, task('a', 'banis', false, { base: rev }), { id: 'b', kind: 'task', seat: 'banis', gone: true, base: rev })
    expect(await ids(ben, seen)).toEqual(['a:gone', 'b:gone'])
    expect(await ids(ben)).toEqual([])
    expect(await ids(ann)).toEqual(['a'])
  })
})

describe('invites', () => {
  it('works once, in any spelling, and not for strangers', async () => {
    const code = (await pull(eve)).invite as string
    const dan = await newUser(pg), fay = await newUser(pg)
    await expect(rpc(pg, dan, 'kl_join', { p_code: '0000-0000-0000', p_profile: {} })).rejects.toThrow(/invite_not_found/)
    await rpc(pg, dan, 'kl_join', { p_code: ` ${code.toLowerCase().replaceAll('-', ' ')} `, p_profile: { name: 'Dan' } })
    await expect(rpc(pg, fay, 'kl_join', { p_code: code, p_profile: {} })).rejects.toThrow(/invite_not_found/)
    const p = await pull(eve)
    expect(p.seats).toEqual(['banis', 'hex']); expect(p.invite).toBeNull(); expect(p.profiles.hex.name).toBe('Dan')
  })
  it('lets someone who started alone move in, keeping private things private', async () => {
    const dan = await newUser(pg)
    await rpc(pg, dan, 'kl_create_notebook', { p_profile: { name: 'Dan' } })
    await push(dan, { ...task('mine', 'banis', false), data: { title: 'hex', owner: 'banis', assignees: ['banis'], comments: [{ author: 'banis', text: 'banis' }] } }, task('ours', 'banis', true))
    await expect(rpc(pg, dan, 'kl_join', { p_code: (await pull(dan)).invite })).rejects.toThrow(/own_invite/)
    await rpc(pg, dan, 'kl_join', { p_code: (await pull(eve)).invite })
    const p = await pull(dan)
    expect(p.seat).toBe('hex'); expect(p.profiles.hex.name).toBe('Dan')
    expect(p.items.find((i: any) => i.id === 'mine').data).toEqual({ title: 'hex', owner: 'hex', assignees: ['hex'], comments: [{ author: 'hex', text: 'banis' }] })
    expect(await ids(eve)).toEqual(['ours'])
    await expect(rpc(pg, dan, 'kl_join', { p_code: 'ABCD-ABCD-ABCD' })).rejects.toThrow()
  })
})

describe('leaving', () => {
  it('splits a notebook without losing anything or leaking private items', async () => {
    await push(ann, task('ann-own', 'banis', false), task('both', 'banis', true)); await push(ben, task('ben-own', 'hex', false))
    await rpc(pg, ann, 'kl_leave')
    expect(await ids(ann)).toEqual(['ann-own', 'both']); expect(await ids(ben)).toEqual(['ben-own', 'both'])
    const p = await pull(ben)
    expect(p.seats).toEqual(['hex']); expect(p.invite).toMatch(/^[0-9A-F]{4}(-[0-9A-F]{4}){2}$/)
    await push(ben, task('later', 'hex', true)); expect(await ids(ann)).toEqual(['ann-own', 'both'])
    await rpc(pg, eve, 'kl_join', { p_code: p.invite }).catch(e => { throw e })
    expect((await pull(eve)).seat).toBe('banis')
    expect(await ids(eve)).toEqual(['both', 'later'])
  })
  it('deletes an account and its private items, and leaves shared ones with the partner', async () => {
    await push(ann, task('ann-bye', 'banis', false), task('both', 'banis', true))
    await rpc(pg, ann, 'kl_delete_account')
    expect((await pg.query('select 1 from auth.users where id = $1', [ann])).rows).toEqual([])
    expect((await pg.query(`select id from kira.items where owner = $1 or id = 'ann-bye'`, [ann])).rows).toEqual([])
    expect(await ids(ben)).toEqual(['both'])
    const alone = (await pull(eve)).notebook
    await rpc(pg, eve, 'kl_delete_account')
    expect((await pg.query('select 1 from kira.notebooks where id = $1', [alone])).rows).toEqual([])
  })
})

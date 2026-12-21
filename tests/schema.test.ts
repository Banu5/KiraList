import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { loginOf } from '@/cloud/config'
import { as, empty, newUser, openDb, rpc } from './db'

let pg: PGlite, ann: string, ben: string
const push = (u: string, ...changes: object[]) => rpc(pg, u, 'kl_push', { p_changes: changes })
const pull = (u: string, since = 0) => rpc(pg, u, 'kl_pull', { p_since: since })
const ids = async (u: string, since = 0) => (await pull(u, since)).items.map((i: any) => i.id + (i.gone ? ':gone' : '')).sort()
const task = (id: string, seat: string, shared: boolean, extra: object = {}) => ({ id, kind: 'task', seat, shared, base: 0, data: { id, title: id, owner: seat }, ...extra })

beforeAll(async () => { pg = await openDb() })
beforeEach(async () => {
  await empty(pg)
  ann = await newUser(pg, loginOf('banis'))
  ben = await newUser(pg, loginOf('hex'), (await pull(ann)).invite)
})

describe('who can get in', () => {
  const door = (code: string | null = null) => rpc(pg, null, 'kl_door', { p_code: code })
  const count = async () => (await pg.query('select 1 from auth.users')).rows.length
  it('refuses everyone but the two, whatever they bring', async () => {
    await rpc(pg, ann, 'kl_delete_account')
    const { invite } = await pull(ben)
    for (const mail of ['eve@example.com', 'banis@example.com', 'banis@banu5.github.io.evil.com', '']) await expect(newUser(pg, mail, invite)).rejects.toThrow(/not_invited/)
    await expect(newUser(pg, null as unknown as string, invite)).rejects.toThrow(/not_invited/)
    expect(await count()).toBe(1)
  })
  it('lets the first person in as they are, and the second only with the invite', async () => {
    await empty(pg)
    expect(await door()).toEqual({ banis: 'free', hex: 'free' })
    const hex = await newUser(pg, loginOf('hex')), { seat, invite } = await pull(hex)
    expect(seat).toBe('hex')
    expect(await door()).toEqual({ banis: 'waiting', hex: 'taken' })
    for (const code of ['', '0000-0000-0000']) await expect(newUser(pg, loginOf('banis'), code)).rejects.toThrow(/invite_not_found/)
    expect(await door('0000-0000-0000')).toEqual({ banis: 'waiting', hex: 'taken' })
    expect(await door(invite)).toEqual({ banis: 'free', hex: 'taken' })
    const banis = await newUser(pg, loginOf('banis').toUpperCase(), ` ${invite.toLowerCase().replaceAll('-', ' ')} `)
    expect(await pull(banis)).toMatchObject({ seat: 'banis', seats: ['banis', 'hex'], invite: null })
    expect(await door(invite)).toEqual({ banis: 'taken', hex: 'taken' })
  })
  it('makes an old link useless as soon as there is a new one', async () => {
    await rpc(pg, ben, 'kl_delete_account')
    const old = (await pull(ann)).invite, fresh = await rpc(pg, ann, 'kl_new_invite')
    await expect(newUser(pg, loginOf('hex'), old)).rejects.toThrow(/invite_not_found/)
    await newUser(pg, loginOf('hex'), fresh)
    await expect(rpc(pg, ann, 'kl_new_invite')).rejects.toThrow(/notebook_full/)
  })
  it('starts clean when both logins were removed by hand', async () => {
    await push(ann, task('old', 'banis', true))
    await pg.exec('delete from auth.users')
    expect(await ids(await newUser(pg, loginOf('banis')))).toEqual([])
  })
})

describe('who can read what', () => {
  it('shows shared items to both and private items only to their owner', async () => {
    await push(ann, task('secret', 'banis', false), task('both', 'banis', true))
    expect(await ids(ann)).toEqual(['both', 'secret'])
    expect(await ids(ben)).toEqual(['both'])
    expect(JSON.stringify(await pull(ben))).not.toContain('secret')
  })
  it('gives nothing to people who are signed out, and no direct access to tables or helpers', async () => {
    await expect(rpc(pg, null, 'kl_pull', { p_since: 0 })).rejects.toThrow(/permission denied/)
    for (const t of ['items', 'members', 'notebooks']) await expect(as(pg, ann, `select * from kira.${t}`)).rejects.toThrow(/permission denied/)
    await expect(as(pg, ann, `select kira.vacate('${ben}', gen_random_uuid())`)).rejects.toThrow(/permission denied/)
    await expect(rpc(pg, null, 'kl_new_invite')).rejects.toThrow(/permission denied/)
  })
  it('does not reveal that a partner has private items, not even by id', async () => {
    const before = (await pull(ben)).rev
    await push(ann, task('hush', 'banis', false))
    expect(await ids(ben, before)).toEqual([])
  })
})

describe('who can write what', () => {
  it('refuses to touch a private item of the partner', async () => {
    await push(ann, task('secret', 'banis', false))
    expect((await push(ben, { ...task('secret', 'hex', true), data: { stolen: 1 } }))[0].status).toBe('denied')
    expect((await push(ben, { id: 'secret', kind: 'task', seat: 'banis', gone: true, base: 0 }))[0].status).toBe('denied')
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

describe('leaving', () => {
  it('deletes an account and its private items, and leaves shared ones with the partner', async () => {
    await push(ann, task('ann-bye', 'banis', false), task('both', 'banis', true))
    await rpc(pg, ann, 'kl_delete_account')
    expect((await pg.query('select 1 from auth.users where id = $1', [ann])).rows).toEqual([])
    expect((await pg.query(`select id from kira.items where owner = $1 or id = 'ann-bye'`, [ann])).rows).toEqual([])
    expect(await ids(ben)).toEqual(['both'])
    expect(await pull(ann)).toBeNull()
    expect((await pull(ben)).invite).toMatch(/^[0-9A-F]{4}(-[0-9A-F]{4}){2}$/)
    await rpc(pg, ben, 'kl_delete_account')
    expect((await pg.query('select 1 from kira.notebooks')).rows).toEqual([])
  })
})

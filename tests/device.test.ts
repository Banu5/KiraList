import { beforeAll, expect, test } from 'vitest'

// The notebook kept in this browser and the notebook of an account must never mix: on a shared computer
// the next person would otherwise find somebody else's tasks.
const kept = new Map<string, string>()
const storage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }

beforeAll(() => { Object.assign(globalThis, { localStorage: storage }) })

test('nothing of an open account is written into the notebook of this device', async () => {
  const { useStore } = await import('../src/store/useStore')
  const { gate } = await import('../src/cloud/gate')
  const name = (n: string) => useStore.setState(s => ({ users: { ...s.users, banis: { ...s.users.banis, name: n } } }))

  name('Kept here')
  const before = kept.get('kiralist.v1')
  expect(before).toContain('Kept here')

  gate.account = true
  name('From the account')
  expect(kept.get('kiralist.v1')).toBe(before)

  gate.account = false
  await useStore.persist.rehydrate()
  expect(useStore.getState().users.banis.name).toBe('Kept here')
})

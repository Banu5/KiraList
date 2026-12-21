type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Deep equality where a key set to undefined counts as missing, because that is how it arrives from the server. */
export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => same(v, b[i]))
  if (!isObj(a) || !isObj(b)) return false
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (!same(a[k], b[k])) return false
  return true
}

export const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v))

const keyOf = (v: unknown) => (isObj(v) && typeof v.id === 'string' ? `#${v.id}` : JSON.stringify(v))

/** Keeps what either side added, drops what either side removed, and merges entries both sides still have. */
function mergeList(base: unknown[], mine: unknown[], theirs: unknown[]): unknown[] {
  const b = new Map(base.map(v => [keyOf(v), v])), m = new Map(mine.map(v => [keyOf(v), v]))
  const out: unknown[] = [], seen = new Set<string>()
  for (const v of theirs) {
    const k = keyOf(v)
    seen.add(k)
    if (m.has(k)) out.push(merge3(b.get(k), m.get(k), v))
    else if (!b.has(k)) out.push(v)
  }
  for (const v of mine) {
    const k = keyOf(v)
    if (!seen.has(k) && !b.has(k)) out.push(v)
  }
  return out
}

/** Three-way merge: a field only one side changed keeps that change; if both did, mine is the later write and wins. */
export function merge3(base: unknown, mine: unknown, theirs: unknown): unknown {
  if (same(mine, theirs) || same(mine, base)) return theirs
  if (same(theirs, base)) return mine
  if (Array.isArray(mine) && Array.isArray(theirs)) return mergeList(Array.isArray(base) ? base : [], mine, theirs)
  if (isObj(mine) && isObj(theirs)) {
    const b = isObj(base) ? base : {}, out: Obj = {}
    for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
      const v = merge3(b[k], mine[k], theirs[k])
      if (v !== undefined) out[k] = v
    }
    return out
  }
  return mine
}

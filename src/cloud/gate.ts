const PREFS = 'kiralist.prefs'

/** While someone is signed in, the notebook kept on this device must not be touched. */
export const gate = { account: false }

export const loadPrefs = () => { try { return JSON.parse(localStorage.getItem(PREFS) ?? 'null') } catch { return null } }
export const savePrefs = (p: unknown) => { try { localStorage.setItem(PREFS, JSON.stringify(p)) } catch { /* a full or blocked storage only costs the preference */ } }

/** The store's own storage: reads as usual, writes only while no account is open. */
export const deviceStorage = {
  getItem: (k: string) => localStorage.getItem(k),
  setItem: (k: string, v: string) => { if (!gate.account) localStorage.setItem(k, v) },
  removeItem: (k: string) => { if (!gate.account) localStorage.removeItem(k) },
}

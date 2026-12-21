import { CLOUD_ON } from './config'

const MODE = 'kiralist.mode', PREFS = 'kiralist.prefs'

/** While someone is signed in, the notebook kept on this device must not be touched. */
export const gate = { account: false }

/** People can also choose to use KiraList without an account, on one device. */
export const deviceOnly = () => !CLOUD_ON || localStorage.getItem(MODE) === 'device'
export const setDeviceOnly = (v: boolean) => (v ? localStorage.setItem(MODE, 'device') : localStorage.removeItem(MODE))

export const loadPrefs = () => { try { return JSON.parse(localStorage.getItem(PREFS) ?? 'null') } catch { return null } }
export const savePrefs = (p: unknown) => { try { localStorage.setItem(PREFS, JSON.stringify(p)) } catch { /* a full or blocked storage only costs the preference */ } }

/** The store's own storage: reads as usual, writes only while no account is open. */
export const deviceStorage = {
  getItem: (k: string) => localStorage.getItem(k),
  setItem: (k: string, v: string) => { if (!gate.account) localStorage.setItem(k, v) },
  removeItem: (k: string) => { if (!gate.account) localStorage.removeItem(k) },
}

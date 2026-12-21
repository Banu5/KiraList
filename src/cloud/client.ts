import { createClient, type RealtimeChannel } from '@supabase/supabase-js'
import { CLOUD_KEY, CLOUD_URL } from './config'
import type { Api, Change, Pull, Result } from './engine'
import type { User } from '@/types'

export const supabase = createClient(CLOUD_URL, CLOUD_KEY, {
  auth: { storageKey: 'kiralist.auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
})

export async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw Object.assign(new Error(error.message), { code: error.code })
  return data as T
}

export const api: Api = {
  pull: since => call<Pull | null>('kl_pull', { p_since: since }),
  push: (changes: Change[]) => call<Result[]>('kl_push', { p_changes: changes }),
  saveProfile: (p: Partial<User>) => call<void>('kl_save_profile', { p_profile: p }),
}

/**
 * A tap on the shoulder between open devices: "something changed, go and look". It never carries any content,
 * so what is fetched afterwards still goes through the database rules.
 */
export function listen(notebook: string, onChange: () => void, onLive: (live: boolean) => void) {
  const ch: RealtimeChannel = supabase.channel(`notebook:${notebook}`, { config: { broadcast: { self: false } } })
  ch.on('broadcast', { event: 'changed' }, onChange).subscribe(s => onLive(s === 'SUBSCRIBED'))
  return {
    tell: () => { if (ch.state === 'joined') void ch.send({ type: 'broadcast', event: 'changed', payload: {} }) },
    stop: () => { void supabase.removeChannel(ch) },
  }
}

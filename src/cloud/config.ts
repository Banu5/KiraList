/**
 * The Supabase project behind accounts and sync. Leave both empty and KiraList stays on this device only.
 * Both values are meant to be public: the publishable key only lets people sign in, and the rules in
 * supabase/schema.sql decide what each person can see. Never put a secret or service_role key here.
 */
const PROJECT_URL = 'https://dysbrwxhronxwhokngio.supabase.co'
const PUBLISHABLE_KEY = 'sb_publishable_7PiD7NkBEFpoUulaV9_dQA_KU2qPFJ6'

export const CLOUD_URL: string = import.meta.env.VITE_SUPABASE_URL ?? PROJECT_URL
export const CLOUD_KEY: string = import.meta.env.VITE_SUPABASE_KEY ?? PUBLISHABLE_KEY
export const CLOUD_ON = !!CLOUD_URL && !!CLOUD_KEY

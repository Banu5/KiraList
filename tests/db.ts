import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'

/** The parts of a Supabase database that schema.sql leans on: its roles, auth.users and auth.uid(). */
const SUPABASE = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create role supabase_auth_admin nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text unique, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated;
  grant usage on schema auth to supabase_auth_admin;
  grant all on auth.users to supabase_auth_admin;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`
export const SCHEMA = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8')

export async function openDb() {
  const pg = new PGlite()
  await pg.exec(SUPABASE)
  await pg.exec(SCHEMA)
  await pg.exec(SCHEMA) // running it twice must be harmless
  return pg
}

/** What Supabase does when someone chooses a password. Throws when the database does not let them in. */
export async function newUser(pg: PGlite, email: string, invite = '') {
  const id = randomUUID()
  await pg.transaction(async tx => {
    await tx.exec('set local role supabase_auth_admin') // it has no rights to the notebook itself
    await tx.query('insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)', [id, email, JSON.stringify({ invite })])
  })
  return id
}

export const empty = (pg: PGlite) => pg.exec('delete from auth.users; delete from kira.notebooks;')

/** Runs SQL the way the web API would: as the given role, carrying the caller's identity. */
export function as<T = Record<string, unknown>>(pg: PGlite, uid: string | null, sql: string, args: unknown[] = []) {
  return pg.transaction(async tx => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid ?? ''])
    await tx.exec(`set local role ${uid ? 'authenticated' : 'anon'}`)
    return (await tx.query<T>(sql, args)).rows
  })
}

export async function rpc(pg: PGlite, uid: string | null, fn: string, args: Record<string, unknown> = {}) {
  const names = Object.keys(args)
  const call = `select public.${fn}(${names.map((n, i) => `${n} => $${i + 1}${n === 'p_changes' || n === 'p_profile' ? '::jsonb' : ''}`).join(', ')}) as out`
  const values = names.map(n => (n === 'p_changes' || n === 'p_profile' ? JSON.stringify(args[n]) : args[n]))
  return (await as<{ out: any }>(pg, uid, call, values))[0].out
}

// Runs KiraList with accounts against a stand-in for Supabase, all on this computer: `npm run dev:cloud`.
// It loads the real supabase/schema.sql into an in-memory Postgres and answers only the few calls the app makes.
// Everything is forgotten when it stops. Open http://localhost:5299 and http://127.0.0.1:5299 side by side
// to be two people at once. For trying things out only, never for hosting.
import { createServer as createHttp } from 'node:http'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { WebSocketServer } from 'ws'
import { createServer as createVite } from 'vite'

const PORT = 54399
const HOST = '127.0.0.1'

/** Passwords for local testing. `npm run dev:cloud -- --ready` starts with both people signed up, otherwise nobody is. */
const TEST_PASSWORDS = { 'banis@banu5.github.io': 'ink-and-paper', 'hex@banu5.github.io': 'paper-and-ink' }

const pg = new PGlite()
await pg.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text unique, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated;
`)
await pg.exec(readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8'))

const users = new Map() // email -> user
const refreshTokens = new Map() // refresh token -> email

async function addUser(email, password, meta = {}) {
  const user = { id: randomUUID(), email, password }
  await pg.query('insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)', [user.id, email, JSON.stringify(meta)])
  users.set(email, user)
  return user
}
if (process.argv.includes('--ready')) {
  for (const [email, password] of Object.entries(TEST_PASSWORDS)) {
    const { rows } = await pg.query('select invite from kira.notebooks')
    await addUser(email, password, { invite: rows[0]?.invite })
  }
}

const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url')

const publicUser = u => ({
  id: u.id,
  aud: 'authenticated',
  role: 'authenticated',
  email: u.email,
  app_metadata: {},
  user_metadata: {},
  created_at: '2026-01-01T00:00:00Z',
})

function session(u) {
  const exp = Math.floor(Date.now() / 1000) + 3600
  const refresh = randomUUID()
  refreshTokens.set(refresh, u.email)
  const token = [b64({ alg: 'none', typ: 'JWT' }), b64({ sub: u.id, exp, role: 'authenticated' }), 'x'].join('.')
  return { access_token: token, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: refresh, user: publicUser(u) }
}

function whoIs(req) {
  try {
    return JSON.parse(Buffer.from(req.headers.authorization.split('.')[1], 'base64url')).sub ?? null
  } catch {
    return null
  }
}

/** Calls one database function the way the web API does: as the signed-in person, with only their rights. */
async function callFunction(fn, body, sub) {
  const names = Object.keys(body).filter(n => /^p_\w+$/.test(n))
  const isJson = n => n === 'p_changes' || n === 'p_profile'
  const args = names.map((n, i) => n + ' => $' + (i + 1) + (isJson(n) ? '::jsonb' : '')).join(', ')
  const values = names.map(n => (isJson(n) ? JSON.stringify(body[n]) : body[n]))
  return pg.transaction(async tx => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [sub ?? ''])
    await tx.exec(sub ? 'set local role authenticated' : 'set local role anon')
    const { rows } = await tx.query('select public.' + fn + '(' + args + ') as out', values)
    return rows[0].out
  })
}

const http = createHttp(async (req, res) => {
  const send = (code, body) => {
    res.writeHead(code, {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*, authorization',
      'access-control-allow-methods': '*',
      'content-type': 'application/json',
    })
    res.end(body === undefined ? '' : JSON.stringify(body))
  }
  if (req.method === 'OPTIONS') return send(204)
  try {
    const url = new URL(req.url, 'http://stand-in')
    let raw = ''
    for await (const chunk of req) raw += chunk
    const body = raw ? JSON.parse(raw) : {}
    const sub = whoIs(req)

    if (url.pathname === '/auth/v1/signup') {
      if (users.has(body.email)) return send(422, { code: 422, error_code: 'user_already_exists', msg: 'User already registered' })
      try {
        return send(200, session(await addUser(body.email, body.password, body.data)))
      } catch {
        return send(500, { code: 500, error_code: 'unexpected_failure', msg: 'Database error saving new user' })
      }
    }
    if (url.pathname === '/auth/v1/token') {
      const refreshing = url.searchParams.get('grant_type') === 'refresh_token'
      const u = users.get(refreshing ? refreshTokens.get(body.refresh_token) : body.email)
      if (!u || (!refreshing && u.password !== body.password)) {
        return send(400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' })
      }
      return send(200, session(u))
    }
    if (url.pathname === '/auth/v1/logout') return send(204)
    if (url.pathname === '/auth/v1/user') {
      const u = [...users.values()].find(x => x.id === sub)
      if (!u) return send(401, { code: 401, msg: 'no user' })
      if (req.method === 'PUT' && body.password) u.password = body.password
      return send(200, publicUser(u))
    }

    const fn = url.pathname.match(/^\/rest\/v1\/rpc\/(kl_\w+)$/)?.[1]
    if (!fn) return send(404, { message: 'not part of the stand-in' })
    const out = await callFunction(fn, body, sub)
    if (fn === 'kl_delete_account') {
      for (const [email, u] of users) if (u.id === sub) users.delete(email)
    }
    send(200, out === '' || out === undefined ? null : out)
  } catch (e) {
    send(400, { message: e.message, code: e.code })
  }
})

// The live channel: joins are accepted, heartbeats answered, broadcasts passed on to everyone else on the topic.
const topics = new Map()
new WebSocketServer({ server: http }).on('connection', ws => {
  const relay = topic => {
    const message = JSON.stringify([null, null, topic, 'broadcast', { type: 'broadcast', event: 'changed', payload: {} }])
    for (const other of topics.get(topic) ?? []) if (other !== ws) other.send(message)
  }
  ws.on('message', (data, binary) => {
    if (binary) {
      for (const topic of topics.keys()) if (data.includes(topic.replace('realtime:', ''))) relay(topic)
      return
    }
    const m = JSON.parse(data)
    const [join, ref, topic, event] = Array.isArray(m) ? m : [m.join_ref, m.ref, m.topic, m.event]
    if (event === 'broadcast') return relay(topic)
    if (event === 'phx_join') topics.set(topic, (topics.get(topic) ?? new Set()).add(ws))
    if (event === 'phx_leave') topics.get(topic)?.delete(ws)
    const response = event === 'phx_join' ? { postgres_changes: [] } : {}
    ws.send(JSON.stringify([join, ref, topic, 'phx_reply', { status: 'ok', response }]))
  })
  ws.on('close', () => topics.forEach(set => set.delete(ws)))
})
await new Promise(ready => http.listen(PORT, HOST, ready))

process.env.VITE_SUPABASE_URL = 'http://' + HOST + ':' + PORT
process.env.VITE_SUPABASE_KEY = 'local-only'
const vite = await createVite({ server: { host: HOST, port: 5299, strictPort: true }, cacheDir: 'node_modules/.vite-cloud' })
await vite.listen()
console.log('KiraList with accounts: http://localhost:5299 and http://127.0.0.1:5299')

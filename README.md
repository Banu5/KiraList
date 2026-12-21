# KiraList

Write your fate. A private, Death Note inspired notebook for two: personal and shared tasks, calendar, projects, goals, focus mode and analytics.

Live: https://banu5.github.io/KiraList/

## Run locally

```
npm install
npm run dev
```

Opens on http://localhost:5199.

## Publish to GitHub Pages

```
npm run deploy
```

Builds the site for the `/KiraList/` path and pushes it to the `gh-pages` branch.

## Accounts and sync

Accounts are optional: without one, everything stays in the browser. The live site uses the Supabase project named in `src/cloud/config.ts`. With both values there empty, accounts are off altogether.

To run your own copy, connect a free [Supabase](https://supabase.com) project:

1. Create a project at https://supabase.com/dashboard. Keep the database password to yourself, KiraList never needs it.
2. Open **SQL Editor**, paste all of [`supabase/schema.sql`](supabase/schema.sql) and press **Run**. It is safe to run again after an update.
3. Open **Authentication**, then **Sign In / Providers**, and turn **Confirm email** off. Supabase's built-in email only reaches members of your own Supabase team, so other people could never confirm their address. If you connect your own email service later, turn it back on.
4. Press **Connect** at the top of the project to see the project URL (`https://<project>.supabase.co`) and the **publishable** key (`sb_publishable_...`, also under **Settings**, **API Keys**). Copy both into `src/cloud/config.ts`. Both are meant to be public. Never use the secret or `service_role` key here.
5. Run `npm run deploy`.

What each person sees:

- Personal tasks, events, projects and goals are visible only to the person who wrote them.
- Anything marked Shared is visible to both people in the notebook, and so are focus minutes.
- A notebook holds two people. The invite link in Settings works once. Whoever runs the Supabase project can read the database.

Good to know:

- Anyone who opens the site can create an account. To close sign-ups, turn off **Allow new users to sign up** on the same **Sign In / Providers** page.
- Free projects can be paused after a week with little activity. Open the paused project in the Supabase dashboard and press **Resume project**. Do not leave it paused for months, there is a [time limit](https://supabase.com/docs/guides/platform/free-project-pausing).
- A forgotten password cannot be reset by email until you connect an [email service](https://supabase.com/docs/guides/auth/auth-smtp). While signed in, a password can be changed in Settings.

## Try accounts on your own computer

```
npm run dev:cloud
```

Runs the same database rules in memory, without Supabase. Open http://localhost:5299 and http://127.0.0.1:5299 to be two people at once. Two ready-made logins are at the top of `scripts/dev-cloud.mjs`. Everything is forgotten when it stops.

## Tests

```
npm test
```

Checks who can see what, and that two devices always end up with the same notebook after working offline or at the same time.

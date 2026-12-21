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

## Banis, Hex and sync

KiraList is for two people. The front page shows Banis and Hex, and nobody else can have an account: the database refuses every other login. There is no sign-up form and no email address to enter.

- Whoever comes first picks their letter and chooses a password. That opens the notebook.
- The other person needs the invite link once. It is on the dashboard and in **Settings**, **Account**. Opening it leads straight to choosing a password.
- After that each person stays signed in on their device. On a new device, pick your letter and enter your password.
- Tasks written in a browser before there was a password come along the first time that person signs in there.

What each person sees:

- Every task is Shared unless it is marked Personal, also when it is assigned to only one of you.
- Personal tasks, events, projects and goals are visible only to the person who wrote them.
- Focus minutes are always shared, because the charts compare the two of you.
- Whoever runs the Supabase project can read the database.

### Set up the database

The live site uses the Supabase project named in `src/cloud/config.ts`. With both values there empty, everything stays in the browser and there are no passwords.

1. Create a free project at https://supabase.com/dashboard. Keep the database password to yourself, KiraList never needs it.
2. Open **SQL Editor**, paste all of [`supabase/schema.sql`](supabase/schema.sql) and press **Run**. It is safe to run again after an update.
3. Open **Authentication**, then **Sign In / Providers**. Turn **Confirm email** off, because the two login names cannot receive mail. Leave **Allow new users to sign up** on, otherwise neither of you can choose a password.
4. Press **Connect** at the top of the project to see the project URL (`https://<project>.supabase.co`) and the **publishable** key (`sb_publishable_...`, also under **Settings**, **API Keys**). Copy both into `src/cloud/config.ts`. Both are meant to be public. Never use the secret or `service_role` key here.
5. Run `npm run deploy`, open the site and choose the first password right away. Until then the first seat is open to anyone who finds the page.

Good to know:

- The two login names are in the public code, so the passwords are what protects the notebook. Choose good ones.
- While signed in, a password can be changed in Settings. A forgotten one can be replaced by whoever runs the Supabase project, in the SQL Editor:

  ```sql
  update auth.users
  set encrypted_password = extensions.crypt('the new password', extensions.gen_salt('bf'))
  where email = 'hex@banu5.github.io';
  ```

- Free projects can be paused after a week with little activity. Open the paused project in the Supabase dashboard and press **Resume project**. Do not leave it paused for months, there is a [time limit](https://supabase.com/docs/guides/platform/free-project-pausing).

## Try it on your own computer

```
npm run dev:cloud
```

Runs the same database rules in memory, without Supabase. Open http://localhost:5299 and http://127.0.0.1:5299 to be both people at once. `npm run dev:cloud -- --ready` starts with both already signed up, with the passwords at the top of `scripts/dev-cloud.mjs`. Everything is forgotten when it stops.

## Tests

```
npm test
```

Checks who can get in, who can see what, and that two devices always end up with the same notebook after working offline or at the same time.

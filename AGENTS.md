# How this app is built

ONE TanStack Start app: the pages and the server code live in this one
project and run as one process. Keep it that way — no second backend project,
no separate API server, no Next.js.

## Stack

- TanStack Start + TanStack Router (file routes in `src/routes/`), React 19,
  TanStack Query for data on the page.
- **No SSR.** `ssr: false` on the root route: pages are drawn in the browser,
  the server only answers server functions. Do not turn SSR on.
- Server code = **server functions** (`createServerFn` from
  `@tanstack/react-start`), in `src/server/`.
- Postgres through knex. Migrations in `db/migrations/` (TypeScript), run
  automatically by `pnpm dev` and `pnpm start`.
- pnpm only.

## Design: none yet — make one for THIS app

The template ships **no design**: no UI library, no colours, no fonts, an
empty `src/styles/app.css`, and plain unstyled markup on the sign-in page.
That is deliberate, so no two apps come out looking alike. Design this app
from what its owner asks for — its own palette, type, layout, and a UI
library only if it suits this app — and restyle the sign-in page with it.
Never copy another project's look as a default, and do not reach for antd
(or any kit) out of habit: the older projects use it, this one need not.

Once the app HAS a look, it is the law: `DESIGN.md` (the direction, the
imagery, the components, what not to do) and `src/styles/tokens.css` (CSS
variables for colour, type, spacing, radius, shadow). Read `DESIGN.md`
before any UI change; style only through those tokens — no raw hex or px
for something a token names. A new need (a colour, a size) is a new token
in `tokens.css`, written down in `DESIGN.md`, never a one-off value.

## Rules that break the build if ignored

- A file the browser imports (anything with a `createServerFn`) keeps only
  `zod`, `@tanstack/react-start` and `import type` at its top. Server modules
  (`./db`, `./session`, `./password`, `node:*`, anything using knex) are
  imported **inside the handler** with `await import(...)`. A top-level
  import drags them into the browser bundle and the build fails.
- Every server function that needs a signed-in user starts with
  `const user = await (await import("./session")).requireUser();` and checks
  `user.role` for admin-only work. Never trust a user id sent by the page.
- Change the database only with a new migration file; never edit an old one.

## Sign-in

The app's own: `users` and `sessions` tables, scrypt password hashes, an
httpOnly session cookie (`src/server/session.ts`, `src/server/auth.ts`).

**«Maestro-ээр нэвтрэх» is built in and is the way in for the app's owner
and staff** (`src/server/maestro-signin.ts`, `src/lib/maestro-signin.ts`,
the routes `src/routes/auth.maestro.*.ts`). maestro writes `MAESTRO_SSO_*`
into the env by itself; `MAESTRO_SSO_OWNERS` lists the maestro people who
made this app (its creator, the editors of its organization). They are its
admins from their FIRST sign-in — one click, no password, no account to
make first. Keep these files and the button; restyle the button with the
app, never remove it, never hide it behind the e-mail form. In maestro's
preview pane the button opens a popup and the pane is signed in.

- The sign-in page puts «Maestro-ээр нэвтрэх» FIRST. The e-mail form is for
  the app's ordinary users (customers of a shop, members of a club). An
  admin panel, a dashboard, an internal system (no public users): drop the
  e-mail form and its sign-up — the button alone.
- More staff: the owner adds them inside the app (a users page: e-mail and
  role). Someone added by e-mail who comes by maestro with that verified
  e-mail is linked to that row.
- ⛔ Signing up NEVER makes an admin — not the first account, not an e-mail
  written in the code or env. Only `MAESTRO_SSO_OWNERS` (by maestro user id)
  or an admin inside the app makes one.
- In your answer tell the owner: «Maestro-ээр нэвтрэх» → they are the admin.
  Never «sign up first», never «whoever registers first becomes admin».
- `MAESTRO_SSO_CLIENT_ID` missing from the env: the button is not drawn.
  Say so in your answer; never fake a sign-in.

`QA_EMAIL` / `QA_PASSWORD`: when both are set (the preview only — production
never has them), `scripts/migrate.ts` makes that user an admin. maestro signs
in with it to look at the preview. Keep this working; never print the values.

## Environment

`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS` — the preview gets the
staging database, the deployed site the production one. Never point the
preview at production.

## Commands

- `pnpm dev` — dev server with hot reload (migrates first).
- `pnpm build` — `dist/client` (static files) + `dist/server`.
- `pnpm start` — production: migrates, then serves both from one process on
  `UNIX_SOCKET` or `PORT`.
- `pnpm typecheck`

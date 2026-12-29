# Pick'Em Bot

Discord Pick'Em platform for CS2 tournaments: players predict matches and
tournament phases from Discord or from the website, results are scored
automatically, and a public leaderboard tracks the standings.

Runs in production for real community events — IEM Kraków 2026, IEM Cologne
2026, StarLadder Budapest Major 2025 — across multiple Discord servers from one
deployment.

---

## How it is put together

Two processes, one database.

| Process | Runs | Purpose |
| --- | --- | --- |
| `pickembot` (PM2) | `index.js` | Discord bot: slash commands, prediction panels, deadline watchers |
| the API (Plesk) | `web-server.js` | HTTP API, Discord OAuth login, and the website |

They share **only MySQL**. The API has no Discord client and cannot post
messages; the bot does not serve HTTP. Anything that has to cross between them
goes through the database.

The website (`web/`) is a separate React + Vite app. `server/app.js` can serve
its build output from `web/dist` (`express.static`), and that single-origin
arrangement is the simplest one — but it is **not** how this is deployed. In
production the front end is hosted separately, on Cloudflare Pages, and reaches
the API across origins. What that costs is spelled out under **Deploying**;
read it before assuming a change to `web/` ships with the API.

### Two module systems

The bot root is CommonJS (`require`), `server/` is ESM (`import`). Shared code
in `utils/` and `services/` is CommonJS so both sides can use it; the server
reaches it through a `createRequire` bridge at the top of `server/app.js`.

When adding shared code, write it as CommonJS. ESM in `server/lib/` is for
things only the server uses.

### Route modules take their dependencies as arguments

`server/app.js` builds the app and hands each route module what it needs:

```js
registerHealthRoutes(app, { pool });
```

Route modules never import the pool or the Discord client themselves. This
keeps them testable without a database, and it is why `npm run deps` exists —
see below.

---

## Running it locally

Requires Node 24 (CI runs 24; `engines` in `package.json` still says 18 and
should be corrected) and access to a MySQL database.

```bash
npm install
cd server && npm install && cd ..
cd web && npm install && cd ..
```

Three processes, three terminals:

```bash
npm start
```

```bash
cd server && node index.js
```

```bash
cd web && npm run dev
```

The Vite dev server proxies `/api` to the API on port 3301, so the front end
runs against a relative path exactly as it does in production.

### Configuration

Secrets live in `.env` files, none of which are in git.

The API reads **both** of them, in this order of precedence:

1. whatever the environment already set — Plesk's Node.js panel, `env` in
   `ecosystem.config.js`, a shell variable,
2. `server/.env` — the API's own configuration,
3. `.env` in the repository root — the bot's file; the API falls back to it
   only for what it did not find above, which in practice is the database,
   since those names are shared.

The paths are resolved relative to `server/lib/env.js`, not to the working
directory, so both entry points read the same files. They did not always:
`dotenv.config()` without a path reads `.env` from the working directory, and
PM2 starts the API from `server/` while Plesk starts it from the repository
root. A variable added to `server/.env` therefore worked under PM2 and was
simply `undefined` under Plesk, with nothing to indicate why.

**`.env`** — the bot:

| | |
| --- | --- |
| `DISCORD_TOKEN` | bot token |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASS`, `DB_NAME` | database |
| `GUILD_CONFIG_DIR` | directory of per-guild `*.env` files (default `config`) |
| `LOG_CHANNEL_ID`, `ARCHIVE_CHANNEL_ID`, `EXPORT_PANEL_CHANNEL_ID` | channels the bot writes to |
| `MATCH_LOCK_BEFORE_SEC`, `MATCH_LOCK_CHECK_MS` | when matches lock before start, and how often that is checked |

**`server/.env`** — the API:

| | |
| --- | --- |
| `PORT` | default 3301 |
| `SESSION_SECRET` | signs session cookies — set it, otherwise a random one is used and every restart logs everyone out |
| `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_REDIRECT_URI` | OAuth login |
| `WEB_ORIGIN` | comma-separated origins allowed in CORS |
| `WEB_ORIGIN_SUFFIX` | wildcard suffix, for per-branch preview URLs |
| `CROSS_ORIGIN_WEB` | switches the session cookie to `SameSite=None; Secure` |
| `VISIT_SALT` | salt for the visit counter — see **Visit counter** |
| `BACKUP_RETENTION` | how many database backups to keep |
| `CS2_LOG_PORT` | UDP port the CS2 log receiver listens on |

**`config/*.env`** — one file per Discord server. `guildRegistry` loads all of
them at startup and **caches them**, so a change here needs a process restart,
not just a reconnect.

---

## Checks

Run before pushing. CI runs all of them.

```bash
npm test
```

163 tests, no database and no network — everything runs against stub pools.
Fast enough to run constantly.

```bash
cd server && npm run lint
```

ESLint with two rules only: `no-undef` and `no-unused-vars`. No style rules.
It exists to catch a name that does not exist, which is what breaks a handler
at request time rather than at startup.

```bash
cd server && npm run routes
```

Builds the app without listening and compares the registered routes against
`server/routes.snapshot.json`, in order. Route order is behaviour — Express
takes the first match — so the snapshot is order-sensitive. When a route
change is deliberate: `npm run routes:save`.

```bash
cd server && npm run deps
```

Compares what `app.js` passes to each route module against what that module
destructures. A mismatch here is legal JavaScript — the missing key is simply
`undefined` — so neither `node --check` nor `no-undef` nor the route check sees
it, and the route registers fine and then throws 500 on the first request. Two
endpoints ran broken in production this way before this check existed.

```bash
cd web && npm run lint && npm run build
```

---

## Deploying

**The front end and the API deploy by different routes, and neither one
deploys the other.** This is the single thing to get right; everything below
follows from it.

| Part | Lives on | Deploys when |
| --- | --- | --- |
| front end — `pickembot.pl` | Cloudflare Pages | **automatically**, on every push to `main` |
| API — `api.pickembot.pl` | Plesk, running `web-server.js` | only when someone runs `git pull` on the host and restarts the app |

So a merged pull request ships the front end by itself and does **nothing** to
the API. And `npm run build` on the host produces a `web/dist` that nothing
serves — the browser gets its files from Cloudflare. Both halves of that have
already cost a debugging session.

### Shipping an API change

```bash
git pull                 # on the host, in the app's directory
```

Then **Restart App** in Plesk's Node.js panel (or `touch tmp/restart.txt`).

`git pull` is the step that is actually forgotten. Merging does not move code
onto the host; neither does a build, and neither does a restart. The restart
happily reports success while the old code keeps answering.

There is a second entry point into the same `server/app.js`, and knowing which
one is running decides which restart does anything:

| Entry point | Started by | Restarted by |
| --- | --- | --- |
| `web-server.js` | Plesk's Node.js extension — **this is the live one** | Restart App in Plesk |
| `server/index.js` | nothing, as the repository stands | — |

`ecosystem.config.js` defines **one** process, the bot, so nothing in it hints
that the Plesk entry point exists. It used to carry a second entry,
`pickembot-server`, pointing at `server/index.js`; that entry was unused once
Plesk took over the API and was removed. Anyone running `server/index.js` under
PM2 today is starting it by hand, outside this repository.

The trap this leaves is unchanged: restarting PM2 while Plesk serves the API
succeeds, reports success, and changes nothing.

### Shipping a front-end change

Push to `main` and let Cloudflare Pages build it. Nothing to do on the host.

**When that build fails, the site silently stays one version behind.** The
failure appears in the Pages dashboard and nowhere else — no test goes red, no
endpoint changes, and the site keeps working, just without whatever was
merged. `Failed: unable to submit build job` means the job was never queued, so
no commit can be at fault; retry the deployment.

### Checking what is actually live

Pick something the change added and look for it by name. An absent thing is
proof; a value that looks plausible is not.

- **API** — request an endpoint that gained a field and look for that field:
  `https://api.pickembot.pl/api/public/matches/334/result?x=1` returns a
  `series` key only on code newer than September 2026. The dummy parameter
  stops a cache from answering for the host.
- **Front end** — open the site, find the bundle under `/assets/index-*.js`,
  and search it for a string the change introduced. The file name itself is a
  content hash, so an unchanged hash means an unchanged build.

If something is missing, ask in this order: did the commit reach the place
that builds it, and did the right thing rebuild or restart? The first question
is usually the wrong one and is cheaper to answer.

`ecosystem.config.js` sets `kill_timeout: 10000` on the bot. PM2's default of
1600 ms is not enough to close the MySQL pool and disconnect from Discord, so
the process would take SIGKILL halfway through shutting down.

### The front end and the API are separate origins

They always are here: `pickembot.pl` and `api.pickembot.pl` are different
origins, so every request is cross-origin and needs all three of these, or the
browser silently drops the session cookie:

1. `WEB_ORIGIN` on the API listing that origin,
2. `CROSS_ORIGIN_WEB` set, so the cookie goes out as `SameSite=None; Secure`,
3. HTTPS on the API.

The front end needs `VITE_API_URL` at build time — in Pages that is a project
environment variable, not a file in this repository.

`WEB_ORIGIN` lists exact origins, which is why **the default Pages domain and
every per-deployment preview URL are broken unless `WEB_ORIGIN_SUFFIX` is
set**. `discordpickembot.pages.dev` loads, shows its shell, and then every API
call fails CORS — the page looks stuck on "Ładowanie…" with the reason only in
the browser console. Setting `WEB_ORIGIN_SUFFIX=.pages.dev` fixes the default
domain and all preview URLs at once, and preview URLs are the only way to see
a front-end change before it is merged.

---

## Database

Schema changes go in `migrations/` as `NNNN_short_description.sql`, are applied
**by hand after a full backup**, and `schema.sql` is refreshed afterwards.
There is no automatic runner — the folder is a convention so that changes leave
a trace in git instead of existing only in the history of `ALTER TABLE`
statements on the server. See `migrations/README.md`.

`schema.sql` says what the schema is. The migrations say why it is that way,
which is the part a snapshot cannot carry.

Two things worth knowing before writing queries:

- **Collation is not uniform.** `user_id` is `utf8mb4_0900_ai_ci` in
  `leaderboard` and `utf8mb4_unicode_ci` in the phase tables. A `UNION` across
  both throws `ER_CANT_AGGREGATE_2COLLATIONS`, so every branch has to cast —
  see `services/rebuildEventLeaderboard.js`.
- **`leaderboard` is the source of truth for standings**, not a sum over the
  component tables. Ending a tournament with cleanup deletes `*_predictions`,
  `*_results`, `*_scores`, `match_points` and `matches`, and leaves
  `leaderboard` behind. Anything computing standings live shows an empty table
  for a finished event.
- **`event_teams` is the only durable record of who played.** Cleanup leaves it
  alone but destroys both sources it can be rebuilt from, so a tournament whose
  roster was never set keeps nothing but its standings. Point the roster at a
  tournament in the admin panel while it is running, or run
  `node scripts/backfillEventTeams.mjs` (preview; `--apply` writes) for
  finished ones — it refuses anything still open, anything already rostered,
  and any roster it cannot assemble in full.

---

## Scoring

Point values live in `rules/scoring.js` and nowhere else. Match scoring is in
`utils/matchScoring.js`; phases are scored in
`handlers/matches/calculateScores.js`.

Two paths write points, and they are not interchangeable:

- `services/recalculateMatchPoints.js` runs after a single entered result and
  touches one match,
- `calculateScores` is the full pass over an event and rebuilds the
  leaderboard at the end.

Both end in `services/rebuildEventLeaderboard.js`, which is the only place the
`leaderboard` table is written.

Recalculating an archived event is refused on purpose: map scoring rules
changed after IEM Cologne 2026, so a rerun would rewrite a closed ranking under
rules that did not apply when it was played.

---

## Front end

`web/` is React + Vite. The styling is a design system, not per-screen CSS:

- `web/src/styles/design-system.css` — tokens. Colours, type scale, spacing,
  radii, shadows. Views use these and never raw values.
- `web/src/styles/components.css` — components. `ui-card`, `ui-badge`,
  `ui-stat`, `ui-choice`, `ui-datatable` and so on.
- `web/src/index.css` — what is left: header, footer, page shell.

Dark theme only. Every screen is built mobile-first — the leaderboard and the
admin classification table become cards on a narrow screen rather than a table
scrolled sideways.

When adding a screen, reach for an existing component first. If a new one is
genuinely needed it belongs in `components.css` with the others, not in a
page-specific rule.

One trap worth knowing: class names must appear **literally** in the source.
Building them by concatenation (`` `ui-row-item--${rank}` ``) means the dead-CSS
sweep cannot see them and will delete the rules. Use a lookup table — there are
several in the codebase for exactly this reason.

---

## Visit counter

The home page shows a visit count. No IP address is stored: the table holds a
hash of IP plus user agent, salted with a value that rotates daily and lives in
`VISIT_SALT` rather than in the database.

Two separate properties. Keeping the salt out of the database means read access
to MySQL is not enough to grind the IPv4 space against a hash. Rotating it
daily means the same person's hashes from two days cannot be linked, so the
table cannot reconstruct anyone's visiting history.

That second property has a consequence the label has to be honest about: the
total is a count of **visits**, not of distinct people. Someone visiting on two
days is two rows.

If `VISIT_SALT` is unset the salt is randomised at startup, which works but
makes every restart re-count that day's earlier visitors.

---

## Tech

Node.js, discord.js v14, Express 5, MySQL 8, React 19, Vite, PM2,
AsyncLocalStorage for per-guild context.

---

## License

Private and proprietary. All rights reserved.

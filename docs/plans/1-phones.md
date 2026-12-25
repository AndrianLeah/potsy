# Step 1: the phones

> **For agentic workers:** use superpowers:executing-plans to carry this out task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a small installed app that proves invitation, sign-in, reminder, camera and offline opening on one Android phone and two iPhones.

**Architecture:** a Vue web app and a Cloudflare Worker at one address, with D1. The invitation, the sessions, the passkeys and the reminders are the real ones and stay. Only the "Trial" screen is thrown away in step 2.

**Tech stack:** Vue 3.5, Vite 8, TypeScript, vite-plugin-pwa 2 (own service worker), Wrangler 4, Vitest 5 with `@cloudflare/vitest-plugin`, SimpleWebAuthn 14, `@block65/webcrypto-web-push` 2.

**Spec:** [../plan.md](../plan.md), [../stack.md](../stack.md), [../research/reminders.md](../research/reminders.md)

## Global constraints

The "Rules for every step" of [../plan.md](../plan.md), all of them. Also:

- Node 22.21 is on this PC; every tool above accepts it.
- `vue-tsc` with TypeScript 7 is unconfirmed. If its check fails to start, use TypeScript 6.0.3.
- The app's address contains the Cloudflare account's name: it never appears in the repository.
- Repository attribute `*.figcraft` stays in Git LFS.

## Review focus

- An invitation opened by the chat app's preview robot: reading the link must not use it up.
- The invitation opened twice, or after it expired: a clear sentence, no blank page.
- The person refuses notifications, then changes their mind: the screen says where to turn them on.
- The Worker runs late or twice in the same half hour: still one reminder.
- A phone is offline when the page is opened from the icon: it opens.

---

### Task 1: A project that starts and checks itself

**Files:** create `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `wrangler.jsonc`, `index.html`, `src/main.ts`, `src/App.vue`, `src/style.css`, `src/font/flex.woff2`, `server/index.ts`, `server/env.ts`, `tests/server/health.test.ts`, `README.md`

**Interfaces, produced:**
- `Env` in `server/env.ts`: `{ DB: D1Database; ASSETS: Fetcher; SETUP_CODE: string; VAPID_PUBLIC: string; VAPID_PRIVATE: string }`
- `server/index.ts` default export `{ fetch, scheduled }`; routes under `/api/`, everything else from the built files, unknown pages give the app (`not_found_handling: "single-page-application"`, `run_worker_first: ["/api/*", "/app.webmanifest"]`)
- `npm run dev`, `npm run check` (types, then tests with `maxWorkers: 2`), `npm run build`
- `src/style.css`: every colour, size and text style of `design/mockup/system.py` as a CSS variable with the same name, light and dark

- [ ] **Test:** `GET /api/health` gives 200 and `{ ok: true }`; `GET /api/nothing` gives 404 and JSON; `GET /any/page` gives the app's HTML.
- [ ] Run `npm run check`; it fails because the Worker does not exist.
- [ ] Write the files. The font comes from `design/prototype/build.py`'s `face("flex")`, saved as a file, with `OFL.txt` next to it.
- [ ] Run `npm run check`; it passes.
- [ ] Commit: `build: a web app and a Worker that check themselves`

### Task 2: Home, invitations and sessions

**Files:** create `migrations/0001_people.sql`, `server/auth.ts`, `server/token.ts`, `tests/server/auth.test.ts`

**Interfaces, produced:**
- Tables `home`, `member` (fields in ../plan.md), `attempt(at)`, `invite(hash PRIMARY KEY, code_hash, name, role, by, created, expires, used)`, `session(hash PRIMARY KEY, member, device, created, seen, expires)`
- `newToken(): string`, 32 random bytes, base64url; `newCode(): string`, 8 characters from `ABCDEFGHJKMNPQRSTVWXYZ23456789`, shown as `XXXX-XXXX`; `hash(text: string): Promise<string>`, SHA-256 in hex. The database holds only hashes.
- `who(request: Request, env: Env): Promise<{ id: string; role: "adult" | "young" } | null>`
- `POST /api/home { setup, name }`; `POST /api/invite { name, role }` → `{ link, code, expires }`; `GET /api/invite/:tokenOrCode` → `{ from, name }`; `POST /api/join { invite, device }`
- Cookie `s`: `HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=31536000`, renewed when older than 7 days

- [ ] **Tests**
  - a wrong setup code gives 403; the right one creates the home and an adult; a second home gives 409
  - only an adult can invite; a `young` member gets 403
  - reading an invitation three times leaves it valid; joining uses it; joining again gives 410
  - an invitation 7 days and 1 second old gives 410
  - link and code of the same invitation both work, but only one time in total; the code works in lower case and without the dash
  - 10 wrong codes in 10 minutes, invitation and setup codes together, give 429 until the 10 minutes pass; they are counted in the table `attempt(at)`, and a refused try writes nothing
  - no token or code appears in the database in clear
- [ ] Run them; they fail. Write the code. Run them; they pass.
- [ ] Commit: `auth: one home, invitations that work once, sessions`

### Task 3: Face or fingerprint

**Files:** create `migrations/0002_passkeys.sql`, `server/passkey.ts`, `src/store/session.ts`, `tests/server/passkey.test.ts`

**Interfaces**
- Consumes: `who`, the `s` cookie, `POST /api/join`
- Produces: tables `passkey(id PRIMARY KEY, member, public_key BLOB, counter, transports, device, created, used)` and `challenge(value PRIMARY KEY, member, expires)`; `POST /api/passkey/new`, `/api/passkey/save`, `/api/passkey/ask`, `/api/passkey/enter`; in the app `addPasskey(): Promise<boolean>` and `enter(): Promise<boolean>`
- Settings: `residentKey: "required"`, `userVerification: "required"`, `rpID` = the request's own host name

- [ ] **Tests:** a challenge works once and for 5 minutes; an answer from another host is refused; `enter` gives a session of the member who owns the passkey; a removed member's passkey gives 403. The device's side is played by fixed answers recorded in the test file.
- [ ] Run them; they fail. Write the code. Run them; they pass.
- [ ] Drive it in Chrome with its virtual authenticator: join, add a passkey, delete the cookie, enter again.
- [ ] Commit: `auth: sign in with face or fingerprint`

### Task 4: Install it, open it offline, keep the invitation

**Files:** create `src/sw.ts`, `server/manifest.ts`, `src/screens/Join.vue`, `src/screens/Enter.vue`, `src/words/it.ts`, `src/words/en.ts`, `public/icons/*`, `tests/server/manifest.test.ts`, `tests/app/join.test.ts`

**Interfaces, produced:**
- `GET /app.webmanifest?i=<token>` gives `start_url: "/i/<token>"`; without a token, `"/"`. A token that is not base64url is ignored.
- Page `/i/:token` = `Join.vue`: the mockup's "Invitation on iPhone" or "Invitation on Android", chosen by the device; on the computer, the Android one
- `Enter.vue` = the mockup's "Sign in"; "I have an invitation" opens a field for the code
- `src/sw.ts` keeps the built files and answers from them first; it never touches `/api/`

Three ways for the invitation to survive "Add to Home Screen", all built, because no source confirms any of them:

| | Way | Works if |
|---|---|---|
| A | The manifest carries the token | iPhone uses `start_url` |
| B | "Sign in here first": joining and making the passkey in Safari, then signing in with it in the installed app | the installed app sees Safari's passkeys |
| C | The code typed in the installed app | always |

- [ ] **Tests:** the manifest with and without a token; a second opening with the network cut shows the app; an expired link shows "This invitation has expired. Ask for a new one." in both languages.
- [ ] Run them; they fail. Write the code. Run them; they pass.
- [ ] Compare both invitation screens and the sign-in with the mockup: light, dark, English, 390 and 320 px.
- [ ] Commit: `app: installs from an invitation and opens offline`

### Task 5: The reminder

**Files:** create `migrations/0003_push.sql`, `server/push.ts`, `server/clock.ts`, `shared/day.ts`, `scripts/keys.mjs`, `tests/server/clock.test.ts`, `tests/server/push.test.ts`; modify `src/sw.ts`

**Interfaces, produced:**
- Table `push(endpoint PRIMARY KEY, member, p256dh, auth, created, sent)`; `member.reminded` holds the day of the last reminder
- `localTime(at: Date, tz: string): { day: string; minutes: number }` in `shared/day.ts`, with `Intl`
- `due(member: { remind_at: string; reminded: string | null }, now: { day: string; minutes: number }): boolean`: true from the member's time until midnight, once per day
- `send(env: Env, to: Subscription, message: { title: string; body: string; count: number; buttons?: { all: string; later: string } }): Promise<"sent" | "gone" | "failed">`, with `Urgency: high`, a life of 6 hours and the app's own address as the sender
- `PUT /api/push`, `DELETE /api/push`; schedule `*/30 * * * *`
- `npm run keys`: makes the two push keys and passes them straight to `wrangler secret put`, printing neither

- [ ] **Tests**
  - `18:30` in Rome: due at 18:30 and at 23:30, not at 18:00, not twice the same day
  - 28 March and 31 October 2027, when the clocks change: exactly one reminder over all 48 or so runs of the day, also with `remind_at` = `02:30`
  - two runs in the same half hour send one message
  - a push service that answers 404 or 410 removes the registration; 500 keeps it and the next run tries again
  - the message holds no name of a person
  - with notifications refused, the screen says where to turn them on in that phone's settings, and notices by itself once they are on
- [ ] Run them; they fail. Write the code. Run them; they pass.
- [ ] The service worker accepts both the ordinary message and Apple's declarative form, sets the number on the icon, and opens Today on a tap.
- [ ] Commit: `reminders: one a day, at each person's time`

### Task 6: The trial screen

**Files:** create `src/screens/Trial.vue`, `server/trial.ts`, `migrations/0004_trial.sql`, `tests/server/trial.test.ts`

There is no way to look inside Safari from a Windows PC, so the app reports by itself. The screen lists the checks below with a tick, a cross or "not yet", and "Send the result" stores them. No names, no photo: only the check, the outcome, the system's version and the times.

| Check | How the app knows |
|---|---|
| Opened from the icon | `display-mode: standalone` |
| Invitation arrived by way A, B or C | which one signed in |
| Passkey made and used inside the installed app | the two calls |
| Reminder: time sent, time shown, time tapped | the server, then the service worker |
| Camera: photo taken, turned the right way up, shrunk under 300 KB | the shrunken file, shown but not sent |
| Opened with the network off, and again the next day | a stored counter |
| Server time per reminder | `wrangler tail`, read by hand |

- [ ] **Test:** a result is stored once per device and check, and a field that is not in the table is refused.
- [ ] Run it; it fails. Write the code. Run it; it passes.
- [ ] Commit: `trial: the phones report what works`

### Task 7: On the real phones

- [ ] Independent review of the branch; fix the real findings.
- [ ] With the owner's OK: private repository on GitHub, then two pull requests: the approved design and documents (`design/directions`), and this step with its pictures.
- [ ] The owner signs Wrangler in (`npx wrangler login`), if it is not already. With their OK the database is created and the app deployed; then the owner runs `npm run keys` and `npx wrangler secret put SETUP_CODE`.
- [ ] The owner opens the app on the Android phone, creates the home and sends two invitations.
- [ ] First iPhone, ways A and C: open the invitation from the chat, add to the Home Screen, open from the icon; if it does not know the invitation, type the code.
- [ ] Second iPhone, way B: sign in inside Safari first, add to the Home Screen, open from the icon, sign in with face or fingerprint.
- [ ] On both: allow reminders, take a photo, send the result.
- [ ] Three reminders over two days, one of them with battery saving on.
- [ ] Write the outcome in `docs/research/reminders.md` and apply this table:

| If | Then |
|---|---|
| A or B works | The invitation stays as drawn |
| Only C works | The iPhone invitation shows the code large, with "Copy", and the installed app asks for it first |
| Passkeys fail in the installed app | The one-year session stays; a lost session needs a new invitation. The sign-in screen offers the code |
| A reminder arrives more than 30 minutes late twice | Android: offer the outside-the-browser app in step 7. iPhone: remind in the evening and again the next morning |
| Server time above 5 ms for one reminder | One phone per run, staggered by a minute |

**Done when** the three phones have sent their results, and the table above says which way each thing goes.

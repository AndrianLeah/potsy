# For everyone: public, installed from a fork, and told of new versions

> **For agentic workers:** use superpowers:executing-plans to carry this out task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** anyone can put Potsy online for their own family from the browser, hears when a new version is out, and updates with two clicks. The owner asked for it on 2026-12-27, with a website and a README that people who are not developers can follow.

**Architecture:** whoever installs it makes a fork on GitHub and connects it to Cloudflare, which runs `npm run setup` at every push. Nothing of an installation is written into the fork, so "Sync fork" never meets a conflict. The website holds the number of the newest version; each server reads it twice a day and passes it on with the home, like the date of the last backup.

**Tech stack:** nothing new for the app. The website is static, on GitHub Pages.

**Spec:** this page; approved by the owner on 2026-12-27.

## Global constraints

The "Rules for every step" of [../plan.md](../plan.md), all of them. For the website and the README also:

- The mockup of the website comes first, in FigCraft, and the owner approves it.
- Pictures are WebP, plant photos are CC0 and listed with their source; the owner sees them before they are downloaded.
- The test on Cloudflare, the merge and the switch to public each wait for the owner's yes.

## Approaches

| Way | For | Against |
|---|---|---|
| **Fork, built by Cloudflare** (chosen) | Updating is GitHub's own button. Nothing to install on a PC | One field to fill in on Cloudflare; a fork is always public, so no key may ever be in it |
| "Deploy to Cloudflare" button, as One AI Memory | One step less at the start | It makes a copy that does not know where it comes from, and writes into it: updates need a system of their own |
| Clone and `npm run setup` | Already there | Needs a PC with Node. It stays, for whoever prefers it |

## What was left open

| Question | Decision |
|---|---|
| Where are the ids of the databases? | Nowhere: Wrangler finds them by name. So the public file has none, and a pull or a sync finds nothing changed |
| Where does the setup code appear? | In the log of the build, which only the owner of the Cloudflare account sees. It works once |
| Where do the keys go, with a fork? | In Cloudflare, "Variables and Secrets" of the Worker. Never in the fork |
| Who hears of a new version? | Adults: a row on Today, which each can close on their device, and one in Settings that stays |
| Where does the row lead? | To the website, where it says how to update. The app holds no steps that a change at GitHub or Cloudflare would make wrong |
| What does the check tell? | Nothing of the home. As with the weather, Cloudflare adds the name of the account's address |
| And if the website does not answer? | Nothing is said, and it is asked again half a day later |
| Can it update by itself? | No: it would need a key that writes into the fork. Two clicks are fine |
| Licence? | MIT for the code. The plant data keep theirs, listed in the app under "Sources" |

## Review focus

- A home that already exists: the update must find the same databases, never make new ones beside them.
- A phone that still has the version before: it must not say for long that there is something to update.
- An answer of the website that is not a version.
- A version with two digits: 1.10.0 is newer than 1.9.0.
- A build of Cloudflare without a sign-in: it must stop with the reason, not wait for a browser.

## Tasks

- [x] **1. Setup from a fork.** `scripts/setup.ts`: `Shell.config(): string` (read only), `Shell.builds: boolean`; no ids in `wrangler.jsonc`; other words for where keys go. Tests in `tests/shared/setup.test.ts`
- [x] **2. The check.** `shared/version.ts`: `SITE`, `isVersion(v)`, `newer(a, b)`; `server/version.ts`: `look(env, at)` in the scheduled run; `migrations/0014_version.sql`: `home.newest`, `home.newest_at`. `newest` is a version newer than the server's own, or null. Tests in `tests/shared/version.test.ts`, `tests/server/version.test.ts`
- [x] **3. The notice.** `src/store/version.ts`: `MINE`, `newest`, `news`, `close()`; `href` for `src/parts/Row.vue`; Today and Settings; 15 languages. Tests in `tests/app/version.test.ts` and `every.ts`
- [ ] **4. Try it on Cloudflare** with a copy under another name, `potsy-try`, and its own databases. Left out by the owner on 2026-12-28, before going public. Still not known: whether the build may make databases, which Cloudflare's documentation does not list among its permissions: only Workers, KV and R2 (read again on 2026-12-28). If it may not, the build stops and says which permission to add, and so does the README
- [x] **5. The website** in `site/`, English and Italian, with `version.json` made from `package.json`. Chosen on 27 December 2026 among two drawn whole: a small graveyard of house plants, from night to day. It must make people want to install Potsy. `node site/build.ts DIR` makes it, `node site/og.ts` draws the picture of a shared link, `.github/workflows/website.yml` publishes it from `main` once the repository is public
- [x] **5b. Tablets and computers.** The list beside a page is gone: a menu at the top, plants and places as grids of photos, everything else in one column (`src/wide.ts`, `src/style.css`, `tests/app/computer.test.ts`)
- [x] **6. README** for people who are not developers; the technical part in `docs/develop.md`; `LICENSE`. `site/screens.ts` draws its picture. No key in the repository: `tests/shared/secrets.test.ts` looks in every file. `.dev.vars.example` names them, and on a computer `npm run setup` asks for those that are missing
- [x] **7. Out** on 2026-12-28: version 0.1.0, the first with a number, as the owner chose; merged, public, website online

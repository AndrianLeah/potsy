# Step 5: the family

> **For agentic workers:** use superpowers:executing-plans to carry this out task by task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** an adult looks after who is in the home and on which phones; each device has its own language and look; the computer shows a list and what was chosen from it side by side; every night a copy leaves for a private GitHub repository, and it can be brought back.

**Architecture:** people, invitations and devices are asked of the server when their screen opens, because they are nobody's business on the other phones. Language, look and animations stay on the device. The copy is made by the half-hourly run: SQLite writes the text itself, so the Worker hardly works, and one commit holds what changed. "Download everything" is the same folder, zipped on the phone, so one restore works for both.

**Tech stack:** fflate (approved) for the zip. GitHub's Git database API, without a library.

**Spec:** [../plan.md](../plan.md), [../stack.md](../stack.md) ("Copies of the data"), [../../design/mockup/](../../design/mockup/)

## Global constraints

The "Rules for every step" of [../plan.md](../plan.md), all of them.

## What the main plan left open

| Question | Decision |
|---|---|
| Is the language per person or per device? | Per device, "same as the device" unless chosen. Messages speak the language of the phone they arrive on (`push.lang`). A choice per person would turn a phone's app into another language after a sign-in |
| Who sees the invitations? | Adults. "New link" replaces the old one, which stops working: the server only knows its mark, so it cannot be shown again |
| Who removes whom? | An adult anyone but themselves, so that an adult always remains. What that person did stays in the history |
| A lost phone | Each person sees their own devices, an adult everyone's. Signing one out takes its session, its messages and its fingerprint key |
| When was a device last used? | `session.seen` is written once a day, no longer once a week |
| What is in the copy? | `home.json` (home, people, places, plants), `answers/2027-04.json`, `weather/2027.json`, `photos.json`, `photos/<id>.jpg` and `photos/<id>.small.jpg`. One line a row. No session, link, PIN, key or address for messages |
| Why the weather? | The learning needs the weather of each past day, and Open-Meteo's free forecast only goes back 92 |
| How much in a run? | 5 months of answers or years of weather, and 3 photos: more would not fit in the 10 ms that are free. What is still to be written stands in the table `owed`, filled in one step with the change it goes up to. The run comes back every half hour until none is left |
| What happens to a removed plant? | It waits a week in the bin, with its photos and answers, and any adult can put it back. Then, or when an adult empties the bin, its answers and photos are deleted; only its id stays, so that every phone hears of it |
| What if the repository is not as we left it? | Another one, an older version, someone wrote there: `home.copied_head` tells, and all of it is compared again. Files that are not ours stay |
| And a photo that was replaced? | It stays in the database, though no screen shows it: a year of them is counted in [../stack.md](../stack.md). To be decided with the owner |
| And in the copy? | While it is in the bin it is there too. Once gone for good, the next copy starts the repository's history again without it, so that it is not in the older versions either |
| How large is a photo? | 1280 px, at most 200 KB. A phone shows it 1170 dots wide; against 1600 px it takes a little over half the room and looks the same |
| When is a copy "made"? | When the data and every photo are there. Until then it is not said |
| When does it start? | At 3 in the night at home, or at the next half hour if today's is still missing: so the first one comes at once, and a night without GitHub is made up for in the morning |
| What if it stops? | After 3 days an adult reads it on Today. The likely reason is the key |
| How does it come back? | `npm run restore -- <folder>`, only into a home without people. Then `npm run pin -- <name>` lets the first person in. After a sign-in a phone always takes the whole home again |
| When does the computer layout start? | From 1100 px of width, on any device. A phone on its side never reaches it |
| What is on the right? | Today: the chosen plant, else the first of the list. Home: the chosen screen, else the first place. Add: the names. Each has its own address, so back and reload work |

## Review focus

- A person removed while their phone is offline with answers waiting: nothing breaks when it comes back, and nothing of theirs gets in.
- The last adult: cannot be removed, by themselves or by two adults who remove each other at the same moment.
- Two runs of the copy at once, or one cut off between GitHub and our own note: nothing is lost or counted as copied when it is not.
- The key expired, the repository renamed, empty or with someone's own commit in between.
- A name with quotes, line breaks or emoji, in the copy and back.
- The zip on an iPhone, where a page cannot simply save a file.

---

### Task 1: People, invitations and devices on the server

**Files:** create `server/family.ts`, `migrations/0009_family.sql`, `tests/server/family.test.ts`; change `server/auth.ts`, `http.ts`, `passkey.ts`, `push.ts`, `clock.ts`, `index.ts`

**Interfaces, produced:**
- `GET /api/family`: `{ invites: { id, name, role, expires }[], devices: { id, member, device, seen, here }[] }`; for a young person no invitations and only their own devices
- `POST /api/invite` also takes `again: id`; `DELETE /api/invite { id }`; `DELETE /api/device { id }`; `DELETE /api/member { id }`
- `Me.session`; `push.session`, `push.lang`, `passkey.session`

- [x] **Tests:** what each role sees; the old link of a renewed invitation is unknown and the new one works; a withdrawn one is unknown; a signed-out device is out at its next request, gets no more messages and its fingerprint no longer lets in, the person's other phone goes on; a removed person is out everywhere, their answers stay, their PIN and links die; not oneself, not by a young person, never the last adult; the day of use is written once a day; a message speaks the language of its phone.
- [x] Commit: `family: who is in, on which phones, and how to take one out`

### Task 2: The family's screens

**Files:** create `src/screens/Person.vue`, `tests/app/family.test.ts`; change `Family.vue`, `router.ts`, `src/words/*`

- [x] **Tests:** an invitation waits in the list, gets a new link, is withdrawn; an adult opens Bruno, makes a PIN for him, signs his old phone out, removes him, and his phone goes to the sign-in; a young person sees only their own devices and no button they cannot use.
- [x] Commit: `family: a page for each person`

### Task 3: Language, look, animations

**Files:** create `public/look.js`, `src/look.ts`, `tests/app/look.test.ts`; change `index.html`, `style.css`, `effects.ts`, `words/index.ts`, `Settings.vue`, `store/push.ts`, `src/sw.ts`

**Interfaces, produced:** `<html data-look="light|dark" data-still>`, set by `look.js` before anything is drawn; `look`, `lively`, `chosen` (language) in `src/look.ts`

- [x] **Tests:** each choice holds after a reload and offline, from the first frame; "same as the device" follows it at once; the bar of the phone has the colour of the look; without animations none plays; the language of the app and of the messages changes, and the phone's own comes back.
- [x] Commit: `settings: language, look and animations of each device`

### Task 4: The computer

**Files:** create `src/wide.ts`, `tests/app/computer.test.ts`; change `router.ts`, `App.vue`, `TabBar.vue`, `Today.vue`, `Home.vue`, `Plants.vue`, `Add.vue`, `Names.vue`, `Plant.vue`, `Bar.vue`, `CheckRow.vue`, `style.css`

- [x] **Tests:** at 1280 and 1100 px: the words stand beside the icons; an answer on the left shows on the right and the other way round; a chosen plant stays after a reload and after "back"; the list does not jump; photos dropped on the page are named beside; the window made narrow shows one thing at a time; every screen passes the check of the distances.
- [x] Commit: `computer: the list and what was chosen, side by side`

### Task 5: The copy and the way back

**Files:** create `server/copy.ts`, `server/restore.ts`, `scripts/restore.ts`, `migrations/0010_copy.sql`, `tests/server/copy.test.ts`; change `server/env.ts`, `index.ts`, `scripts/setup.ts`, `tests/shared/setup.test.ts`, `package.json`, `README.md`

**Interfaces, produced:**
- `copy(env, at): Promise<void>`; `env.COPY_REPO` ("owner/name"), `env.COPY_KEY`; `home.copied` and `home.photos` (share of the free space) reach the phones; `home.copied_rev` does not
- `GET /api/copy`: `{ files: Record<path, text>, photos: id[] }`, for adults
- `restoreSql(files, photo): Iterable<{ db: "DB" | "PHOTOS"; sql: string }>`, each statement under 100 KB

- [x] **Tests:** the first night writes everything, the second only what changed, a night without changes makes no commit; photos in turns; GitHub down, key refused, a repository that is empty or moved on; a run cut off after the commit; nothing secret in the copy; restored into an empty home every row and byte is the same; refused where people are; the key is never shown nor put in a command.
- [x] Commit: `copy: every night to a private repository, and back`

### Task 6: Your data

**Files:** create `src/store/download.ts`, `tests/app/data.test.ts`; change `Settings.vue`, `Today.vue`, `src/words/*`

- [x] **Tests:** when the last copy was made, in words; "Download everything" gives a zip that `restore` accepts, with the photos; only for adults; the network gone halfway; after 3 days without a copy Today says so, once a copy existed.
- [x] Commit: `settings: the last copy, and everything in one file`

### Task 6b: The bin, asked for on the way

**Files:** create `server/bin.ts`, `migrations/0011_bin.sql`, `src/screens/Bin.vue`, `tests/server/bin.test.ts`, `tests/app/bin.test.ts`; change `server/sync.ts`, `server/copy.ts`, `src/store/house.ts`, `src/store/sync.ts`

- [x] **Tests:** a week by the server's clock, whoever removes it again; put back whole; after it nothing but the id, also in the packs and the photos of the phones; emptied only by an adult and only of what they saw; what arrives late leaves nothing; gone from the repository and its history, but never over someone else's commit.

### Task 7: Checks

- [x] Every new screen and state upright, on its side and on the computer, in the 15 languages.
- [x] Pictures: light, dark, German.
- [x] Measures: the app is 86 KB compressed; the heaviest run of the copy asks the database 27 questions of 50, and GitHub at most about 20 of 50.
- [x] Independent review of the whole branch: 5 important and 4 minor findings. All fixed with a test, but the photos that were replaced (above).
- [x] Update `docs/plan.md`, `docs/stack.md`, `README.md`.

**Done when** the owner has seen the pictures, everything is published with one command, and Settings says "Last copy: today".

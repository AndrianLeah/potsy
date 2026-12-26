# Step 2: plants and places

> **For agentic workers:** use superpowers:executing-plans to carry this out task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** add balconies, rooms and plants with photos, also offline, and see them on another phone.

**Architecture:** every phone holds the whole home in IndexedDB and draws from it. A change is written there first, then waits in a list until `POST /api/sync` has taken it; the same call brings what the others changed. Photos travel apart, one request each, into a second D1 database.

**Tech stack:** as step 1, nothing new to download. IndexedDB and the Cache API are used directly: about 40 lines, so `idb` is not needed.

**Spec:** [../plan.md](../plan.md), [../../design/mockup/](../../design/mockup/), the approved trial of the animations in [../../design/prototype/src.html](../../design/prototype/src.html)

## Global constraints

The "Rules for every step" of [../plan.md](../plan.md), all of them.

## What the main plan left open

| Question | Decision |
|---|---|
| What opens first? Today needs the prediction of step 3 | The app opens on Plants, and the bar has three tabs. The "first day" and "offline" states are shown there; step 3 adds the Today tab and moves them |
| Rows say "Check on Sunday" in the mockup | Until step 3 they say when the plant was last watered |
| The first day promises names from photos | Not until step 4. The person writes the names; a blank one becomes "Plant 1" |
| How is the type picked by hand? | A list of 15 with examples, optional. "Not sure" is a valid answer |
| Where do the invitation, the PIN, the reminders and signing out go, now that the trial screen leaves? | Into Family and Settings, drawn as in the mockup but with only what already works. Step 5 completes them |
| The trial of step 1 was never run on the phones | Its screen, table and code leave as planned: the app itself now shows each of those facts. The list to try by hand stays in [1-phones.md](1-phones.md) |
| The mockup has no drawing for "Edit" | One plain screen for a plant and one for a place, made of the mockup's own parts. The owner judges them from the pictures |
| What happens to the plants of a removed place? | They stay, under "No place" |
| A photo as bytes in D1 | Sent to the database as hex text, stored as bytes. Measured on this PC for 300 KB: 2.6 ms against 18.7 ms the usual way, and the free plan allows 10 ms a request |
| "Sending the same change twice does no harm" | A row that exists is never created again. A repeated edit of one field sets it once more: if someone else changed that same field in between, the repeated one wins |
| A change the server cannot accept | It is left out, the rest goes in, and the phone downloads everything again: one bad change must never block the others |
| The server was restored to an earlier moment | It sees a phone that knows more than itself and sends everything from the start |
| When does a phone exchange? | After each change, when it opens or comes back in front, when the network returns, and every minute while it is in view |

## Review focus

- The phone closes the page while the camera is open: the plants already photographed are still there.
- The answer of the server is lost after it stored the changes: nothing doubles, nothing vanishes.
- Someone changes a plant while an exchange is on its way: the change is not overwritten by the older row coming back.
- Another person signs in on the same phone: they get none of the previous person's waiting answers.
- A name with an emoji, 40 letters long or in Japanese: it is stored whole and never cut in the middle of the screen.

---

### Task 1: Tables and exchange on the server

**Files:** create `migrations/0006_plants.sql`, `server/sync.ts`, `shared/types.ts`, `tests/server/sync.test.ts`; change `server/index.ts`, `server/auth.ts`; remove `server/trial.ts`, `tests/server/trial.test.ts`

**Interfaces, produced:**
- `shared/types.ts`: `KINDS`, `POTS`, `FACES` (`N NE E SE S SW W NW`), `TYPES` (the 15), `ANSWERS`; `Place`, `Plant`, `Answer`, `Member`; `Table = "place" | "plant" | "answer" | "member"`; `Change { table, id, set, add? }`: `add` creates a row, without it an existing one is edited; `Exchange { rev, rows: { [table]: row[] }, fresh, more, refused }`; `AT_ONCE = 200`
- `POST /api/sync { since, changes }` gives an `Exchange`. `fresh`: these rows replace the phone's copy, because `since` was 0 or higher than the server's own. `more`: ask again from `rev`.
- Table `counter(rev)`, one row. Every exchange that carries changes, and every new member, raises it by one, in the same transaction as the rows.

- [ ] **Tests:** what one phone adds, another receives, and only what is new to it; two people change different fields of a plant and both stay; the same field: the last one; the same changes sent twice give one row and do not undo what happened in between; an answer keeps its author, whoever sends it is the one written down; an answer can only be marked undone, never changed; a time in the future becomes the server's; a young person cannot remove, everything else in the same list goes in; a wrong table, field, kind, id or a 41-letter name is left out and reported; a plant removed on one phone while another answers stays removed and keeps the answer; nobody signed in: 401; more than 200 changes: 400; 5,000 answers arrive in pages with none missing and none twice; a phone that knows more than the server starts over.
- [ ] Run them; they fail. Write the code; they pass.
- [ ] Commit: `sync: phones share plants, places and answers`

### Task 2: Photos on the server

**Files:** create `migrations-photos/0001_photo.sql`, `server/photos.ts`, `tests/server/photos.test.ts`; change `wrangler.jsonc`, `vitest.config.ts`, `tests/server/setup.ts`, `server/env.ts`, `tests/app/house.ts`

**Interfaces, produced:**
- Second database `PHOTOS`: `photo(id, plant, at, member, small, full, copied)`
- `PUT /api/photo/:id`, form fields `plant`, `at`, `small`, `full`; `GET /api/photo/:id` and `GET /api/photo/:id?small`

- [ ] **Tests:** both sizes come back byte for byte; the same photo sent twice is kept once and the first stays; not a JPEG, too large, a wrong id or a missing part: 400; an unknown one: 404; nobody signed in: 401.
- [ ] Run them; they fail. Write the code; they pass.
- [ ] Commit: `photos: two sizes, in a database of their own`

### Task 3: The words

**Files:** change the 15 files in `src/words/`, `tests/shared/words.test.ts`; create `src/words/count.ts`, `src/words/when.ts`, `tests/shared/when.test.ts`

**Interfaces, produced:**
- `count.ts`: `forms(lang)` gives `(n, one, few, many, other?) => string` by the language's own rules
- `when.ts`: `ago(at, now?)` ("today", "4 days ago", by the calendar day), `day(at)` ("Friday 9 April"), `hours(n)`, `first(text)` (capital first letter)

- [ ] **Tests:** every language has every sentence, also for 1, 2, 5 and 21; "yesterday" at 00:10 for something at 23:50.
- [ ] Commit: `words: plants and places in 15 languages`

### Task 4: The phone's copy, the bar, and Home

**Files:** create `src/store/keep.ts` (IndexedDB), `src/store/house.ts` (the copy in memory and what waits), `src/store/sync.ts`, `src/parts/TabBar.vue`, `Bar.vue`, `Group.vue`, `Sheet.vue`, `src/screens/Home.vue`, `Place.vue`, `PlaceForm.vue`, `Family.vue`, `Settings.vue`, `tests/shared/house.test.ts`, `tests/app/places.test.ts`; change `src/main.ts`, `App.vue`, `router.ts`, `store/session.ts`, `parts/Row.vue`, `Fact.vue`, `icons.ts`, `style.css`, `sw.ts`; remove `Trial.vue`, `store/trial.ts`, `tests/app/trial.test.ts`

**Interfaces, produced:**
- `house`: reactive maps `place`, `plant`, `answer`, `member`; `change(table, id, set): Promise<void>` settles when it is written on the phone
- `merge(rows, waiting)`: the server's rows with the waiting changes on top
- `exchange(): Promise<void>`: one at a time; called meanwhile, it runs once more. `online: Ref<boolean>`
- `openHouse()` before the app is drawn; `emptyHouse()` at sign-out or when another person signs in

- [ ] **Tests:** a waiting change stays on top of an older row, and one already sent does not; a place added on one phone shows on another; direction, sun and rain are kept; added offline, it survives a reload and leaves when the network returns; removing a place leaves its plants under "No place"; a young person sees no way to remove; signing out empties the phone; another person on the same phone starts clean; invitation, PIN, reminders and sign-out work from their new places.
- [ ] Commit: `home: places, family and settings, kept on the phone`

### Task 5: Adding plants

**Files:** create `src/store/adding.ts`, `src/store/photos.ts`, `src/screens/Add.vue`, `Names.vue`, `Where.vue`, `tests/app/adding.test.ts`

**Interfaces, produced:**
- `adding`: the plants being added, `{ id, name, type, photo }[]`, and the last choices of place and pot, in `localStorage`
- `photos.ts`: `keepPhoto(file, plant): Promise<string>` (both sizes on the phone, waiting to leave), `photoUrl(id, small)`, `sendPhotos()`

- [ ] **Tests:** a plant by name in one place, in the list a moment later; two photos chosen together become two plants with their names, and another phone sees the pictures; a photo that cannot be opened gives a clear sentence; the page is closed between the photo and the name: it is still there; all of it offline, then on another phone after the network returns.
- [ ] Commit: `add: plants from photos or by name`

### Task 6: Plants and one plant

**Files:** create `src/screens/Plants.vue`, `Plant.vue`, `PlantForm.vue`, `src/parts/Photo.vue`, `src/effects.ts`, `tests/app/plants.test.ts`

- [ ] **Tests:** grouped by place, search finds "timo" in "Timo cedrino"; the first day; offline row; an answer shows at once, in the last checks with who gave it, and "Undo" takes it back everywhere; edit name, type, place, pot and photo; remove asks first, and only adults can; the drop, the sprout and the nap play after a tap, and with reduced motion only the mark appears.
- [ ] Commit: `plants: the list, the page, the answers`

### Task 7: The cases that go wrong

**Files:** create `tests/app/apart.test.ts`

- [ ] **Tests:** a phone away for three weeks comes back: its answers take their place in time among the others', none is lost or doubled, on both phones the last watering is the same; a plant removed on one phone while the other answers about it: gone from both, the answer still in the database; the reply lost after the server stored it: one plant, not two; an edit made during an exchange survives it.
- [ ] Commit: `sync: long absences and crossed changes`

### Task 8: Small moves

**Files:** create `src/parts/moves.ts`; change `Icon.vue`, `icons.ts`, `TabBar.vue`, `Home.vue`, `router.ts`

The approved moves of the prototype: the tab icons when tapped, the icon of a place or a row when coming back from it, the photo that grows from the list into the page.

- [ ] **Tests:** a tap on a tab plays a move under 0.7 s, once; with reduced motion nothing plays; going back restores the scroll.
- [ ] Commit: `moves: icons and photos answer to a tap`

### Task 9: Checks and pull request

- [ ] `tests/app/languages.test.ts` walks every new screen at 320 px in the 15 languages.
- [ ] Measures: size of the app's code under 150 KB compressed; opening offline with 3 years of answers (33,000) under 1 second; time of an exchange and of a photo on the server.
- [ ] Pictures of every screen, light, dark, German and Japanese, next to the mockup.
- [ ] Independent review of the whole branch, by someone who has not seen this conversation; a second one for the words. Fix the real findings.
- [ ] Update `docs/plan.md`, `docs/plans/1-phones.md` (the trial by hand) and `README.md`.
- [ ] Pull request with the pictures and what was not tried on a real phone.

**Done when** a plant added offline on one phone, with its photo, appears on another, and the owner has seen the pictures.

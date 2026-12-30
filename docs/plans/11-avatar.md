# A picture for each person

> **For agentic workers:** use superpowers:executing-plans to carry this out task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** everyone in a family has a picture: a photo cut to a circle, one of twenty drawings, or the first letter of their name as today.

**Architecture:** the picture belongs to the account, so it is one for all of a person's families, and stands in one place: `person.picture`. It is null, the name of a drawing, or the id of a photo. The phones read it with the rows of `member`, whose count goes up when it changes. The photo itself is a row of `portrait`, in the same database, so that everything changes in one step.

**Tech stack:** nothing new.

**Mockup:** approved by the owner on 2026-12-30: version A, the crop on a page of its own. Task 6 draws it from the app into [../../design/mockup/mockup.figcraft](../../design/mockup/mockup.figcraft).

**Status:** built on 2026-12-30 on the branch `avatar`, which starts from `families`, after the owner said to go on. Not merged yet.

## Global constraints

The "Rules for every step" of [../plan.md](../plan.md), all of them. Those that count most here:

- Every sentence in all 15 languages in the same change, no words cut, no target under 44 px.
- Distances 4, 8, 12, 16, 24; one corner of 12; sizes in multiples of four.
- Upright, on its side, tablet, computer, dark.
- Under 150 KB of compressed code; it opens without a network.
- A family never sees anything of another, not a picture either.

## Decided by the owner

| Question | Decision |
|---|---|
| Whose is it? | The person's, the same in all their families |
| What can it be? | A photo that can be moved and enlarged, one of 20 drawings of the garden and its plants, or the letter |
| Where does one cut it? | On a page of its own |

## Decided here, to be corrected if wrong

| Question | Decision | Why |
|---|---|---|
| Who changes it? | Only oneself, a young person too | It is one's own face |
| Who sees it? | Whoever is in a family with that person now. After they leave, beside what they did there is their letter again | The sheet says so: "Whoever is in a family with you sees it" |
| Without a network | Pictures are seen, but not changed: the app says that there is no network | As with the name of a family. A queue for something done once a year would be more to break than it is worth |
| Where are the bytes? | In `DB`, not with the photos of the plants | One small photo for each person does not grow. In one database it changes with the person in one step, and nothing can be left over |
| How large? | 256 × 256, at most 40,000 bytes | It is shown at 80 px at most; and it goes back in with a single statement |
| The one before | Gone at once, from the copy on GitHub and its older versions with the next night | As with a photo of a plant that is taken away |

## Where it is seen

| Where | Size | What |
|---|---|---|
| Family | 36 px | In place of the letter. Invitations keep the letter |
| The page of a person | 80 px | To the right of the name. On one's own, "Change picture" |
| The last checks of a plant | 20 px | Before "Watered, Elena" |

**The sheet "Your picture":** the 20 drawings, five in a row (ten in a row on a phone on its side, where the sheet is 544 px wide); the one in use has a ring; a tap takes it and closes. Below: take a photo, choose a photo, only the letter. A photo that does not open says so here.

**The page "Move and enlarge":** the photo as wide as the page with a circle on it, darker outside; it is dragged, enlarged with two fingers, the wheel or the bar, and with the arrows of a keyboard. "Use this photo", "Another photo". On its side the photo is at the left and the rest at the right; on a computer 560 × 440.

## Files

| File | What it does |
|---|---|
| `shared/drawings.ts` | The names of the drawings, for the server and the app |
| `migrations/0017_picture.sql` | `person.picture`, `portrait` |
| `server/picture.ts` | Its three routes |
| `src/store/files.ts` | Pictures kept on the phone by their address: today inside `photos.ts`, now for both |
| `src/store/picture.ts` | One's own: choosing it. Those of others: showing them |
| `src/frame.ts` | A photo behind a round window: only numbers |
| `src/fingers.ts` | Drag, two fingers, wheel, arrows: what they do to a frame |
| `src/parts/Avatar.vue`, `Drawing.vue`, `drawings.ts` | The circle, wherever it is; the drawings as data |
| `src/parts/Pictures.vue`, `src/screens/Frame.vue` | The sheet, the page |

## Review focus

What no line above says, and is most likely to happen. Each has its test in the task named.

1. A photo taken with the phone on its side stands upright, and the middle of the circle is what is cut (5).
2. A panorama, or a photo smaller than the circle: the circle is always full, whatever one drags (5).
3. The answer gets lost after the server has written it: done again, nothing is there twice and nothing is left over (1).
4. Someone leaves a family: their picture goes from that one, and stays in the others (1).
5. Nobody has opened the app since before this version: rows without a picture show the letter, and nothing breaks (3).

---

### Task 1: The server keeps a picture, and every family's phones hear of it

**Files:** create `shared/drawings.ts`, `migrations/0017_picture.sql`, `server/picture.ts`, `tests/server/picture.test.ts`. Change `server/routes.ts`, `server/sync.ts` (`COLUMNS.member`), `shared/types.ts` (`Member`), `tests/server/full.ts`, `tests/server/apart.test.ts`.

**Produces:**
- `DRAWINGS: readonly [...]` with `potsy sunflower strawberry carrot frog cactus tomato bee avocado aubergine mushroom lemon radish snail tulip ladybird corn can peas pumpkin`, in this order; `type Drawing`; `isDrawing(v: unknown): v is Drawing`
- `Member.picture?: string | null`
- `PUT /api/picture` with `{ picture: Drawing | null }`; `PUT /api/portrait/<id>` with a form whose `photo` is a JPEG; `GET /api/portrait/<id>` → `image/jpeg`. Refused: 400 `picture`, 400 `photo`, 400 `broken`, 404 `unknown`

- [x] **Step 1: the failing tests**, `tests/server/picture.test.ts`:
  - "a drawing is seen in every family of that person, and in no other": Elena in `home` and `nonni`, with Bruno in the first; `PUT /api/picture {picture:"frog"}`; the rows of `member` since the count of before are Elena's alone, in both families, with `picture: "frog"`; a third family of somebody else gets no row
  - "a photo comes back as it was, to whoever is in a family with that person": 200 for Bruno and for Elena, the same bytes, `image/jpeg`; 404 for Carla, who is in another family; 401 without a sign-in
  - "only one is kept": photo, another photo, then a drawing: 1, 1, 0 rows in `portrait`; the address of the one before is a 404
  - "sent again after the answer got lost, it is there once": the same id twice, both 200, one row
  - "an id that is someone else's changes nothing": 400, both pictures as before
  - "only what the app has, and only small photos": `"rose"`, `7`, a missing field, not a JPEG, 40,001 bytes, an id that is none → 400
  - "out of a family it is seen there no more, and stays in the others": Bruno is taken out of `home`, his row there says `removed: 1, picture: null`, his photo is a 404 there and a 200 in `nonni`
  - "a new family and one joined later have it from the start"
- [x] **Step 2:** `npx vitest run --project server tests/server/picture.test.ts`. Expected: they fail, the routes are not there
- [x] **Step 3: implement.** The migration:

```sql
-- A person's picture, one for all their families: NULL is the letter, else the name of a drawing (shared/drawings.ts) or the id of a photo in `portrait`.
ALTER TABLE person ADD COLUMN picture TEXT;
-- Here and not with the photos of the plants: one small one for each person does not grow, and changes in one step with whose it is.
CREATE TABLE portrait (
  id TEXT PRIMARY KEY,
  person TEXT NOT NULL REFERENCES person (id) ON DELETE CASCADE,
  bytes BLOB NOT NULL,
  -- the nightly copy: 1 has it, 2 may have it
  copied INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX portrait_person ON portrait (person);
```

  Every change is one batch, and what is left over follows from `person.picture` alone: count, (insert the photo), set `person.picture`, note `all` and `history` in `owed` if one that goes was ever copied, delete the portraits of that person whose id is not `person.picture`, raise `rev` on their rows of `member` in every family. A photo sets `person.picture` only where `portrait` has it as theirs. `COLUMNS.member` takes the picture from `person`, and none where `removed` is 1.
- [x] **Step 4:** the same command passes. Then `full.ts` gives each person a photo, `kept` also lists `portrait`, and `apart.test.ts` tries the three routes with the id of the other family's
- [x] **Step 5:** `npx vitest run --project server --project shared` is green, `npx vue-tsc --noEmit` clean. Commit: `server: everyone has a picture, one for all their families, because names alone are hard to tell apart`

### Task 2: The copy, the way back, and what goes

**Files:** change `server/restore.ts`, `server/copy.ts`, `tests/server/copy.test.ts`, `tests/server/leave.test.ts`, `tests/shared/restore.test.ts`.

**Consumes:** `portrait`, `person.picture`. **Produces:** the files `people/<id>.jpg`; `portraitPath(id: string): string`; `GET /api/copy` also gives `people: string[]`, the ids of the photos of who is in that family now.

- [x] **Step 1: the failing tests**
  - in `copy.test.ts`: `KEPT.person` has `picture`, `portrait` is in `KEPT` with `id, person` and leaves out `bytes, copied`; the full home of these tests has a person with a photo and one with a drawing, and both come back to the byte, from GitHub and from the download
  - "a picture that was changed is gone from the copy too, and from the older versions"; "one changed before it was ever copied costs nothing"
  - "a picture whose file is missing comes back as the letter": `picture` null, no row in `portrait`
  - "the copy of a home from before there were pictures goes in as it is"
  - in `leave.test.ts`: with the last family the person goes, and their photo with them
- [x] **Step 2:** they fail
- [x] **Step 3: implement.** In `copy`, the portraits that are not copied go before the photos of the plants, three in a run, with the same three states of `copied`; `files()` also knows `people/`. In `restoreSql` they come after `person` and before `member`, one statement each
- [x] **Step 4:** the whole server and shared suites are green. Commit: `server: pictures of people are in the nightly copy and come back from it, because a copy without them is not whole`

### Task 3: The circle, wherever a person is

**Files:** create `src/store/files.ts`, `src/store/picture.ts`, `src/parts/Avatar.vue`, `src/parts/Drawing.vue`, `src/parts/drawings.ts`, `tests/app/picture.test.ts`, `tests/shared/drawings.test.ts`. Change `src/store/photos.ts`, `src/parts/Row.vue`, `src/parts/Fact.vue`, `src/parts/MoreFamilies.vue`, `src/screens/{Family,Person,Plant}.vue`, `src/store/home.ts` (`Check`).

**Consumes:** `Member.picture`, `DRAWINGS`. **Produces:**
- `files.ts`: `keep(at, blob, lasting?)`, `kept(at)`, `fetched(at)`, `urlNow(at)`, `urlOf(at)`, `drop(at)`, `forgetFiles()`; `at` is the address on the server. `photos.ts` keeps its own names and what it does
- `picture.ts`: `portrait(id: string): string`, the address
- `Avatar.vue`: `{ name: string; picture?: string | null; size?: "small" | "large" }`, 20, 36 or 80 px, hidden from readers: the name is always beside it
- `Drawing.vue`: `{ name: Drawing }`

- [x] **Step 1: the failing tests.** `drawings.test.ts`: `drawings.ts` has exactly the names of `DRAWINGS`, in their order; every path stays inside 72 × 72 or is cut by the circle, and none is empty. `picture.test.ts`, with pictures set through the server: Elena's photo, Bruno's drawing and Marta's letter are in Family; 80 px on the page of the person; 20 px in the last checks; Bruno sees it change when he looks again; without a network, after a reload, Elena's photo is still there; a photo that cannot be had is the letter, and comes when the network does; a row of `member` without the field (written straight into the phone's copy) shows the letter
- [x] **Step 2:** they fail
- [x] **Step 3: implement.** Colours of the drawings are their own, the same in the dark. `Row` no longer knows letters: the circle stands in its slot
- [x] **Step 4:** these, `photos`, `family`, `families` and `plant` tests of the app are green. Commit: `app: whoever is in a family is known by their picture, …`

### Task 4: Choosing a drawing or the letter

**Files:** create `src/parts/Pictures.vue`. Change `src/screens/Person.vue`, `src/parts/Sheet.vue` (`broad`), `src/store/picture.ts`, `src/words/*.ts`, `tests/app/picture.test.ts`, `tests/app/every.ts`.

**Produces:** `choose(picture: Drawing | null): Promise<void>`, which settles when this phone shows it; `t.picture = { change, yours, seen, take, choose, letter, move, drag, dragBar, use, other, larger, smaller, names: Record<Drawing, string> }`

- [x] **Step 1: the failing tests:** on one's own page "Cambia immagine" opens the sheet, a tap on "Rana" closes it and the frog is there, also for Bruno; opened again "Rana" is the one marked (`aria-pressed`); "Solo la lettera" brings back the letter, and is not there for who has it already; nobody else's page has the button, for an adult neither; without a network the sheet stays and says so. In `every.ts` the sheet in all languages and sizes
- [x] **Step 2:** they fail
- [x] **Step 3: implement**, with the words of the table above in Italian: "Cambia immagine", "La tua immagine", "La vede chi è in una famiglia con te", "Scatta una foto", "Scegli una foto", "Solo la lettera", "Sposta e ingrandisci", "Trascina la foto, allargala con due dita", "Trascina la foto, allargala con la barra", "Usa questa foto", "Un'altra foto"
- [x] **Step 4:** green, `words.test.ts` too. Commit

### Task 5: A photo, moved and enlarged

**Files:** create `src/frame.ts`, `src/fingers.ts`, `src/screens/Frame.vue`, `tests/shared/frame.test.ts`, `tests/app/frame.test.ts`. Change `src/photo.ts`, `src/router.ts` (`/family/:id/photo`), `src/parts/Pictures.vue`, `src/store/picture.ts`, `tests/app/every.ts`.

**Produces:**

```ts
export interface Size { width: number; height: number }
/** How far the middle of the photo is from that of the window, in widths of the window, and how much larger it is than just enough to fill it. */
export interface Frame { x: number; y: number; zoom: number }
export const START: Frame, MOST = 4
export function moved(f: Frame, dx: number, dy: number, photo: Size): Frame
/** `at` is what stays under the fingers, from the middle of the window. */
export function zoomed(f: Frame, zoom: number, at: { x: number; y: number }, photo: Size): Frame
/** The piece of the photo in the window, in its own dots. */
export function square(f: Frame, photo: Size): { x: number; y: number; side: number }
```

`photo.ts`: `cut(photo: Blob, piece: { x: number; y: number; side: number }): Promise<Blob>`, 256 × 256, at most 40,000 bytes. `picture.ts`: `taking: ShallowRef<Blob | undefined>`, `take(file: File)`, `use(piece)`.

- [x] **Step 1: the failing tests of `frame.ts`:** a photo of 400 × 300 starts with the square 50, 0, 300; dragged by a whole window to the right it stops at 0, 0, 300; at zoom 2 the side is 150; zoom stays between 1 and 4; what is under the fingers stays there (to 1e-9) while nothing touches the edge; for 200 pairs of a photo (from 40 × 40 to 8000 × 500) and a chain of moves and zooms, the square is always inside the photo
- [x] **Step 2:** they fail; **step 3:** implement; **step 4:** green
- [x] **Step 5: the failing tests of the page:** a photo with four colours, one in each corner: chosen, dragged and enlarged with the bar, what the server keeps has the expected colour in the middle, 256 × 256; one marked as turned by the camera stands upright; two fingers enlarge it; the arrows move it and plus and minus enlarge it; "Un'altra foto" takes another; a file that is no photo stays on the sheet and says "Questa foto non si apre. Provane un'altra."; the page opened by its address goes back to the person; back leaves everything as it was; without a network it says so and the photo stays there
- [x] **Step 6:** they fail; **step 7:** implement; **step 8:** green, with `every.ts`. Commit

### Task 6: The words around it, and the whole

**Files:** `src/store/download.ts`, `tests/app/data.test.ts`, `docs/plan.md`, `docs/stack.md`, `docs/develop.md`, `design/mockup/{app.ts,screens.py,mockup.figcraft}`, this plan.

- [x] **Step 1:** "Download everything" has `people/<id>.jpg`: the test first, then the code
- [x] **Step 2:** the documents say it: what is kept of a person, and that it is in the copy
- [x] **Step 3:** the mockup drawn again from the app, with the page of the picture: upright, on its side, computer, dark. Looked at, one by one
- [x] **Step 4:** the whole suite, types, `npx vite build` under 150 KB

## Left out

- A picture for a family, or one for each family of the same person.
- Drawings with other colours, or made by oneself.
- The picture in the messages on the phone's screen: they are about plants.

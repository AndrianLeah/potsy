# Step 4: every plant

> **For agentic workers:** use superpowers:executing-plans to carry this out task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** photograph the plants one after the other and find their names, search any plant by name, and read its care, with better first values for the prediction.

**Architecture:** the plants people really keep (about 195) are written by hand in the app, each value with its source, and are always on the phone. Every other species comes from Kew's list, cut into files of about 90 KB that are served with the app and fetched only while searching. A plant keeps its species and what Kew and EIVE say of it, so each phone works out care and prediction offline. The photo goes to Pl@ntNet through our server.

**Tech stack:** nothing new in the app. Python, already on this PC, turns the raw lists into the files of the app.

**Spec:** [../plan.md](../plan.md), [../stack.md](../stack.md) ("The catalogue"), [../research/catalogue.md](../research/catalogue.md), [../../design/mockup/](../../design/mockup/), [Pl@ntNet's API](https://my.plantnet.org/doc/api/identify)

## Global constraints

The "Rules for every step" of [../plan.md](../plan.md), all of them.

## What the main plan left open

| Question | Decision |
|---|---|
| Where are the values written? | `shared/common.ts`, one line a plant, read by phone and server. Their sources in `catalogue/sources.tsv`, one line a value: the app does not carry the addresses. A test checks that no value is without one |
| Where are the names? | `src/names/`, one file per language like `src/words/`. Other plants: Wikidata's names, fetched while searching |
| Is Kew's list in the repository? | Only what the app needs, compressed: `catalogue/species.txt.gz` and `catalogue/names.txt.gz`. The raw files (107 MB) stay out of Git; `catalogue/README.md` says how to fetch and redo them |
| How many files does the app serve? | About 250 parts in alphabetical order, cut between two genera; the app knows the first genus of each. The folder carries the mark of its content, so it can be kept for a year |
| From which letter does it search? | The common plants from the second, Kew's list from the third |
| Which value wins? | The species itself, then its genus if the values hold for all of it, then the type. EIVE (light, soil moisture) and Kew's climate correct the type. An annual from a temperate place bears no more cold than its type, unless EIVE says it is at home in cool fields: it is over before the frost. The plant page says which one it used |
| Who chooses the type? | The species fills it in, by rules on Kew's life form, climate, family and genus (`catalogue/make.py`). It can still be changed, unless the species has its own values |
| Days between waterings | Hardly ever published (see [drying.md](../research/drying.md)). The source says how dry the soil may get; the days follow from the type and that: ours |
| Below which degrees does it come inside? | The source's number. If there is only a hardiness zone: the lowest of that zone plus 11 °C, because roots in a pot are two zones less protected. If neither: Kew's climate |
| Months of feeding | Northern hemisphere; the other way round where the town is south of the equator |
| Pets | "Toxic" or "safe" only with a source that says so, never ASPCA or lists copied from it. A genus passes on "toxic", never "safe". All others: "unknown, keep it away" |
| When does a photo go to Pl@ntNet? | As soon as it is small, through our server, without position, date or names, only for someone signed in. Without a network, when it returns, also if the plants were added meanwhile |
| How sure must it be? | From 20% the name is proposed; below, "I do not know it". Its first three guesses are under "What plant is it?" in both cases |
| Two plants with the same name | "Basil" and "Basil 2", as for places |
| No key, limit of the day, service down | The photos stay, the names are searched or typed. One sentence says why |
| Plants already in the home | "What it is" in Edit: search, or let the photo tell |
| Tap water | Typed by an adult in French degrees, German degrees or mg/L, in Russian and Ukrainian also in their own unit (the usual one of the language first), kept in French degrees. Up to 15 soft, from 30 hard. Above 15 the plants that mind lime are listed |
| Credits | A screen in Settings, "Where the data comes from" |
| The owner found many screens heavy | Text one weight lighter and titles smaller; one filled button a screen; no coloured squares behind icons, no lines between things that are only read; the 15 types and the older checks open at a tap |

## Review focus

- The photo of a cup, or of a plant nobody knows: it must be possible to add it all the same, with its photo.
- The app closed while names are being found, or the network gone after the third of six photos: nothing is lost, and it goes on from there.
- A plant whose name has changed (`Sansevieria trifasciata`, `Rosmarinus officinalis`): found under the old name, by hand and from the photo.
- Accents, capitals, hyphens, `×`, and languages without spaces: "perche pas", "limón", "ろーずまりー" find what they should.
- An answer that comes after the text has changed, or after the plant was removed from the list: it must not touch another plant.
- A species name or guess that is not one: the server takes only what looks like a plant name.

---

### Task 1: The lists for every plant

**Files:** create `catalogue/make.py`, `catalogue/README.md`, `catalogue/species.txt.gz`, `catalogue/names.txt.gz`, `shared/species.ts`, `tests/shared/species.test.ts`; change `vite.config.ts`, `src/env.d.ts`, `public/_headers`

**Interfaces, produced:**
- `species.txt.gz`: one line a genus, `Genus<TAB>code<TAB>epithets<TAB>old names`; code = letter of the type + letter of the climate (`a`: an annual of warm summers); an epithet that differs from its genus is `epithet:code`, with EIVE `epithet:code654` (moisture, light, warmth, 0 to 9); a well-known one has `*` before; an old name is `epithet>epithet` or `epithet>Genus epithet`
- `names.txt.gz`: `lang<TAB>Genus epithet<TAB>name|name`, best known first
- `species.ts`: `interface Found { species: string; type: Plant["type"]; wild: string }`; `parse(text): Genus[]`; `resolve(genera, name): Found | undefined`; `starting(genera, text, most): Found[]`; `plain(text)`: small letters, no accents, no `×`
- The build writes `species/<mark>/<n>.txt` and `species/<mark>/names-<lang>.txt`, and defines `__SPECIES__ = { at: string; first: string[] }`; the service worker does not keep them

- [x] **Tests:** 40 known plants get the right type and climate (a cactus, a fern, an orchid, a palm, a climber, a bulb, a rubber plant that is a tree in the wild, a lemon, rosemary…); old names lead to the new one; `starting("hoya ke")` gives Hoya kerrii; a name with `×`, capitals and two spaces is found; every accepted species is there once; the parts are in order and none is above 200 KB.
- [x] Commit: `catalogue: almost every plant, from Kew's list`

### Task 2: The common plants

**Files:** create `shared/common.ts`, `catalogue/sources.tsv`, the 15 files in `src/names/`, `tests/shared/common.test.ts`

**Interfaces, produced:**
- `COMMON: Record<string, Common>`; `Common { type; kind; light: Light; shelter: number; feed: [from, to] | "little" | null; pets: "toxic" | "safe" | null; soft?: true; all?: true }`; `Light = "sun" | "part" | "bright" | "half" | "low"`
- `src/names/<lang>.ts`: `Record<Species, string>`, first the usual name, then the others after `|`

- [x] **Tests:** each species is an accepted name of Kew's list; each value has its line in `sources.tsv`, with an https address that is not ASPCA's nor Growli's; every language names every plant; no two plants share their usual name in a language.
- [x] Commit: `catalogue: the values and the names of the common plants`

### Task 3: Care, and better first values

**Files:** create `shared/care.ts`, `migrations/0008_species.sql`, `tests/shared/care.test.ts`; change `shared/base.ts`, `shared/types.ts`, `shared/sky.ts`, `server/sync.ts`, `server/clock.ts`, `src/store/today.ts`, `tests/server/sync.test.ts`

**Interfaces, produced:**
- `plant.species: string | null`, `plant.wild: string | null` (letter of the climate and the three numbers of EIVE, or part of it); `home.hardness: number | null` reaches the phones
- `careOf(plant): Care { level: "species" | "genus" | "type" | "family"; genus?: string; kind; days; from; shelter; light; feed; pets; soft }`; `baseOf` and `shelterOf` use it

- [x] **Tests:** basil has its own values; Hoya kerrii those of the hoyas and says so; "safe" does not pass to the genus; a species with nothing but Kew's climate starts from its type, with the cold limit of that climate; a wet meadow plant is asked about sooner than a dry one; without species everything is as in step 3; the frost warning uses the plant's own limit; the server refuses a species or `wild` that is not one; both reach the other phone.
- [x] Commit: `care: every plant starts from the closest values there are`

### Task 4: Search

**Files:** create `src/store/catalogue.ts`, `src/parts/Search.vue`, `src/parts/What.vue`, `tests/app/search.test.ts`; change `src/screens/Add.vue`, `Names.vue`, `PlantForm.vue`, `src/store/adding.ts`, `src/words/*`

**Interfaces, produced:**
- `find(text): Promise<Match[]>`, `near(text): Match[]` (common plants only, at once), `named(species): Promise<Match | undefined>`; `Match extends Found { name: string }`
- `Draft` also has `species`, `wild`, `guesses: Match[]`, `asked: boolean`
- `What.vue`: the sheet "What is it?": the guesses from the photo, the search, "Keep this name" for what was typed, the types

- [x] **Tests:** "mel" gives lemon balm, eggplant and pomegranate in Italian and their own in English; a tap adds it with its name, species and type; "hoya k" finds a plant that is not common (its second word alone does not: that would take the whole list); the old name finds the new one; offline the common ones are still found, and any name can be kept; an answer that comes late does not replace a newer one; the type can be chosen when nothing is found.
- [x] Commit: `add: search almost any plant by name`

### Task 5: Names from the photos

**Files:** create `server/recognise.ts`, `src/store/recognise.ts`, `tests/server/recognise.test.ts`, `tests/app/recognise.test.ts`; change `server/env.ts`, `server/index.ts`, `Names.vue`, `tests/app/house.ts`, `README.md`

**Interfaces, produced:**
- `POST /api/recognise` with `photo` (JPEG, at most 500 KB) and `lang`: `{ guesses: { species, score, name? }[] }`, at most 3; errors `no-names` (no key), `names-limit` (429), `other`
- `env.PLANTNET_KEY`, typed by the owner into Cloudflare

- [x] **Tests:** six photos give their names, each to its plant, in the language of the phone; the photo leaves without hidden data and the key never reaches the phone; below 20% and "no plant" say "I do not know it"; old names of Pl@ntNet lead to the new ones; no key, limit reached, service down or slow: names can be typed and the sentence says why; offline after two photos, the others are asked when the network is back; the app closed meanwhile goes on; a name chosen by hand is not replaced by a late answer; only for who is signed in.
- [x] Commit: `add: the names come from the photos`

### Task 6: Care on the plant page

**Files:** create `src/parts/Care.vue`, `tests/app/care.test.ts`; change `Plant.vue`, `Soil.vue`, `src/when.ts`, `src/words/*`

- [x] **Tests:** light, water, feed, cold, cats and dogs, in the words of the mockup; a rare plant says from which plants it starts and "Unknown, keep it away"; a plant without species asks what it is; months turn round south of the equator; "Why today" names the plant.
- [x] Commit: `plant: its care, and where the values come from`

### Task 7: Tap water and credits

**Files:** create `src/screens/Sources.vue`, `tests/server/water.test.ts`; change `Area.vue`, `Home.vue`, `Settings.vue`, `router.ts`, `server/weather.ts`, `tests/app/area.test.ts`

- [x] **Tests:** 32 French degrees is hard water and names the calathea and the orchid of the home; the same in German degrees and mg/L; only an adult changes it, and it can be cleared; letters or 900 are refused; the other phone sees it; every source is named with its licence and link.
- [x] Commit: `area: the tap water, and the plants that mind it`

### Task 8: Checks and pull request

- [x] Every new screen at 320 px in the 15 languages.
- [x] Measures: size of the app's code, of a search, of the build; time of a search on a slow phone.
- [ ] Pictures of every new screen and state, light, dark, German and Japanese, next to the mockup.
- [x] Independent review of the whole branch. Fix the real findings.
- [x] Update `docs/plan.md`, `docs/research/catalogue.md`, `README.md`.
- [ ] Pull request with the pictures and what was not tried on a real phone or with the real Pl@ntNet.

**Done when** six photos become six named plants, "hoya kerrii" can be found and its page says what its values rest on, and the owner has seen the pictures.

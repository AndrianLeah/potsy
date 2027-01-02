# Build plan

**Goal:** an app that tells a family which plants to check today, learns from the answers, works offline and costs nothing.

**Built from:** the approved [mockup](../design/mockup/mockup.figcraft), the approved [stack](stack.md) and the tested [prediction](prediction.md). This file holds only what those three leave open.

## The steps

Each step is one branch and one pull request. It ends with something to try on the phone, pictures of every screen it touched, and one question: may it be merged and put on the phones?

| | Step | At the end you can | Needed from the owner |
|---|---|---|---|
| 1 | **The phones** | Open an invitation link, enter with your name, connect a second device with a PIN, use the fingerprint on Android, get a reminder at a set time | The name; an OK for the private GitHub repository and the Cloudflare app; 10 minutes with each iPhone |
| 2 | **Plants and places** | Add balconies, rooms and plants with photos, also offline, and see them on another phone | Trying it with 3 or 4 real plants |
| 3 | **Today** | Answer with one tap, undo, see why a plant is due, get the daily reminder and the frost warning | A few days of real use |
| 4 | **Every plant** | Photograph the plants one after the other and find their names; search any plant; read its care | An OK for the plant lists; to have the names from photos, a free Pl@ntNet account and its key, typed into Cloudflare when Potsy goes online |
| 5 | **The family** | Invite the family, use the computer, choose the language, get a copy every night | A private repository for the copies and its key |
| | **First release: everyone installs it** | | |
| 6 | **Garden and holidays** | Keep crops, sowing and harvest; prepare a holiday; ask why the leaves are yellow | |
| 7 | **After a month** | See how often the app was right, and have it corrected | Honest complaints from three people |

Why this order: the iPhone facts nobody could confirm come first, because reminders depend on them. The copies come before the family, because from then on the data is real. The garden waits for the release: in January there is little to sow.

Each step is built in one session by one builder; a second pair of eyes reviews the whole branch at the end.

A step's detailed plan is written when the step starts, since each one teaches something. Written so far: [1-phones.md](plans/1-phones.md), [2-plants.md](plans/2-plants.md), [3-today.md](plans/3-today.md), [4-every-plant.md](plans/4-every-plant.md), [5-family.md](plans/5-family.md), [6-garden.md](plans/6-garden.md), [7-more-help.md](plans/7-more-help.md), [8-everyone.md](plans/8-everyone.md), [9-care-sources.md](plans/9-care-sources.md), and [10-families.md](plans/10-families.md) and [11-avatar.md](plans/11-avatar.md), which the owner asked for after step 6. Since then: [12-something-wrong.md](plans/12-something-wrong.md), [13-six-formats.md](plans/13-six-formats.md), [14-then-and-now.md](plans/14-then-and-now.md), [15-weather-hours.md](plans/15-weather-hours.md).

### Which screens belong to which step

| Step | Screens and states of the mockup |
|---|---|
| 1 | Sign in, also on Android, the invitation and what follows it on iPhone and Android, the reminders on the phones |
| 2 | Plants, a plant (without "Soil" and "Care"), add by name, where they are, Home, a place, first day, offline |
| 3 | Today and its five states, "Soil" and "Why today", unlike itself, limit reached, reminders off, area (town and weather), reminder time |
| 4 | Add from photos, names found, search, "Care", rare plant, tap water |
| 5 | Family, settings, the computer screens |
| 6 | Garden, holidays, something wrong |

## Rules for every step

- Free, and no payment card anywhere.
- No names, town, address, account name or key of the family in the repository, the tests or the messages. Tests use Elena, Bruno, Paolo and Milano.
- The owner types every key straight into Cloudflare, creates every account, and gives the OK for every download, merge and deploy.
- Commits and pull requests carry no assistant's name.
- One answer is one tap, visible within 100 ms and saved before its animation starts. It never waits for the network.
- Today opens in less than 1 second on an installed phone, offline too. The app's own code stays under 150 KB compressed.
- Colours, sizes, text styles, icons and components have the same names and values in the app and in the mockup, which is drawn from the app (`design/mockup/app.ts`) and refreshed at the end of a step. No tap target under 44 px. Text contrast at least 4.5.
- Distances are only 4, 8, 12, 16 and 24, by their names. Between two things of a screen: none between a title and its line, 8 after what goes back, 12 between things alike, 24 before a new part. Sizes are multiples of 4, and there is one corner. The tests refuse anything else.
- A phone on its side (lower than 500 px): from 640 px of width the bar stands at the left, from 720 px the page has two halves (`half` in the screens), or stands as its kind says (below). `tests/app/wide.test.ts` checks it.
- A tablet, either way up, and a computer (720 × 500 px or more, the same sizes in `src/wide.ts` and `src/style.css`): the menu is a bar at the top. From 820 px it also holds the name of the open family; below, the name is above the title, as on a phone. The page is up to 1440 px wide, and its title and the arrow back stand at the left margin. Plants and places are a grid of photos, 3, 4, 5 or 6 in a line (`full`, `cards`, `groups`, `rows`); a plant has its photo beside its name, its answers and its soil. Every other page is of one kind, a class of `src/style.css`: `sections` (many small groups, in columns), `list` (rows side by side), `split` (two things to do), `aside` (what is asked beside its title), `beside` (a photo and what is asked of it). One without a kind is one column of 560 px at the left; only the ways in stand in the middle. What can be done with a row stands beside its words. `tests/app/computer.test.ts` and `tests/app/six.test.ts` check it in the six formats (390 × 844, 844 × 390, 820 × 1180, 1180 × 820, 1440 × 900, 1080 × 1920), and the language test checks every screen on the narrowest of them.
- Animations: under 0.7 s, once, only after a tap, except the warnings of Today: each once, never in the way of a tap, and those that cover the page end with Ok; only what is being waited for moves until it is there (`Looking`, on a photo in which the app looks for the plant). None with reduced motion or when turned off in the settings.
- What a plant is called and which plant it is are two things. Care, water, feed and all other advice follow `species` and `type`, never `name`; renaming changes only the name. The name of a common plant may hint at the species while nobody has said it, and its photo is asked all the same.
- Every sentence exists in all 15 languages in the same change: it, en, es, pt-BR, fr, de, nl, pl, tr, ru, uk, ja, ko, zh-Hans, zh-Hant, the same as the owner's TV apps. The device's language by default, English if it is none of them, and one choice per device in Settings. The build stops if one is missing.
- Every care value has a source and our own words. What nobody has written is never shown as fine: no source for pets means "unknown", never "safe", and the same goes for water. No doses, no remedies, never "edible".
- Tests run with at most 2 workers, one heavy job at a time.

## Decisions the code depends on

### One installation, one or more families

The first person makes the first family with a setup code that only the owner knows. After that an account comes only from an invitation: otherwise a stranger could use the free plan. Whoever has an account can be in several families, sees only those, and can make another one ([10-families.md](plans/10-families.md)).

- **On the server** every row of a family carries its `home`, and every request says which one it is about (`x-home`; without it, the first). `server/auth.ts` decides whether that person is in it. A test listens to every statement and refuses one that names a table with a `home` without saying which; what rightly looks at all of them says why, with `every("…")`.
- **Who may hold a device.** A PIN opens the whole account, and whoever made it may have kept the device. So every session, PIN and finger says who else may hold it (`by`, a list), and none opens a family in which one of them is not an adult. `server/doors.ts` closes those that would when someone comes into a family or goes out of one; the device that asks stays. A PIN made there for someone else opens no more than that device does, and nobody leaves, or brings someone along, if that shuts the others out. A door is opened in the same step in which what lets in is checked. `tests/server/walk.test.ts` lets people do all of it in any order and looks after every step.
- **On the phone** each family has its own copy, and one is open at a time: `src/store/open.ts` knows which. Someone with one family never reads the word.
- **The picture of a person** is their account's, one for all their families: `person.picture` is the name of a drawing (`shared/drawings.ts`), the id of a photo in `portrait`, or nothing for the first letter of the name. Each one changes only their own, and `server/picture.ts` does all that follows in the same step: the photo of before goes, from the copy too, and every family of theirs hears of it. Whoever is out of a family shows there only the letter ([11-avatar.md](plans/11-avatar.md)).
- **One more drawing** is its name in `shared/drawings.ts`, its shapes in `src/parts/drawings.ts` and what it is called in every language; the compiler asks for all three.
- **A new table of a family** needs a `home` column and a line in `forget` of `server/leave.ts`; the tests say so if either is missing.
- **A deleted family** waits a week in the bin, where its adults can take it back; a young person's phone only hears that it is closed, and keeps its copy. Then its rows, its photos and whoever was only in it go, and the copy starts again without them.

### Folders

| Folder | Holds |
|---|---|
| `src/screens/` | One file per screen of the mockup |
| `src/parts/` | One file per component of the mockup: `Row`, `Button`, `Link`, `Choice`, `Switch`, `Fact`, `Group`, `Field`, `Tile`, `Photo`, `Day`, `Pot`, `TabBar` |
| `src/store/` | The phone's copy, the answers still to send, the exchange with the server |
| `src/storm/` | What is drawn over Today for a warning, loaded when one is due |
| `src/words/` | One file per language: same keys, checked by the compiler |
| `shared/` | What phone and server both use: `types.ts`, `common.ts` (the plants people keep, with their values), `care.ts` (what any plant needs, from the closest values there are), `base.ts` (when to check it first), `water.ts` (how to water it), `feed.ts` (what to feed it with, and when), `repot.ts` (when its pot is too small), `light.ts` (which place gives it the right light), `jobs.ts` (what there is to do through the year), `species.ts` (Kew's list as the app reads it), `predict.ts` (one pot), `sky.ts` (what a day of weather does to it), `pot.ts` (a plant from its answers), `day.ts` (the days at home), `hours.ts` (the weather hour by hour), `warnings.ts` (what it asks for now), `notices.ts` (all that Today warns of, and which first), `langs.ts` |
| `server/` | The Worker: one file per job (`auth`, `doors` (who may hold a device, a PIN or a finger, and when it closes), `families` (which family is meant), `count` (the number each change gets), `sync`, `photos`, `push`, `weather`, `recognise`, `family`, `invite`, `leave`, `bin`, `copy`, `restore`, `clock` for what happens every half hour) |
| `catalogue/` | Our values with their sources, and the script that turns Kew's list into small files |
| `migrations/`, `migrations-photos/` | The two databases, one numbered file per change |

### Data

Ids are made on the phone (`crypto.randomUUID()`), so everything can be created offline. Every shared row carries `rev`, a counter that grows at each change, and `home`, the family it belongs to.

| Table | Fields besides `id` and `rev` |
|---|---|
| `home` (one row for each family; to the phone its id is always `home`) | name, removed (the moment the family went to the bin), town, lat, lon, tz, hardness, frost_last, frost_late, frost_first (days of the year, 0 where it hardly ever freezes), away_from, away_to, copied (when the last whole copy ended), photos (how full their database is, in hundredths), looked (the day someone last looked for insects), have (what there is for the plants, `feed.green soil.cactus`), hours (the weather hour by hour, as text) |
| `member` | name, role, lang, remind, remind_at, cold, removed |
| `place` | name, kind, faces, sun, winter, rain, soil, position, removed |
| `plant` | name (the family's own), species (the scientific name; only a genus, "Hoya", or a family, "Asteraceae", where no more is known), wild (where it grows wild), type, place, near (how far from the window of its room), pot, amount, photo, ask, still, ended (the moment a crop was over), removed (the moment it went to the bin; 1 with no name is gone for good) |
| `answer` | plant, member, kind, at, note (of a trouble the signs, the answers and last what it was taken for; of `better`, `same` and `cured` which trouble it is about, and of `cured` also the step; of a new pot, the size before and after), undone |
| `weather` | day, et0, rain, radiation, tmin, tmax |

| Field | Allowed values |
|---|---|
| `member.role` | adult, young |
| `place.kind` | room, balcony, garden |
| `plant.pot` | small, medium, large, bed, ground |
| `plant.type` | one of 15 in `shared/care.ts`; the species fills it in, or a person picks it |
| `answer.kind` | watered, moist, all (all watered), repotted, fed, sown, planted, harvested, trouble (something is wrong), better, same (as before), cured (a step of a cure), seen (a plant brought in from the cold, or with a note another warning that was seen to: `hail`, `wind`, `snow`…), fits (the pot is still large enough), pruned, cleaned (its leaves), photo (with the id of the photo) |

A crop's stage is counted from its `sown` or `planted` answer. Answers are only added or marked undone, never changed: that is what makes the history and the learning safe. A photo taken away is the one answer that cannot come back: its bytes are deleted, also from the copy.

Not shared with the phones: `person` (an account: name, language and picture, the same in all their families; the picture travels with each `member`), `portrait` (the photo of whoever has one: 256 dots wide, at most 40 KB, `copied` once it is on GitHub), `session`, `pin`, `passkey` and `push`, which are a person's; `invite`, `warning` (what was already announced) and `told` (what each device was told), which are a family's; `owed` (what of the copy is still to be written). Photos have their own database, `photo(id, plant, at, member, small, full, copied, listed)`: shrunk on the phone to 1280 px, at most 200 KB, and 240 px for the lists, with hidden position and date removed.

### Exchange between phone and server

`POST /api/sync` takes `{ since: number, changes: { table, id, set, add? }[] }` and gives `{ rev, rows }`: every row changed after `since`. `add` creates a row and never touches one that exists. A change carries only the fields that changed, so two people editing different things about a plant both win; on the same field, the last to arrive wins. Sending the same change twice does no harm. A `young` member cannot set `removed`, nor touch `home` and `member`.

The phone sends after each answer, when it opens and when the network returns. iPhones have no way to do it in the background. Safari may also delete a site's local copy after 7 days without a visit: the app then downloads it again, and the sign-in stays because it is a cookie set by the server. Once installed, the app asks the phone to keep it. On the phone the old answers lie together in packs: three years of them open in 0.1 s instead of 0.6. While the app is open iPhones can also lose the connection to the local copy, or not answer: the app goes on from memory, writes what is missing as soon as it can, and says to keep it open if there is no network either. A copy that cannot be read is never taken for an empty one.

### Prediction

- **Computed on the phone, by replaying the answers.** Same answers and same weather give the same result on every phone, so there is no learned state to share or to lose.
- **`plant.ask` is a number of typical days since the last water, not a date**, and `plant.still` the same number while "still moist" is the last answer. The server adds up the weather of the days gone by and compares, which costs almost nothing. The reminder follows a sudden hot spell even if nobody opened the app.
- Two waterings of the same plant within 12 hours teach once, and the days count from the second.
- "Likely dry" when the chance is 80% or more, "maybe dry" below that.

### Reminders

One scheduled run every 30 minutes goes through the families one by one, each in its own time zone and with its own message; one that fails does not stop the others, and every run begins with another one, also from one day to the next at the same time. At each member's time, a half hour up to 23:30 because the day ends there, it sends one message, only if something is due. From 15:00, when there is still time to act, it warns of frost and wind in the next 24 hours and of heat tomorrow; of hail from 8:00, for the next 12 hours. Nothing leaves from 23:00 to 8:00. Each once for a whole spell, one message in a run, the gravest first; of the cold, only for the plants whose own limit is passed. On Android the message has "All watered" and "Later" (2 hours, at most until 23:30, and not at all between midnight and 5); iPhones cannot show buttons. The phone renews its registration each time the app opens, because iPhones sometimes lose it.

### Copies

Every night, in the same scheduled run: `home.json`, one `answers/2027-04.json` per month, the new photos and `people/<id>.jpg`, the pictures of people: 5 months and 3 photos per run until none is left. It is one copy of all families. A plant or a family that is gone for good goes from there too, with the older versions. `npm run restore -- <folder>` loads them into an empty database, and a test does it at every check.

## Where it is most likely to go wrong

Five cases the drawings do not show. Each has a test in the step that owns it.

| Case | What must happen | Step |
|---|---|---|
| Two people water the same plant, one of them offline until the evening | One watering counts, nobody's answer disappears, the next date is the same on both phones | 3 |
| A phone comes back after three weeks without network | Its answers take their place in time, the dates are computed again, nothing is asked twice | 2 |
| A phone's clock is wrong, or an answer is "in the future" | The server never accepts a time later than its own; the learning ignores impossible intervals | 3 |
| The clocks change in March and October | One reminder that day: not zero, not two | 1 |
| A plant is removed on one phone while another answers about it | It stays in the bin, and the answer with it. Once it is gone for good, what still arrives leaves nothing | 2 |

## Checks at the end of each step

1. `npm run check`: types, tests of the shared code, tests of the server on Cloudflare's own engine, then the app driven in Chrome at 390 px, 320 px, tablet and computer width.
2. Pictures of every touched screen next to the mockup: light, dark, and a language with long words and one with other letters (German, Japanese).
3. An independent review of the whole branch, and its real findings fixed.
4. The measures in the rules above: size, opening time, server time per request.
5. On a real phone, by the owner. What was not tried there is written in the pull request.

## Downloads to approve

| What | Size | When | Goes in the app? |
|---|---|---|---|
| Development tools from npm: Vite, TypeScript, Vitest, Wrangler with Cloudflare's local engine, Playwright without its browsers (Chrome is already here) | roughly 300 MB on this PC | step 1 | no |
| Vue, Vue Router, idb, SimpleWebAuthn, webcrypto-web-push, fflate, Workbox | a few MB | steps 1 to 5 | yes, under 150 KB |
| Kew's plant list | 88 MB | step 4 | only our small extract |
| EIVE, the European plant values | 19 MB | step 4 | only our small extract |
| Common names in the 15 languages, from Wikidata | 28 MB | step 4 | only our small extract |

Google Sans Flex is already on this PC and has an open licence (OFL 1.1), so the app can carry a small extract of it.

## Left out on purpose

An Android app outside the browser, a domain of our own, recognising diseases from photos, sensors. Each can be added later without redoing what is here.

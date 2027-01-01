# More help: repotting, light, jobs of the month, pests, photos, shopping

> **For agentic workers:** use superpowers:executing-plans to carry this out task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** six things the app can say by itself from what it already knows: when a pot is too small, where a plant gets the right light, what there is to do this month, when to look for insects, how a plant has changed, and what to buy for all of them. The owner asked for all six on 2026-12-27, in this order.

**Architecture:** worked out on the phone from the answers, like the rest, and offline. The rules are in `shared/`, one file each, with nothing of the screens in them. The server only learns the new kinds of answer, two fields of the home, and that a photo is an answer too.

**Tech stack:** nothing new.

**Spec:** [../plan.md](../plan.md), [../research/year.md](../research/year.md)

## Global constraints

The "Rules for every step" of [../plan.md](../plan.md), all of them. Above all: one tap to note a thing, and no screen gets heavy.

## What was left open

| Question | Decision |
|---|---|
| Where does all this go? | One new screen, "This month", from Home; Today has one row that leads there, for ten days after something new is on it. The page of a plant has one row more, "Through the year", and one for its photos |
| When is a pot too small? | When it dries much sooner than it used to (the app knows that already), or after the years its source gives, 3 where there is none. Always in spring; a pot that dries sooner also in summer, and that stays noted until someone looks at it or it dries as before. Of a pot nobody has written about, the roots are looked at in the first spring |
| And if the pot still fits? | "It still fits" is an answer too: nothing more until next spring |
| Does a larger pot change the prediction? | Yes. "Repotted" asks the new size, with one size larger already chosen, and the answer keeps the size before and after, so what was learnt in the small pot is read against the small one |
| Which plants never? | What grows in the ground or in a raised bed, and vegetables |
| How much light has a place? | Outside, its hours of sun; a room, its hours or else the side its window faces, turned round in the south of the world |
| What does the app say about it? | Only when a plant has clearly too little or too much, and which place of the home is better. All the places with their verdict are one tap further |
| May it send a plant outside? | Only when it bears the cold, or from May to September with no night ahead that is too cold for it |
| Pruning and cuttings? | Only for plants whose page gives a time of the year, or their genus. Nothing for the others |
| Cleaning the leaves? | Once a month, large smooth leaves in rooms, one tap for all |
| Looking for insects? | Every 14 days, all plants, one tap: the day is one field of the home, `looked`, which young people may write too. "Found some" asks on which one and opens its help |
| What is a photo? | An answer whose id is the photo's: so the list of photos is on every phone, also offline. The newest is the one in the lists |
| And those replaced before today? | They are still kept, though no screen showed them. The server gives each one its answer, once |
| Who removes a photo? | An adult, or whoever took it. It is gone for good, also from the backup |
| How much space? | 20 plants, one photo a month, 220 KB each at most: 53 MB a year of the free 500 |
| The shopping list? | The feeds and soils needed in the next 30 days, overdue ones included, with when and for which plants. Counted from today, not to the end of the month: a plant knows no first of the month (until 2027-01-01 those of the year to come: the owner found things on it that the month did not need). "I have it" takes a thing off for everyone, "It is finished" puts it back: `have`, the other field of the home. It is one text: of two phones that write it before they hear of each other, the last one counts, and a thing is ticked again |
| Reminders? | None new: the phone rings only for water, frost and heat |

## Review focus

- The southern half of the world, and windows over the end of the year (November to January).
- A plant without species, type, place or answers; a place without sun and side.
- A photo taken offline, removed before it was sent, or whose plant is in the bin.
- A phone of before: it replaces a photo without writing an answer.
- "Undo" of a repotting: the size of the pot goes back too.

## Tasks

Each one: tests that fail first, the rule in `shared/`, the screen, the words in 15 languages, a commit.

- [x] **1. Repotting.** `shared/repot.ts`: `repotting(plant, answers, past, lat, dayOf, today) → { day, why: "dries" | "time" | "unknown" } | undefined`; `sooner(past)` in `shared/predict.ts`; `season(months, lat, from, today)` in `shared/care.ts`; `replay` reads the pot of then; `src/store/{done,repot}.ts`, `src/parts/Repot.vue`. Kind of answer: `fits`
- [x] **2. Best spot.** `shared/light.ts`: `shineOf(place, lat)`, `fit(light, shine)`, `mayStand(plant, place, lat, month, cold, indoors)`; `src/store/light.ts`; `src/parts/Spots.vue`
- [x] **3. Jobs of the month.** `shared/jobs.ts` with its lines in `catalogue/sources.tsv`, `turnOf(...)` for when it is time again; `src/store/month.ts`; `src/screens/{Month,Year}.vue`. Kinds: `pruned`, `cleaned`
- [x] **4. Quick pest check.** `src/store/round.ts`, `src/parts/Round.vue` on Today and in "This month"; `home.looked`, `migrations/0013_jobs.sql`
- [x] **5. Growth photos.** `src/screens/Growth.vue`, `src/store/growth.ts`; `server/photos.ts`, `server/bin.ts`, `server/copy.ts`; `migrations-photos/0002_listed.sql`. Kind: `photo`
- [x] **6. Shopping list.** `src/screens/Shopping.vue`, `src/store/shopping.ts`; `home.have`
- [x] **7. Review** of the whole branch by a fresh pair of eyes, fixes, every test. What it changed: which photo is removed while they follow each other; no gloves, water or sun where they are wrong; a job that could not be ticked off; pots called small while the app was still learning them.

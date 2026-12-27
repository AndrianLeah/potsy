# More help: repotting, light, jobs of the month, pests, photos, shopping

> **For agentic workers:** use superpowers:executing-plans to carry this out task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** six things the app can say by itself from what it already knows: when a pot is too small, where a plant gets the right light, what there is to do this month, when to look for insects, how a plant has changed, and what to buy for all of them. The owner asked for all six on 2026-12-27, in this order.

**Architecture:** worked out on the phone from the answers, like the rest, and offline. The rules are in `shared/`, one file each, with nothing of the screens in them. The server only learns the new kinds of answer, one field of the home, and that a photo is an answer too.

**Tech stack:** nothing new.

**Spec:** [../plan.md](../plan.md), [../research/year.md](../research/year.md)

## Global constraints

The "Rules for every step" of [../plan.md](../plan.md), all of them. Above all: one tap to note a thing, and no screen gets heavy.

## What was left open

| Question | Decision |
|---|---|
| Where does all this go? | One new screen, "This month", from Home; Today has one row that leads there, for ten days after something new is on it. The page of a plant has one row more, "Through the year", and one for its photos |
| When is a pot too small? | When it dries much sooner than it used to (the app knows that already), or after the years its source gives, 3 where there is none. Always in spring; a pot that dries sooner also in summer. Of a pot nobody has written about, the roots are looked at in the first spring |
| And if the pot still fits? | "It still fits" is an answer too: nothing more until next spring |
| Does a larger pot change the prediction? | Yes. The answer keeps the size before and after, so what was learnt in the small pot is read against the small one |
| Which plants never? | What grows in the ground or in a raised bed, and vegetables |
| How much light has a place? | Outside, its hours of sun; a room, its hours or else the side its window faces, turned round in the south of the world |
| What does the app say about it? | Only when a plant has clearly too little or too much, and which place of the home is better. All the places with their verdict are one tap further |
| May it send a plant outside? | Only when it bears the cold, or from May to September with no night ahead that is too cold for it |
| Pruning and cuttings? | Only for plants whose page gives a time of the year, or their genus. Nothing for the others |
| Cleaning the leaves? | Once a month, large smooth leaves in rooms, one tap for all |
| Looking for insects? | Every 14 days, all plants, one tap. "Found some" asks on which one and opens its help |
| What is a photo? | An answer whose id is the photo's: so the list of photos is on every phone, also offline. The newest is the one in the lists |
| And those replaced before today? | They are still kept, though no screen showed them. The server gives each one its answer, once |
| Who removes a photo? | An adult, or whoever took it. It is gone for good, also from the backup |
| How much space? | 20 plants, one photo a month, 220 KB each at most: 53 MB a year of the free 500 |
| The shopping list? | The feeds and soils for the year to come, with when and for which plants. "I have it" takes a thing off for everyone, "It is finished" puts it back |
| Reminders? | None new: the phone rings only for water, frost and heat |

## Review focus

- The southern half of the world, and windows over the end of the year (November to January).
- A plant without species, type, place or answers; a place without sun and side.
- A photo taken offline, removed before it was sent, or whose plant is in the bin.
- A phone of before: it replaces a photo without writing an answer.
- "Undo" of a repotting: the size of the pot goes back too.

## Tasks

Each one: tests that fail first, the rule in `shared/`, the screen, the words in 15 languages, a commit.

- [ ] **1. Repotting.** `shared/repot.ts`: `repotting(plant, answers, past, lat, dayOf, today) → { day, why: "dries" | "time" | "unknown" } | undefined`; `season(months, lat, from, today)` in `shared/care.ts`; `replay` reads the pot of then; `src/parts/{Repot,PotAsk}.vue`. Kind of answer: `fits`
- [ ] **2. Best spot.** `shared/light.ts`: `shineOf(place, lat)`, `fit(light, shine) → { score: 0 | 1 | 2 | 3, much? }`; `src/store/light.ts`: `spots(plant)`, `better(plant)`; `src/parts/Spots.vue`
- [ ] **3. Jobs of the month.** `shared/jobs.ts` with its lines in `catalogue/sources.tsv`; `src/store/month.ts`; `src/screens/{Month,Year}.vue`. Kinds: `pruned`, `cleaned`
- [ ] **4. Quick pest check.** `src/parts/Round.vue` on Today and in "This month". Kind: `checked`
- [ ] **5. Growth photos.** `src/screens/Growth.vue`; `server/photos.ts`, `server/bin.ts`; `migrations-photos/0003_listed.sql`. Kind: `photo`
- [ ] **6. Shopping list.** `src/screens/Shopping.vue`, `src/store/shopping.ts`; `home.have`; `migrations/0013_have.sql`
- [ ] **7. Review** of the whole branch by a fresh pair of eyes, fixes, every test.

# "Something wrong?", from signs to a cure

> **For agentic workers:** use superpowers:executing-plans to carry this out task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** whoever sees something on a plant ticks all they see, answers two or three questions that decide something, reads the likeliest causes with why and how to be sure, and follows a cure in steps that comes back by itself on Today.

**Architecture:** two sets of rules, both worked out on the phone. `shared/trouble.ts` is small and always there: the open cases of a plant, read from its answers, and the next step of each cure. `shared/diagnose.ts` holds the signs, the questions and the weights of the causes; it, its words and its screens are loaded apart, when the app has nothing else to do, so that the app opens as fast as before. Nothing new is stored but longer notes and one more kind of answer, `cured`.

**Tech stack:** nothing new.

**Mockup:** approved by the owner on 2027-01-01 from seven pictures. Task 7 draws it from the app into [../../design/mockup/mockup.figcraft](../../design/mockup/mockup.figcraft).

**Facts:** [../research/trouble.md](../research/trouble.md) (house plants) and [../research/garden-trouble.md](../research/garden-trouble.md) (vegetables, herbs, roses, shrubs).

**Status:** being built on the branch `something-wrong`.

## Global constraints

The "Rules for every step" of [../plan.md](../plan.md), all of them. Those that count most here:

- Every sentence in all 15 languages in the same change, no words cut, no target under 44 px.
- Distances 4, 8, 12, 16, 24; one corner of 12; sizes in multiples of four. Upright, on its side, tablet, computer, dark.
- Under 150 KB of compressed code when it opens (142 KB before this); everything works without a network, except recognising a photo.
- Every cause and every step has a source of a university, the RHS or an official office, in our own words. No product, no dose, never "edible". What is ours is marked as ours.
- Where nobody knows, the app says so.

## Decided by the owner

| Question | Decision |
|---|---|
| How are the signs shown? | Chips, grouped by the part of the plant; as many as one sees |
| How are the causes shown? | On a phone the likeliest is open and the others are one line each until tapped; on a computer side by side |
| Which plants? | House plants, and tomatoes, basil, courgettes, roses, the vegetables and the garden |
| Recognition from a photo | Also if Pl@ntNet calls it beta; one more clue, never in place of the questions; it leaves only when someone taps "Recognise" |

## Decided here, to be corrected if wrong

| Question | Decision | Why |
|---|---|---|
| When is a question asked? | Only if one of its answers would put another cause first. Two at most, a third only if the first two causes are still close | A question that changes nothing is a tap for nothing |
| More than one trouble at once? | Yes, one case for each cause | A plant in treatment for mites can still get yellow leaves |
| Which steps come to Today? | One for each case: the next with a day of its own, or one that is repeated. What is done once, on the first day, does not come back | Nobody wants to be chased for having taken off a leaf |
| How long between two washes? | A week, four times; the app says that it is an estimate | The sources say 4 to 6 weeks of sprays, and nothing of water alone |
| When does it ask whether it is better? | After two weeks as before; after the last of the four times; three weeks after a move | The three weeks are of Clemson, the rest is ours |
| "Worse" | On to the next cause like "the same", and first a line: keep it apart and look at the roots | That is what the sources ask of a plant that declines |
| The Japanese beetle | Only for homes in Europe, where it is under official control; the link goes to the list of national offices of EPPO, and in Italian to the regional services | Elsewhere it is an old pest, or at home |
| How many questions are left? | "Question 1, at most 3": what comes next depends on the answer. The last one says "3 of 3" | "1 of 2" would be untrue half of the time |
| When is an old case forgotten? | After 60 days, everywhere. What did not help is not proposed again for 120 | Nobody remembers by then, and the season is another |
| "It does not spread" | Said only of water, light, air and pot. Of the rest nothing is said, unless the plants close by are to be looked at | No source says it of a mould or a rot |
| Plants to treat in Today's count | Not in "2 plants to check": their row is right below | The count is of pots to touch |
| Two answers beside a question on Today | They go below it unless they are short | Beside them a name was left with one word a line |
| Nothing wrong | An old leaf, rolled leaves of tomatoes, silver blotches of courgettes: "It is fine", and no case | A cure for what is normal does harm |
| Steps for that plant | Each step says for which plants and places it is: no cutting of an orchid, no window for what stands outside, the stems of a potato and not its fruit | The first review found cures that would have harmed the plant |
| It did not help, and is plainly still there | "Not over yet": the same cure can begin again, with when to give up. Said twice, it is not that | Webs are mites also the second time |
| Steps that feed, water or repot | They count as such in the rest of the app, and are taken back together | Otherwise the app would ask for the same thing again the next day |
| The page cannot be opened | Once more with a new version, then the plant's page, which says so | A blank page says nothing |

## Notes and answers

| Answer | Note | Before |
|---|---|---|
| `trouble` | signs, answers, and last the cause: `yellow.fall.gnats.wetsoil.wet`. At most 16 words | `yellow.all.wet`: still read, `OLD` says what its words are today |
| `better`, `same` | the cause it is about: `wet` | none: then it is about the last one |
| `cured` (new) | the cause and the step: `mites.rinse` | |

The cause stays last: the feed (`shared/feed.ts`, for the phone and the server) reads it there. A phone with the version before takes a note it does not know as if nothing had been said.

## Files

| File | What it does |
|---|---|
| `shared/trouble.ts` | `CAUSES`, notes, open cases, what did not help, what it changes in the watering, the steps of each cure and the next one |
| `shared/tags.ts` | What a plant is and where it stands, in words that signs, causes and steps can ask for |
| `shared/diagnose.ts` | Which signs fit a plant, which question comes next, which causes are likely and why |
| `src/words/trouble/*.ts` | Its words, a file for each language, loaded apart |
| `src/store/trouble.ts` | The open cases of the home, for Today and the plant's page |
| `src/store/diagnose.ts` | What the app knows of a plant, put into words |
| `src/screens/Trouble.vue` | Which of the parts below is shown, and the way back |
| `src/parts/trouble/{Signs,Question,Causes,Cause,Cure,Better}.vue` | One for each screen of the mockup |
| `docs/research/garden-trouble.md` | The facts about the garden, each with its page |

## Review focus

What no line above says, and is most likely to happen. Each has its test in the task named.

1. Someone ticks everything, or things that do not go together: the note stays within what the server takes, and there is an answer or an honest "I don't know" (1).
2. A case opened by a phone of the version before, or with words of a later one: it is read, or passed over, never a broken page (1).
3. The step of a cure is done twice on two phones on the same day, or a week is missed: the count does not run ahead, and the next step is a week after the last one done (1).
4. Two cases open at once: "better" closes the right one (1, 4).
5. The page is opened for the first time without a network, or just after a new version came: it opens (2).

---

### Task 1: The rules

**Files:** change `shared/trouble.ts`, `shared/types.ts` (`ANSWERS`), `server/sync.ts` (the length of a note). Create `shared/diagnose.ts`, `tests/shared/diagnose.test.ts`. Change `tests/shared/trouble.test.ts`, `tests/server/garden.test.ts`.

**Produces:**

```ts
// trouble.ts
export const SIGNS: Record<Part, readonly Sign[]>; export const CAUSES: readonly Cause[]
export interface Told { id: string; seen: Sign[]; said: string[]; cause: Cause; at: number }
export interface Case extends Told { /** When each step was done. */ done: Partial<Record<StepKey, { id: string; at: number }[]>> }
export function toldOf(a): Told | undefined; export function noteOf(seen, said, cause): string; export function stepNote(cause, step): string
/** Those nobody has said are over, the last one first. */
export function cases(answers): Case[]; export function ruled(answers, seen): Cause[]; export function leans(answers): -1 | 0 | 1
export const CURES: Record<Cause, { steps: Step[]; quit?: Quit; fast?: true; fine?: true; report?: true; ask?: number }>
export function stepsOf(cause, potted): readonly Step[]; export function nextOf(is, potted, dayOf): { step: Step; day: number; nth: number } | undefined
export function timesOf(is, step, dayOf): number; export function askOn(is, potted, dayOf): number
// diagnose.ts
export function tagsOf(plant, place, tz): Set<string>; export function signsFor(tags): [Part, Sign[]][]; export function signsOf(...): Signs // as before, with `rainy`
export interface Known { tags: ReadonlySet<string>; signs: Signs; not: readonly Cause[] }
export interface Guess { cause: Cause; much: number; seen: Sign[]; said: Said[]; clue?: Clue }
export function causes(seen, said, known: Known): { first: Guess | undefined; others: Guess[]; beside: Guess[] }
export function nextQuestion(seen, said, known): { ask: Ask; answers: Said[]; nth: number; of: number } | undefined
```

- [x] **Step 1: the failing tests.** What the old ones said of each cause stays true in the new words; and:
  - "three signs of the mockup: yellow, falling, gnats": first asked about the soil, then about the roots; wet soil and firm roots → `wet` first, `gnats` beside it
  - "every sign of every kind of plant leads to a cause", for 15 plants; "every cause can come first for some plant", so that none is dead
  - "no question that decides nothing": for every question asked along every path, two of its answers put different causes first
  - "never more than three questions", on every path of every sign, and of all the signs at once
  - "only causes of that plant": no blight on a monstera, no radiator on a balcony, no beetle to report outside Europe
  - review focus 1 to 4; an old note of each kind is still read
- [x] **Step 2:** they fail. **Step 3:** implement. **Step 4:** `npx vitest run --project shared --project server` is green. Commit

### Task 2: The words, loaded apart

**Files:** create `src/words/trouble/{15 languages}.ts`, `tests/shared/trouble-words.test.ts`. Change `src/words/*.ts`, `src/words/index.ts`, `src/router.ts`, `src/main.ts`.

**Produces:** `type TroubleWords`; `loadTrouble(): Promise<TroubleWords>`; `troubleWords: ShallowRef<TroubleWords | undefined>`.

- [x] **Step 1: the failing tests:** each language has every sentence, none empty, none left in Italian or English; every cause, step, sign, question and answer of the rules has its words, and there are no others; no word of the app's own rules (`dose`, product) in Italian and English
- [x] **Step 2:** they fail. **Step 3:** write them. The page and its words are asked for when the app is idle; if one is missing after a new version, the page opens by loading the app again, once. **Step 4:** green; `npx vite build`: what loads at the opening stays under 150 KB. Commit

### Task 3: Signs, questions, causes

**Files:** create `src/parts/trouble/{Signs,Question,Causes,Cause}.vue`, `src/store/diagnose.ts`. Change `src/screens/Trouble.vue`, `src/parts/Round.vue`, `tests/app/trouble.test.ts`, `tests/app/every.ts`.

- [x] **Step 1: the failing tests:** the way of the mockup from the plant's page to the cure; back is one step at a time and keeps what was ticked; "None of these" goes to others and then to "I don't know"; the others open with a tap; on a computer the three stand side by side; tomatoes have their own signs; nothing is written before "Start the cure"; without a network it works
- [x] **Step 2:** they fail. **Step 3:** implement. **Step 4:** green. Commit

### Task 4: The cure, Today, the plant's page, better or not

**Files:** create `src/parts/trouble/{Cure,Better}.vue`, `src/parts/Cures.vue`. Change `src/store/trouble.ts`, `src/screens/{Today,Plant}.vue`, `tests/app/trouble.test.ts`.

- [x] **Step 1: the failing tests:** a step is done with one tap and taken back with another; a week later Today has "rinse the leaves, 2nd time of 4"; two cases on the plant's page, and "better" closes the right one; "the same" goes on with the next cause without asking again what was seen; "It was not this" too; an old note opens
- [x] **Step 2:** they fail. **Step 3:** implement. **Step 4:** green. Commit

### Task 5: The documents

- [x] `docs/research/trouble.md` and `garden-trouble.md` with every cause, its page and what is ours; `docs/research/README.md`, `docs/plan.md`, `docs/prediction.md`, `CHANGELOG.md`. Commit

### Task 6: The photo

Only after Pl@ntNet's disease service was tried on real photos and the owner knows how good it is.

Tried on 2027-01-01 with 12 photos from Wikimedia Commons, 1024 pixels wide, one request each, no plant named. Too few to give a percentage, enough to see that it cannot decide:

| What was in the photo | Named first | |
|---|---|---|
| Spider mites | a spider mite, 36% | right |
| Spider mites | whitefly, 15% | wrong |
| Whitefly | greenhouse whitefly, 25% | right |
| Soft scale | the very species, 53% | right |
| Aphids | aphids, 21% | right |
| Downy mildew of basil | the very disease, 27% | right |
| Powdery mildew | powdery mildew, 4% | right, but hardly |
| Black spot of roses | rust, 55% | wrong |
| Black spot of roses | anthracnose, 79% | wrong |
| Rust of roses, two photos | nothing above 6% | no answer |
| Japanese beetle | a phytoplasma, 9% | wrong |

Its two surest answers were wrong, so its score says little. Insects went better than spots. Not part of 0.4.0.

Decided by the owner: no recognition of diseases. The app asks no service what is in the photo. What was built instead is the photo as a memory: weeks later nobody remembers how the leaves were.

**Files:** create `src/store/problem.ts`. Change `src/store/{home,photos,month,growth}.ts`, `src/parts/trouble/{Cure,Better}.vue`, `src/screens/Growth.vue`.

- [x] A photo of a problem is a `photo` with its cause as the note: kept with the cure, never the picture of the plant nor the photo of the month, and can be taken away in "How it has grown"
- [x] In the cure, a row to take it. In "How it has grown" it says which problem it is of, and "Watch it grow" leaves it out
- [x] Then and now, side by side, when the app asks whether it is better

### Task 7: The whole

- [ ] The mockup drawn again from the app. The whole suite, types, build. One review of the whole branch by someone else

## Left out

- Cankers, cyclamen mites and leaf-shine sprays: rare, or without a check one can do at home.
- Xylella: it often shows nothing, and no check at home tells it from thirst.
- Problems of carrots, onions and strawberries of their own kind: they have the general signs.
- The steps of a cure in the daily message on the phone: they are on Today.

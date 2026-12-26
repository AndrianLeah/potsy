# Step 6: garden and holidays

> **For agentic workers:** use superpowers:executing-plans to carry this out task by task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** the app says what to sow, plant out and pick, and when, for the climate of the home; before a holiday it says which plants will get thirsty and gives a list for whoever comes by; from what someone sees on a leaf and how the pot was watered it names the likely cause, and asks later whether it helped.

**Architecture:** all of it is worked out on the phone from the answers, like the rest, and works offline. The server adds one thing: from twenty years of weather it finds when it usually stops freezing where the home is, once. A crop is a plant like the others, with the answers "sown", "planted" and "harvested". A trouble is an answer too.

**Tech stack:** nothing new. The weather history is Open-Meteo's, the same free service.

**Spec:** [../plan.md](../plan.md), [../research/garden.md](../research/garden.md), [../research/trouble.md](../research/trouble.md), [../prediction.md](../prediction.md), [../../design/mockup/](../../design/mockup/) (Garden, Holidays, Something wrong)

## Global constraints

The "Rules for every step" of [../plan.md](../plan.md), all of them.

## What the main plan left open

| Question | Decision |
|---|---|
| Which plants are crops? | Those with a row in `shared/crops.ts`: about 30 vegetables and herbs that live one season. All others stay as they are |
| A calendar for which climate? | Windows are weeks from the last frost in spring and the first in autumn, as universities write them, so they fit any place. The dates come from 20 years of lowest temperatures there |
| Which last frost? | "Usually" is the middle one of the 20 years. What does not bear frost waits for the one that was later in only 1 year out of 10. Where it hardly ever freezes, half February and half December stand in (turned round in the south) |
| And if this year is different? | With a colder night in the forecast than the plant bears, the row says to wait. Who was not planted out in time can still be: the row stays, and a seed sown late goes out after three weeks |
| When is it ready? | Days from the source, counted slower in the cold months, when little grows. A crop picked here before corrects them for the next one |
| How does a crop drink in the ground? | From FAO's values: what the soil holds, how deep the roots are at that age, how much the crop takes. In pots as before. Soil is loam until someone says otherwise |
| And the rain, in the ground? | It takes back as many days as it gives water. In a pot 10 mm are still enough to fill it |
| Where are the garden's things? | On the page of each place outside: to do, crops, what can be sown now, what grew there in past years (only in a garden: pots get new soil) |
| How does a crop end? | "It is over" takes it off the lists and out of the reminders, but its story stays for the rotation. It is not the bin |
| What stands on Today? | One row for a place when a crop can be planted out or is ready for the first time. Nothing that stays there for weeks |
| "12 plants", "2 rows" | Free words of up to 20 letters, only for crops |
| Who sets the holiday? | An adult. The dates are shared, and work offline |
| Which days on the helper's list? | As few visits as possible: a plant that would not last until the next visit is watered on this one |
| "Remind me on Friday" | No button: the evening before leaving, the daily reminder names those that would not last until the return, the same as on Today. A cactus is not among them unless it is its time. While everyone is away no reminder comes; frost and heat still do |
| And the learning, after a holiday? | On return Today asks if someone watered them. "Yes" writes the waterings of the list with the note "away", so a pot does not seem to have lasted two weeks. Nobody saw the soil, so they teach nothing |
| What does "something wrong" know? | The symptom, one question about it, and what the app has: how often the soil was still moist, how late it was watered, cold nights, heat, sun, lime, a new pot, the season, a pot that dries differently |
| Does it change anything? | "Too much water" makes the app wait longer with that pot, "too little" shorter, until someone says it did not help |
| And then? | After two weeks Today asks "better?". If not, that cause is out and the next one comes first |
| Products, doses, remedies? | None. Only steps with the hands: move, wipe, rinse, wait |

## Review focus

- A crop with impossible dates: planted before it was sown, sown in the future, harvested before it was planted.
- The southern half of the world, and places without frost: no window may be empty, upside down or a year away.
- A holiday over the end of the year, of one day, already over when it is set, or changed while away.
- A phone of before that gets new kinds of answers, and one of now that gets a home without the new columns.
- A plant put back, ended or removed while its row stands on Today or in the garden.

---

### Task 1: The data

**Files:** create `migrations/0012_garden.sql`, `tests/server/garden.test.ts`; change `shared/types.ts`, `server/{sync,restore,weather,house,clock}.ts`, `src/store/merge.ts`

**Interfaces, produced:**
- `home.away_from`, `away_to` ("2027-04-24" or null; written by adults through `/api/sync` with id `home`), `home.frost` (JSON-free: `frost_last`, `frost_late`, `frost_first`, days of the year; null unknown, 0 it hardly ever freezes)
- `place.soil`: "sand", "loam", "clay" or null; `plant.amount`: text or null; `plant.ended`: moment or null; `answer.note`: text or null; answer kinds `trouble`, `better`, `same`

- [x] **Tests:** what each role may write; dates that are none are refused; the frost of Milano, of a place in the south and of one without; asked once for each town, and again after a failure; an ended crop gives no reminder; no reminder while away, the evening before asks for everything; the copy and the way back hold the new columns.
- [x] Commit: `garden: what is kept, and when it stops freezing`

### Task 2: Crops

**Files:** create `shared/crops.ts`, `tests/shared/crops.test.ts`; change `shared/{base,sky,pot}.ts`, `server/house.ts`, `src/store/today.ts`, `docs/research/garden.md`, `docs/prediction.md`

**Interfaces, produced:** `cropOf(plant)`, `windows(crop, home, year)`, `stageOf(plant, answers, spot, sky, day)`: `{ step: "bed" | "young" | "flower" | "swell" | "ready", ripe: day }`, `spotOf(plant, place)`; `wear`, `firstDay` and the others take a `Spot`, which a `Place` also is

- [x] **Tests:** windows in Milano, Helsinki, Sydney and without frost; ready on the day the source says, later in winter, sooner once it was picked here; a crop in the ground drinks more in flower than when small; 10 mm of rain in the ground take back three days, not all; every crop has a source.
- [x] Commit: `garden: the calendar of each crop, and how it drinks in the ground`

### Task 3: The garden's screens

**Files:** create `src/store/garden.ts`, `src/screens/Sow.vue`, `src/parts/Crop.vue`, `src/parts/When.vue`, `tests/app/garden.test.ts`; change `Place.vue`, `Plant.vue`, `PlantForm.vue`, `Area.vue`, `Today.vue`, `router.ts`, `icons.ts`, `src/words/*`

- [x] **Tests:** sow a carrot in two taps; tomatoes from the seedbed are planted out and move to the garden; pick, end, put back; the date of a sowing changed; the row on Today comes and goes; past years and what to avoid; offline.
- [x] Commit: `garden: what to sow, plant out and pick`

### Task 4: Holidays

**Files:** create `shared/away.ts`, `src/screens/Away.vue`, `tests/shared/away.test.ts`, `tests/app/away.test.ts`; change `Home.vue`, `Today.vue`, `router.ts`, `src/words/*`

**Interfaces, produced:** `visits(pots, leave, back, sky)`: `{ days: number[]; of: Map<plant, number[]> }`

- [x] **Tests:** who lasts and who does not; fewest visits; no plant waits longer than it can; the list is shared as text; back home "yes" writes those waterings, "no" none, and the question goes; a young person sees and does not set.
- [x] Commit: `holidays: who gets thirsty, and a list for whoever comes by`

### Task 5: Something wrong

**Files:** create `shared/trouble.ts`, `src/screens/Trouble.vue`, `tests/shared/trouble.test.ts`, `tests/app/trouble.test.ts`, `docs/research/trouble.md`; change `shared/pot.ts`, `Plant.vue`, `Today.vue`, `router.ts`, `src/words/*`

**Interfaces, produced:** `causes(symptom, detail, signs)`: causes, the likeliest first, each with the sign that speaks for it

- [x] **Tests:** the mockup's case; each symptom has a cause also when nothing is known; "same" puts the next one first; "too much water" makes that pot wait longer and "same" takes it back; the question after two weeks.
- [x] Commit: `trouble: the likely cause, and whether it helped`

### Task 6: Every language, every layout

- [x] New screens in the language test (15 languages, 320 px, on its side, computer), in `wide` and in the pictures; German and Japanese looked at.
- [x] Documents, the sources on their screen, `npm run check`, the measures of the main plan.
- [x] An independent review of the branch, its findings fixed. Push.

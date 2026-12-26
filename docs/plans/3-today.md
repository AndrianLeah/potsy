# Step 3: today

> **For agentic workers:** use superpowers:executing-plans to carry this out task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** open the app and see which plants to check today, answer with one tap, see why, and get one reminder a day plus a warning for frost and strong heat.

**Architecture:** the phone replays the answers with the weather and computes everything itself, so it works offline and every phone gets the same result. The server only fetches the weather, keeps for each plant the numbers `ask` and `still` a phone worked out, and compares them with the days gone by when it is time to remind.

**Tech stack:** nothing new to download. Open-Meteo without a key, called by the server only.

**Spec:** [../plan.md](../plan.md), [../prediction.md](../prediction.md), [../../design/mockup/](../../design/mockup/), the approved trial of the animations in [../../design/prototype/src.html](../../design/prototype/src.html), the values in [../research/drying.md](../research/drying.md)

## Global constraints

The "Rules for every step" of [../plan.md](../plan.md), all of them.

## What the main plan left open

| Question | Decision |
|---|---|
| The base values | One per type, in `shared/base.ts`, from [drying.md](../research/drying.md). Published summer intervals of balcony pots are multiplied by 1.4, because a summer day (5 mm of evapotranspiration) counts as 1.4 typical days (3.5 mm) |
| Pot, sun, a house plant outside or the opposite | Factors of ours, no source found: small 0.6, large 1.5, bed 2, ground 3; full shade 1.4 down to 8 hours of sun 0.84; a house plant outside 0.7, an outdoor plant in a room 1.5. The answers correct them |
| No type chosen | Starts from a middle value with the widest doubt, and says so |
| When is a plant due? | The first day at whose end the chance of being dry has passed the limit. By whole days, so that the list does not change under the finger in the afternoon |
| Never watered as far as the app knows | Due at once, as "maybe dry". After "still moist", again after a third of its usual time |
| How far back are answers replayed? | The last 40 waterings of each plant: older ones no longer weigh anything |
| Days without weather (before the town was chosen, or offline for weeks) | The usual values of the season, by month and hemisphere |
| Who writes `plant.ask`? | Any phone whose own result differs, once for each new state of the pot and never while something is still waiting to leave |
| Two numbers for the server | `ask` counts from water, or from a rain that filled the pot; `still` holds while "still moist" is the last answer. With one number the reminder came days late after a rain, or after "All watered" from the message |
| A double tap | Buttons that have just changed wait half a second, and Today ignores a second tap in the same spot. "All watered" writes every answer at once, then plays the drops |
| Rain in the forecast | Counts like measured rain, only for places it reaches. If it does not come, the next morning's weather puts the plant back in the list |
| Which town? | An adult looks it up by name in "Area". The search and the weather go through our server, so Open-Meteo never sees a phone; coordinates are rounded to 2 decimals. No location permission is asked |
| "Done" on "Bring the basil inside" | An answer `seen` for each plant named. It holds until a night above that plant's limit has passed: one tap per cold spell, not one per evening |
| When does the frost message go out? | At 15:00, once per plant and cold spell. The row in Today stays until "Done" |
| Strong heat | From a forecast maximum of 35 °C, once per hot spell. Ours: in Milano 30 °C would mean every day of July |
| "19 degrees, sunny" and "last frost" in Area | Today's maximum, rain and tonight's minimum. The last frost belongs to the garden, step 6; tap water to step 4 |
| "Check on Sunday" in 15 languages | Each language decides how to say it; those that would have to bend the day's name use "To check: Sunday" |
| The petals of the trial last 2 seconds, the rule says 0.7 | A burst from the little pot, 0.7 seconds, when the last plant is answered |
| "All watered" and "Later" in the Android message | The message carries the ids of its plants. "All watered" sends one `all` answer each; without network the app opens instead. "Later" waits 2 hours, at most until 23:30; after midnight it only closes the message |
| The words of the messages | The server uses the app's own files in `src/words/`: each sentence exists once |

## Review focus

- Two phones with different answers waiting: after both have exchanged, same dates on both, and no endless back and forth of `ask`.
- The clocks change, or the phone is in another time zone: "today" is the home's day everywhere.
- The weather service does not answer for days, or answers nonsense: the app keeps working on the season, nothing crashes, no false frost warning.
- A double tap on "Watered", or a tap on "Undo" under the same finger: one answer, still there.
- A name with 40 letters and German buttons on a 320 px screen: nothing is cut and both buttons stay 44 px high.

---

### Task 1: The prediction, shared

**Files:** move `prediction/model.ts` to `shared/predict.ts` (`prediction/simulate.ts` imports it from there); create `shared/base.ts`, `shared/sky.ts`, `shared/pot.ts`, `tests/shared/pot.test.ts`, `tests/shared/sky.test.ts`; change `shared/types.ts`, `shared/day.ts`

**Interfaces, produced:**
- `types.ts`: `Home { id: "home"; rev; town; lat; tz }`, `Weather { id: "2027-04-13"; rev; et0; rain; radiation; tmin; tmax }`, `Plant.ask: number | null`, `Member.remind, remind_at, cold`
- `day.ts`: `dayNumber(iso)`, `isoDay(n)`, `clock(tz): { day(at): number; start(day): number }`
- `base.ts`: `BASE: Record<Type, { days; from: "in" | "out"; kind: "thirsty" | "normal" | "dry"; shelter }>`, `UNKNOWN`, `baseOf(plant, place): { days; kind; level }`
- `sky.ts`: `sky(rows, home): Sky { clock; at(day): Weather | undefined; typical(day, outside): number }`; `wear(from: { at; x; lo }, until: number, place, sky)`; `night(sky, now)`; `cold(plants, places, seen, sky, night)`; `HOT = 35`
- `pot.ts`: `replay(answers, plant, place, sky, near?): Soil { base; kind; level; belief; since; from; learnt; past }`; `askOf(soil): number`; `dueDay(soil, place, sky, today): number`; `likely(soil, place, sky, day): number`; `why(...)`: `{ base; pot; weather; total }` in whole days that add up; `strip(...)`: seven days with `watered | full | half | low | check | dry`

- [x] **Tests:** the same answers in another order of arrival give the same result; two waterings within 12 hours count once; "still moist" moves the date later and "watered" early moves it sooner; a watering six months later teaches nothing; an answer before the plant's others by a wrong clock breaks nothing; a hot week brings the date forward, a cool one puts it off; rain resets a balcony it reaches and not a room; 10 mm forecast for tomorrow moves tomorrow's plant; without weather the season decides, turned round in the southern hemisphere; the four numbers of "why" add up for 200 random plants; "today" at 23:30 and 00:30 across the change of the clocks; a frost spell is announced once, "done" holds until a mild night, a hardy plant is not named at 4 degrees.
- [x] Run them; they fail. Write the code; they pass. `node prediction/simulate.ts` gives the numbers of [prediction.md](../prediction.md).
- [x] Commit: `prediction: every pot from its answers and the weather`

### Task 2: Weather, town and exchange on the server

**Files:** create `migrations/0007_today.sql`, `server/weather.ts`, `tests/server/weather.test.ts`; change `server/sync.ts`, `server/index.ts`, `server/clock.ts`, `tests/server/sync.test.ts`

**Interfaces, produced:**
- Migration: `plant.ask`, table `weather(id, rev, et0, rain, radiation, tmin, tmax)` with an index on `rev`, `home.weather_at`, index `answer(plant, at)`, `push.warned`, `push.later`, table `warning(id, day)`
- `Exchange.rows` also has `home` and `weather`; `member` rows carry `remind, remind_at, cold`; a person may edit those three on their own row only
- `POST /api/town/search { name }` gives up to 6 `{ name, where, lat, lon, tz }`; `PUT /api/town { name, lat, lon, tz }`, adults only, fetches the weather at once with the 92 days before
- `POST /api/changes { changes }` for the notification: the same checks as the exchange, no rows back
- `refresh(env, now)`: every 6 hours, 2 days back and 8 ahead
- When Cloudflare's free limit is reached: 503 `limit`

- [x] **Tests:** the town reaches the other phone with its weather; a young person cannot choose it; coordinates leave rounded; a second choice replaces the weather of the first; the service down, slow, or with missing days or text in place of numbers: the good days are kept, nothing else changes; not asked again before 6 hours; nobody can change another person's reminder; a wrong time or `ask` is refused; a database at its limit answers `limit`.
- [x] Commit: `weather: the town, its days, and the limit of the free plan`

### Task 3: The words

**Files:** the 15 files in `src/words/`, `src/when.ts`, `tests/shared/words.test.ts`, `tests/shared/when.test.ts`

- [x] **Tests:** every language has every sentence; `when.on(day, today)` gives "tomorrow", "Sunday", "30 April"; degrees and times as each language writes them; the server can load all 15.
- [x] Commit: `words: today, the soil and the weather in 15 languages`

### Task 4: The phone works it out

**Files:** create `src/store/today.ts`; change `src/store/keep.ts` (version 2: `home`, `weather`), `house.ts`, `merge.ts`, `sync.ts`, `tests/app/storage.test.ts`

**Interfaces, produced:**
- `house.home`, `house.weather`
- `today`: the day number at home; `looks: Map<string, Look { plant; place; soil; due; chance; said? }>`; `rows`: by place, in an order that does not change when one is answered; `left`; `soon`: the next days with something to do
- After an exchange with nothing waiting: `ask` of the plants whose value changed, once per value

- [x] **Tests:** a phone with the old version of the copy opens it and keeps everything; `ask` reaches the server after an answer; two phones settle on the same value and then stay quiet.
- [x] Commit: `today: the phone works out what is due`

### Task 5: The Today screen

**Files:** create `src/screens/Today.vue`, `src/parts/CheckRow.vue`, `tests/app/today.test.ts`; change `router.ts` (`/` is Today, the list moves to `/plants`), `TabBar.vue`, `icons.ts`, `moves.ts`, `effects.ts`, `Plants.vue`

- [x] **Tests:** the plants due, by place, with "likely dry" first; one tap answers, the row stays where it is with its mark and "Undo", the count goes down; a double tap leaves one answer; "All watered" answers the rest of that place; the last answer gives "All done"; nothing due shows the next days; no plants shows the first day; offline, limit reached and reminders off have their row; the cold row names the plants and "Done" puts it away on every phone; rain says who can wait; with reduced motion nothing moves; an answer is on the screen within 100 ms.
- [x] Commit: `today: one tap for each plant`

### Task 6: Soil, why, unlike itself

**Files:** create `src/parts/Day.vue`, `src/parts/Soil.vue`; change `Plant.vue`, `PlantRow.vue`, `Place.vue`, `tests/app/plants.test.ts`

- [x] **Tests:** seven days with today in them; "Why today?" opens the four lines and says how many waterings it learnt from; a pot that dries twice as fast gets its remark, "Repotted" puts it away; the list says when each plant is to be checked; a place says what its pots have taught.
- [x] Commit: `plant: the soil, the reason, and what changed`

### Task 7: Area and reminder settings

**Files:** create `src/screens/Area.vue`, `tests/app/area.test.ts`; change `Home.vue`, `Settings.vue`, `Today.vue`

- [x] **Tests:** look up a town, choose it, see today and tonight, on the other phone too; no result and no network give a clear sentence; a young person sees it and cannot change it; the time, the reminder and the frost warning can be changed offline too; the credit to Open-Meteo links to its site wherever its data show.
- [x] Commit: `area: town, weather, and when to be reminded`

### Task 8: The reminder

**Files:** change `server/clock.ts`, `server/push.ts`, `src/sw.ts`, `src/notice.ts`, `src/main.ts`; remove `shared/reminder.ts`; tests `tests/server/push.test.ts`, `tests/server/remind.test.ts`, `tests/app/notice.test.ts`

- [x] **Tests:** nothing due, no message; the message names the plants in each person's language and the number goes on the icon; a hot spell makes a plant due though nobody opened the app; one answered today is not in it; the frost message at 15:00 once per spell, not for who switched it off; "All watered" from the message is an answer of that person; "Later" sends it again after 2 hours, only if still needed, never after midnight; the number on the icon follows the list.
- [x] Commit: `reminder: only when a plant needs it`

### Task 9: The cases that go wrong

**Files:** `tests/app/apart.test.ts`, `tests/app/languages.test.ts`

- [x] **Tests:** two people water the same plant, one offline until the evening: one watering counts, both answers stay in the history, same next date on both phones; a phone whose clock is a day ahead: the answer is taken at the server's time; every new screen at 320 px in the 15 languages.
- [x] Commit: `today: crossed answers and wrong clocks`

### Task 10: Checks and pull request

- [x] Measures: size of the app's code; opening offline on Today with 3 years of answers under 1 second, on a slow phone too; time of a scheduled run.
- [x] Pictures of every new screen and state, light, dark, German and Japanese, next to the mockup.
- [x] Independent review of the whole branch; a second one for the words. Fix the real findings.
- [x] Update `docs/plan.md`, `docs/prediction.md`, `README.md`.
- [x] Pull request with the pictures and what was not tried on a real phone.

**Done when** two phones show the same plants to check, an answer on one moves the date on both, and the owner has seen the pictures.

# The warnings of Today, with their weather

**Goal:** the app says when it freezes, hails or blows, and what to look after when it is over; the gravest warning is seen before anything else, once, and ends with Ok.

**Approved** by the owner on 2027-01-01 from a demo of 26 warnings at four hours of the day. **Facts:** [../research/warnings.md](../research/warnings.md).

**Status:** built on the branch `six-formats`.

## How it works

| File | What it does |
|---|---|
| `server/weather.ts` | Asks for the hours, in a request of its own, and keeps them in `home.hours` |
| `shared/hours.ts` | The hours as both sides read them, and the words for when something begins and when it was |
| `shared/warnings.ts` | What the weather and the time ask for now |
| `shared/notices.ts` | All that Today can warn of: the gravest first, which cover the page, which wait for the day |
| `src/store/notices.ts` | The same in words, as rows of Today |
| `src/store/shown.ts` | What this phone has shown already, in `localStorage`, for each family |
| `src/storm/` | The mascot, its 26 moods and scenes. A part of its own, loaded when one is due |

- **Every warning is a row of Today.** The animation only draws attention to it. If its part cannot be had, there is the row, and no error.
- **Six cover the page** (frost, cold, hail, wind, heat, leaving tomorrow), in a real dialog with Ok. Ok is "seen today", on this phone only; closed in another way it comes back at the next opening. **The other 20 pass** over a page that can be touched.
- **"Done" is for everyone**, as an answer `seen` with what it was about as its note.
- **One for each opening.** After half an hour out of sight the app counts as opened again. The rows of the others that wait light up with it.
- **With animations off** the six are a still picture with Ok, and the 20 only their row.
- **On the phone's own notifications** too, with the switch "Frost, heat, hail and wind": hail from 8:00, for the next 12 hours; frost, cold and wind from 15:00, for the next 24 hours; heat of the day after from 15:00. Nothing from 23:00 to 8:00. Each once for a whole spell, one message in a run, the gravest first (`warn` in `server/clock.ts`). The owner chose hail and wind on 2027-01-01.
- Nothing begins before the server has said what somebody else has already done, while a finger is on the page, or over something that is open.

## Decided here, to be corrected if wrong

| Question | Decision | Why |
|---|---|---|
| Which plants count | Snow: shrubs, trees, plants of the Mediterranean. Wind: pots. Blight: tomatoes and potatoes | Those that it harms |
| A message about frost at nine in the morning | Goes out the afternoon before | Nobody is told in time at eight |
| A heavy storm without hail (code 97) | Counts as a storm that is over, never as hail | The service says it has none |
| "Found" on a row | Counts as done as well | Whoever found something has looked |
| How long is what was shown remembered? | 130 days | The longest wait of a warning is 120 |
| The plants in a warning that covers the page | Three photos, then "+5" | More do not fit on a phone on its side |

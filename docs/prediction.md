# How the app predicts water

The app never counts "every N days". It estimates when each pot will be dry enough, asks someone to check then, and learns from the answer. Code: [model.ts](../prediction/model.ts). It runs on the phone, so it also works offline, and needs no AI service.

## The four steps

1. **Common base.** Species, pot size and place give a first guess in "typical days". The guess is meant to be rough: the test below also uses a base that is badly wrong.
2. **Weather and season.** A hot, dry, windy day counts for more than one typical day and a cool one for less. Balconies use the reference evapotranspiration of Open-Meteo and the rain, if the place gets rained on. Rooms use only the light of the season, because outdoor weather says little about them (see [data.md](research/data.md)).
3. **This pot.** "Umida" at day 4 and "Annaffiata" at day 6 mean it dried in between. Each answer narrows the range of speeds the pot may have. "Tutte annaffiate" counts for less, since nobody felt every pot. Recent answers count more, because plants grow.
4. **The neighbours.** A new plant starts from what the other pots in the same place have taught.

It asks when the chance of being dry passes 50%: 35% for plants that suffer when dry, 70% for succulents, which rot when wet, and earlier than that while a pot is new.

## What else comes from it

- **Why this date:** base, this pot, weather, each in days.
- **Unlike itself:** a pot that dries much faster or slower than it used to gets a remark (pot too small, water not draining).
- **Holidays:** which plants will dry out between two dates.
- **How sure it is:** after how many answers, in words.

## Test

`node simulate.ts weather.json`: 20 made-up homes, 20 plants each, 400 days of real Milano weather (Open-Meteo archive, 2024 and 2025). The simulated pots do not follow the model's assumptions: they slow down as they dry, grow, have their own light and heating, people answer by habit 8% of the time and skip 15% of the days, and the common base is off by about half either way.

| | Useless checks per watering | Watered more than 2 days late |
|---|---|---|
| Fixed calendar, from the 13th watering | 0.73 | 31% |
| Interval moved a little at every answer, from the 13th | 0.37 | 10% |
| This model, 1st watering | 1.09 | 21% |
| This model, 2nd and 3rd | 0.72 | 13% |
| This model, 7th to 12th | 0.43 | 7% |
| This model, from the 13th | 0.27 | 2% |

- With a base twice as unreliable (0.7 instead of 0.45) it ends at the same 2% from the 13th watering; only the first weeks are worse (30% at the 1st).
- An optional question, "how dry was it?", taught almost nothing more, so it was dropped: two buttons are enough.
- A pot that suddenly dries twice as fast is noticed about half the time, after 7 waterings, with 0.3% false remarks per watering. The reminders adapt anyway; the remark stays cautious on purpose.

**Limits.** These are simulations: real homes will differ, and nothing was tested on a real plant. The base table by species still has to be written, each value with its source.

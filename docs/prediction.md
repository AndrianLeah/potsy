# How the app predicts water

The app never counts "every N days". It estimates when each pot will be dry enough, asks someone to check then, and learns from the answer. Code: [predict.ts](../shared/predict.ts) for one pot, [pot.ts](../shared/pot.ts) for a plant and its answers. It runs on the phone, so it also works offline, and needs no AI service. The server does not learn: it counts the days since the last watering, with their weather, against the number a phone worked out.

## The four steps

1. **Common base.** The plant, the pot size and the place give a first guess in "typical days". Every plant has one, from the closest level that has data: species, then genus, then type (succulent, tropical climber, Mediterranean shrub, leaf vegetable…), then family. The type comes before the family because one family can hold both oleander and hoya. The further the level, the wider the doubt the model starts with, and the app says which one it used. For a crop in the open ground or in a raised bed the base comes from the soil, the depth of the roots and its age, with FAO's published coefficients ([garden.md](research/garden.md)).
2. **Weather and season.** A hot, dry, windy day counts for more than one typical day and a cool one for less. Balconies and gardens use the reference evapotranspiration of Open-Meteo and the rain, if the place gets rained on. Rooms use only the light of the season, because outdoor weather says little about them (see [data.md](research/data.md)). A day whose weather is not known counts as usual for its month. Rain fills a pot from 10 mm on; to the ground it gives back as many days as it brings water for.
3. **This pot.** "Umida" at day 4 and "Annaffiata" at day 6 mean it dried in between. Each answer narrows the range of speeds the pot may have. "Tutte annaffiate" counts for less, since nobody felt every pot. Recent answers count more, because plants grow.
4. **The neighbours.** A new plant starts from what the other pots in the same place have taught.

It asks when the chance of being dry passes 50%: 35% for plants that suffer when dry, 70% for succulents, which rot when wet, and earlier than that while a pot is new.

## What else comes from it

- **Why this date:** base, this pot, weather, each in days.
- **Unlike itself:** a pot that dries much faster or slower than it used to gets a remark (pot too small, water not draining).
- **Holidays:** which plants will dry out between two dates, and on which days someone has to come by, as few as possible: whoever would not last until the next visit is watered on this one. It counts from the evening before they leave, with a crop as old as it will be then. After the return, "someone watered" writes those days down as done: the count starts again from them, but nothing is learnt, since nobody saw the soil.
- **A trouble:** after "too much water" or rot a pot waits as those that like to dry out do, after "too little" it is asked about sooner, until someone says of that trouble that it did not help ([trouble.md](research/trouble.md)).
- **How sure it is:** after how many answers, in words.

## Test

`node prediction/simulate.ts weather.json`: 20 made-up homes, 20 plants each, 400 days of real Milano weather (Open-Meteo archive, 2024 and 2025). The simulated pots do not follow the model's assumptions: they slow down as they dry, grow, have their own light and heating, people answer by habit 8% of the time and skip 15% of the days, and the common base is off by about half either way.

| | Useless checks per watering | Watered more than 2 days late |
|---|---|---|
| Fixed calendar, from the 13th watering | 0.73 | 31% |
| Interval moved a little at every answer, from the 13th | 0.37 | 10% |
| This model, 1st watering | 1.09 | 21% |
| This model, 2nd and 3rd | 0.72 | 13% |
| This model, 7th to 12th | 0.43 | 7% |
| This model, from the 13th | 0.27 | 2% |

How much the level of the base matters (useless checks per watering, then watered more than 2 days late):

| Base from | 1st watering | 4th to 6th | From the 13th |
|---|---|---|---|
| Species | 1.02, 15% | 0.39, 9% | 0.27, 2% |
| Genus | 1.25, 23% | 0.45, 7% | 0.26, 3% |
| Type | 1.30, 23% | 0.71, 6% | 0.26, 3% |
| Family | 1.17, 21% | 0.70, 9% | 0.22, 2% |

- A rare plant costs a few more checks in the first weeks and then is predicted as well as basil.
- An optional question, "how dry was it?", taught almost nothing more, so it was dropped: two buttons are enough.
- A pot that suddenly dries twice as fast is noticed about half the time, after 7 waterings, with 0.3% false remarks per watering. The reminders adapt anyway; the remark stays cautious on purpose.

**Limits.** These are simulations: real homes will differ, and nothing was tested on a real plant. Vegetables in open ground were not simulated. How far off each level may be is our assumption. The base values and their sources are in [drying.md](research/drying.md); many are our own estimate.

# When the weather asks for something (2027-01-01)

What makes Today warn of frost, hail, wind, heavy rain, snow, storms and blight, and of insects on plants that are new or about to come in. The rules are in `shared/warnings.ts`, their order in `shared/notices.ts`, the hours in `shared/hours.ts`. "Ours" means that no source gives the number.

## Where the hours come from

[Open-Meteo](https://open-meteo.com/en/docs), in a request of its own beside that of the days: temperature, weather code, gusts, rain, snowfall and humidity, six days back and four ahead with today. Without them (no town yet, no answer) frost and heat go on with the values of the day, and all the rest says nothing.

## The limits

| Warning | When | Source |
|---|---|---|
| Frost, cold | An hour from now until 8 after the coming night is colder than what that plant stands, and it is outside | The values of each plant ([care-sources.md](care-sources.md)). 0 °C as the border between the two words: ours |
| Hail | Weather code 96 or 99 in the next 12 hours; plants outside that are not under cover | The codes: Open-Meteo. What hail does: [Colorado State University](https://planttalk.colostate.edu/topics/miscellaneous/2014-hail-damage/) |
| Wind | Gusts of 65 km/h or more; pots outside | The lowest storm gusts of the [German weather service](https://www.dwd.de/DE/wetter/warnungen_aktuell/kriterien/warnkriterien.html) |
| Saucers to empty | 30 mm or more in 24 hours, now over; pots where all the rain comes | The same service: lasting rain begins there |
| Snow on the branches | More than 5 cm in 24 hours; shrubs, trees and plants of the Mediterranean outside | The same service. How: gently, from below ([University of Minnesota](https://extension.umn.edu/yard-and-garden-news/shielding-woody-perennials-protect-your-plants-winter-woes)) |
| After a storm | A thunderstorm with hail or gusts of 65 km/h in the last 24 hours, now over | Ours |
| Weather for blight | Two whole days in a row, each never below 10 °C and with at least 6 hours at 90% humidity; tomatoes and potatoes outside | The [Hutton criteria](https://archive.ahdb.org.uk/development-and-implementation-of-a-new-national-warning-system-for-potato-late-blight-in-great-britain-hutton-criteria), made for potatoes. Tomatoes get the [same disease](https://www.rhs.org.uk/disease/tomato-blight) |
| A new plant | Three weeks after it came, for a week, if the family had used the app for a month | Three weeks apart from the others: [Colorado State University](https://extension.colostate.edu/resource/managing-houseplant-pests/). The week and the month: ours |
| Soon inside | One of the nights from the 2nd to the 7th to come is colder than a plant outside stands; once in 120 days | Look for insects before they come in: [Penn State University](https://extension.psu.edu/before-the-first-frost-bringing-your-plants-indoors-for-winter). The 120 days: ours |

## Why hail is only "perhaps"

In Milano, from May to 15 September 2026, the forecast of the same day had hail on 14 days and that of the day before on 10, and only 4 were the same days. So it looks no further than 12 hours and always says "perhaps". Open-Meteo has hail only where its models know it, mostly in central Europe: elsewhere the app says nothing, and never "no hail".

## Why not only the night

Of the days with frost in the winter of 2025–26, 16 of 20 in Milano, 15 of 22 in Torino and 67 of 75 in Oslo were below zero between 9 and 18 too. Before, the app looked at the coming night alone and always said "tonight".

## When it is said

The words of the day change at 8, 12, 18 and 23: ours. From 23 to 8 nobody is sent out to look at leaves: what can wait comes at 8.

## Not sure

- How close the gusts of the forecast are to those of a balcony between houses.
- Blight on a covered balcony: the rule counts the air, not wet leaves.

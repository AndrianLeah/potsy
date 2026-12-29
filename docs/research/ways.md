# How to water, and what to feed with (checked 2026-12-26)

Facts behind "How to water it" and "Feed" on a plant's page, the row on Today and the second line of the reminder. The wording is ours. The rules are in `shared/water.ts` and `shared/feed.ts`; the value of each plant, with its page, is in `catalogue/sources.tsv`.

## Watering

| Way | What the source says | Page |
|---|---|---|
| When, in a pot | Feel a few centimetres down; the surface alone says little | [Maryland](https://extension.umd.edu/resource/watering-indoor-plants), [RHS](https://www.rhs.org.uk/container-gardening/how-to-water-containers) |
| In a pot | Slowly until it drains, then empty the saucer, within an hour; water at room temperature | Maryland, RHS, [Connecticut](https://homegarden.cahnr.uconn.edu/factsheets/houseplant-watering-recommendations/) |
| Outside | Early morning or evening | RHS |
| Succulents | Soak, then let the soil dry completely; keep water out of the rosette | [Iowa State](https://yardandgarden.extension.iastate.edu/how-to/growing-succulents-indoors), [RHS, sansevieria](https://www.rhs.org.uk/plants/sansevieria/growing-guide) |
| African violets | In a tray of water for half an hour, not cold | [RHS](https://www.rhs.org.uk/plants/african-violets/growing-guide) |
| Cyclamen | Never on the corm | [Iowa State](https://yardandgarden.extension.iastate.edu/how-to/all-about-cyclamen) |
| Moth orchids | Lukewarm water through the pot, none left in the crown | [RHS](https://www.rhs.org.uk/plants/phalaenopsis/growing-guide) |
| Bromeliads with a cup | The cup always full, of rainwater if possible | [RHS](https://www.rhs.org.uk/plants/bromeliads/growing-guide) |
| Air plants | Under water a couple of times a week | the same page |
| Carnivorous plants | Rainwater, 2.5 cm in the saucer while they grow; in winter nothing left standing | [RHS](https://www.rhs.org.uk/plants/types/carnivorous/growing-guide) |
| Hard water, in a pot | It leaves salts that take water from the roots and change how sour the soil is: rinse with clear water every 4 to 6 months, at least three times the volume of the pot, and let it drain | [Maryland](https://extension.umd.edu/resource/mineral-and-fertilizer-salt-deposits-indoor-plants) |
| From where on water is hard | Trouble above 150 mg/L of alkalinity or of hardness: the soil of the pot turns less sour, and iron and manganese go missing. It is the 15 French degrees of `LIMY` | [Penn State](https://extension.psu.edu/interpreting-irrigation-water-tests) |
| Vegetables in the ground | About an inch a week with the rain (25 litres a square metre), deep, in the morning | [Iowa State](https://yardandgarden.extension.iastate.edu/how-to/watering-home-vegetable-garden), [Clemson](https://hgic.clemson.edu/watering-the-vegetable-garden/) |

Ours:

- Half an hour from below also for cyclamens in a pot; a pot that feels light as the sign for those that want to dry out.
- In the ground: the 25 litres are for vegetables only. What bears the dry, trees and spring bulbs get water only after weeks without rain, once they have grown.
- *Cyperus* stands in water like the carnivorous plants, but takes tap water: its source wants the roots always wet.
- Which water: orchids, bromeliads with a cup and air plants all mind lime, like those of them that have a source. Of every other plant in a pot it says what hard water leaves there, once the hardness is known. What minds salts is rinsed also where the water is soft: the feed leaves them too. It never says that hard water is fine: until 2026-12-29 it did, for 180 plants, only because nobody had written that they mind it.

## Feeding

| Rule | Where it comes from |
|---|---|
| Never on dry soil: it burns the roots | [RHS](https://www.rhs.org.uk/plants/types/houseplants/growing-guide) |
| A pot of which nobody has written: once a month in summer | Maryland: monthly in summer keeps most plants healthy, none in winter ([page](https://extension.umd.edu/resource/fertilizer-indoor-plants)) |
| Nothing for six weeks in new soil | RHS: growing media hold food for five or six weeks. Clemson says 4 to 6 months for jade, ferns and spider plants |
| Not while it is unwell | [trouble.md](trouble.md). For two months after the last word of it, then nobody remembers; hunger is the exception |
| Never for carnivorous plants | The RHS page above |
| The dose is the one on the packet | Ours, on purpose: the app gives no doses |

- `food` and `often` of a plant come from its own page. Where the page says only "occasionally" or "every few weeks", the line in `sources.tsv` says `ours:` and why.
- "Often" is rounded to 7, 14, 30, 60, 90 or 365 days, the closest to what the page says.
- Without a value of its own, a plant takes its genus's, then its type's. Those of the types are ours, from the plants of that type in the list.
- In the ground or in a raised bed the app asks for nothing: soil gives most of it, and how much is missing only a soil test tells.
- A plant that has just been added is left alone for six weeks too: nobody knows when it was last fed. Once a year means the next season, whatever day it was given in this one, and never later than three months after it begins: shoots that come late freeze.
- One tap on Today means the plants that already had their water that day, or all of them when none is noted yet.
- The app never sends a message only for the feed: it goes with the water, in the same row and the same reminder.

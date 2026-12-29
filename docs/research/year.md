# Through the year: pots, light, pruning, new plants, leaves, insects (checked 2026-12-27)

Facts behind "This month", "Through the year" on a plant's page, "Light" and the shopping list. The wording is ours. The rules are in `shared/repot.ts`, `shared/light.ts` and `shared/jobs.ts`; the value of each plant, with its page, is in `catalogue/sources.tsv`.

## A larger pot

| Rule | Where it comes from |
|---|---|
| Signs: it dries very quickly, roots come out of the holes, it stops growing though it is fed; then look at the roots, and repot if they go round the soil | [Penn State](https://extension.psu.edu/repotting-houseplants), [Iowa State](https://yardandgarden.extension.iastate.edu/how-to/how-care-houseplants), [RHS](https://www.rhs.org.uk/plants/types/houseplants/growing-guide) |
| In spring, when growth starts | Penn State, RHS ([how to repot](https://www.rhs.org.uk/advice/profile?pid=1122)); Iowa: late winter or early spring, possible all year |
| One size larger, never more: around a small root ball the soil stays wet | Iowa: one size, perhaps two; RHS: every two to three years |
| Loosen the roots that go round, water well afterwards | [Maryland](https://extension.umd.edu/resource/pot-bound-indoor-plants), RHS |
| A cactus is watered only some days after it was moved | [Florida](https://gardeningsolutions.ifas.ufl.edu/plants/houseplants/cactus/) |
| An orchid: when it has outgrown its pot or the bark has fallen apart, not while it is in flower; roots in the air are normal | [Maryland](https://extension.umd.edu/resource/care-phalaenopsis-orchids-moth-orchids), [North Carolina](https://plants.ces.ncsu.edu/plants/phalaenopsis/), RHS for [cymbidium](https://www.rhs.org.uk/plants/cymbidium-orchids/how-to-grow-cymbidium-orchids) and [moth orchid](https://www.rhs.org.uk/plants/phalaenopsis/growing-guide) |

Ours:

- Without a page of its own a plant is looked at after 3 years, the longer of the RHS's two to three. "Every few years" is 3 too.
- A pot that dries sooner is worth a look from March to August; found in autumn, it waits until March. The first four waterings only teach the app how a pot dries: in a simulation of 150 pots that never changed none was called small. Of 150 that began to dry in half the time about half were found: 8 in 10 of those that had dried at the usual pace, hardly any of those that were very quick from the start.
- Of a pot nobody has written about, the roots are looked at in the first spring that comes at least two months after its first answer. "It still fits" puts it off to the next spring, also when it dries sooner.
- Waiting for the flowers to be over is said for shrubs, flowers, bulbs and clivia too, and dry soil at first for whatever grows in soil for cacti.
- Herbs, flowers and bulbs are never asked by the calendar, only when they dry sooner; vegetables, what grows in the ground or in a raised bed, and air plants, never.

## Light

| Place | What it gives | Page |
|---|---|---|
| Window to the north | Little: 25 to 100 foot-candles | [Maryland](https://extension.umd.edu/resource/lighting-indoor-plants), [Florida](https://gardeningsolutions.ifas.ufl.edu/plants/houseplants/light-for-houseplants/) |
| To the east or the west | Medium to bright: 100 to 500 | Maryland, [Illinois](https://extension.illinois.edu/houseplants/lighting) |
| To the south | Bright, 500 to 1000; close to it 4 to 6 hours of sun | Maryland |
| Near the window, not at it | One step less, within 3 metres of it; to the east or the west between the two, enough for plants of bright rooms and no more | ours, after [Illinois](https://extension.illinois.edu/houseplants/lighting), whose bands fall with the distance |
| Further into the room | Little behind a south window, too dark for any plant behind the others | the same |
| Outside | Full sun from 6 hours, part shade from 3, less is shade | the measure that places already use |

Ours: the verdict for each pair of plant and place (`FIT` in `shared/light.ts`); a window to the south-east or the south-west counts as one to the south; hours once written for a room count only where its side is not known. The hours of a balcony are worked out from its side and the latitude, by the height and the direction of the sun every ten minutes; under 10° above the horizon, or along the wall, it does not count (`shared/sun.ts`). In the southern half of the world north and south change places. Plants that live outside are never sent into a room, unless they stand in one. The others may go outside from May to September, when no night of the week ahead is colder than they bear; what stands in a room goes out only then, however hardy it is.

From indoors to the sun, a little more each day for two weeks: [Iowa State](https://yardandgarden.extension.iastate.edu/how-to/moving-indoor-plants-outside-summer) says 10 to 14 days, the [RHS](https://www.rhs.org.uk/plants/types/houseplants/moving-houseplants-outdoors) that even cacti can burn.

## Pruning and new plants

Months are those of the page: "spring" is March to May, "early spring" March and April, "summer" June to August, "late summer" August and September, "autumn" September to November; turned round in the south. Where a page says only "after flowering" or "while it flowers", the line says `ours:` and why. A plant without a line has no row in the app. How to take a cutting, and how long: the RHS on [softwood](https://www.rhs.org.uk/propagation/softwood-cuttings), [hardwood](https://www.rhs.org.uk/propagation/hardwood-cuttings) and [leaf cuttings](https://www.rhs.org.uk/propagation/leaf-cuttings). The cut of a succulent dries for 4 to 7 days first: [Illinois](https://extension.illinois.edu/blogs/hort-home-landscape/2015-06-04-propagating-succulents-and-cacti).

Gloves are named only for plants whose page says that the sap irritates the skin (`gloves` in `catalogue/sources.tsv`), which is not the same as being toxic to eat.

Ours: a job done is over until next year, also when it was done up to 60 days early; faded flowers, and the tips of basil, come again after 14 days in their season.

## Clean leaves

Dust takes light away: wipe with a damp cloth, RHS for [aspidistra](https://www.rhs.org.uk/plants/aspidistra/how-to-grow-aspidistras), [croton](https://www.rhs.org.uk/plants/codiaeum/growing-guide), [philodendron](https://www.rhs.org.uk/plants/philodendron/growing-guide), [moth orchid](https://www.rhs.org.uk/plants/phalaenopsis/growing-guide), [strelitzia](https://www.rhs.org.uk/plants/strelitzia/how-to-grow-strelitzia), and North Carolina for others. They say "occasionally" or "regularly"; once a month is ours, and so is doing the same for other large smooth leaves. Never for hairy ones.

## Looking for insects

Often, and on both sides of the leaves, while they are few: [Iowa State](https://yardandgarden.extension.iastate.edu/how-to/diagnosing-houseplant-problems-caused-insect-pests), [Illinois](https://extension.illinois.edu/blogs/good-growing/2022-01-14-houseplant-pests-and-how-manage-them), [Penn State](https://extension.psu.edu/pest-and-disease-problems-of-indoor-plants). No page we read gives a number of days: 14 is ours.

## Soil

Of each plant, from its page: `mix` in `catalogue/sources.tsv`. Without one, the usual of its type, ours. Where the RHS asks for loam-based compost for a houseplant, the list says houseplant soil: ours, because it is what shops have. Carnivorous plants never get ordinary soil or compost ([RHS](https://www.rhs.org.uk/plants/types/carnivorous/growing-guide)).

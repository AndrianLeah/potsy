# What is wrong with a plant, and holidays (checked 2026-12-26)

Facts behind "Something wrong?" and "Holidays". The wording is ours. The pages were read through a tool that sums them up: open a page again before relying on a fine detail. No source proposes a questionnaire: the questions, their order and the weights are ours.

## Sources

| Key | Page |
|---|---|
| RHS-leaf | https://www.rhs.org.uk/prevention-protection/leaf-damage-on-houseplants |
| RHS-poorly | https://www.rhs.org.uk/plants/types/houseplants/how-to-help-a-poorly-houseplant |
| RHS-grow | https://www.rhs.org.uk/plants/types/houseplants/growing-guide |
| RHS-overpot | https://www.rhs.org.uk/prevention-protection/overpotting |
| RHS-nutr | https://www.rhs.org.uk/prevention-protection/nutrient-deficiencies |
| RHS-hol | https://www.rhs.org.uk/plants/types/houseplants/holiday-care |
| RHS-gardenhol | https://www.rhs.org.uk/garden-inspiration/get-gardening/how-to-look-after-your-garden-on-holiday |
| CU (Clemson) | https://hgic.clemson.edu/factsheet/houseplant-diseases-disorders/ |
| ISU-env (Iowa State) | https://yardandgarden.extension.iastate.edu/how-to/diagnosing-houseplant-problems-improper-environmental-conditions |
| ISU-care | https://yardandgarden.extension.iastate.edu/how-to/how-care-houseplants |
| ISU-pest | https://yardandgarden.extension.iastate.edu/how-to/diagnosing-houseplant-problems-caused-insect-pests |
| ISU-move | https://yardandgarden.extension.iastate.edu/faq/recently-purchased-schefflera-has-begun-drop-leaves-why |
| UMD-diag (Maryland) | https://extension.umd.edu/resource/diagnose-indoor-plant-problems |
| UMD-over | https://extension.umd.edu/resource/overwatered-indoor-plants |
| UMD-salt | https://extension.umd.edu/resource/fertilizer-toxicity-or-high-soluble-salts-indoor-plants |
| UMD-pot | https://extension.umd.edu/resource/pot-bound-indoor-plants |
| UMD-low | https://extension.umd.edu/resource/low-light-impacts-indoor-plants |
| UMD-sun | https://extension.umd.edu/resource/excess-light-indoor-plants |
| UMD-winter | https://extension.umd.edu/resource/winter-indoor-plant-problems |
| UMD-veg | https://extension.umd.edu/resource/wilting-vegetable-plants |
| UC (California) | https://ipm.ucanr.edu/home-and-landscape/houseplant-problems/ |
| PSU-pest (Penn State) | https://extension.psu.edu/pest-and-disease-problems-of-indoor-plants |
| PSU-move | https://extension.psu.edu/before-the-first-frost-bringing-your-plants-indoors-for-winter |
| IL-care (Illinois) | https://extension.illinois.edu/houseplants/care |
| IL-repot | https://extension.illinois.edu/blogs/good-growing/2018-03-19-tips-repotting-houseplants |
| UF (Florida) | https://gardeningsolutions.ifas.ufl.edu/design/outdoor-living/vacation-plant-care/ |
| UGA (Georgia) | https://site.extension.uga.edu/forsyth/vacation-care-for-landscape-and-house-plants/ |
| USask (Saskatchewan) | https://gardening.usask.ca/articles-and-lists/articles-indoor-growing/watering-houseplants-while-on-vacation.php |

## The causes

One row for each cause the app knows (`CAUSES` in [trouble.ts](../../shared/trouble.ts)).

| Cause | What tells it apart | What to do | Source |
|---|---|---|---|
| `age` | One or a few old, low leaves; the rest is well | Take off those all yellow | RHS-leaf, ISU-env |
| `wet` | Wet soil, heavy pot; low leaves or old and new together yellow; may hang although wet; roots dark and soft | Let it dry, empty the saucer, check holes and roots, cut the rotten ones, fresh soil | UMD-over, RHS-poorly, CU |
| `dry` | Dry soil, light pot; low leaves first, crisp edges | Water until it drains. If it runs straight through, soak the pot, then let it drain | RHS-poorly, RHS-gardenhol, ISU-env |
| `light` | Thin, pale, stretched growth; low leaves drop | Closer to a window, wipe the leaves | RHS-poorly, UMD-low |
| `sun` | Pale patches, then brown, on the side facing the sun | Out of strong sun. Burnt parts stay: look at the new leaves | UMD-sun, ISU-env |
| `cold` | After a cold night or a draught, often sudden; may go on showing for up to a week | Away from draughts, doors, cold glass | RHS-leaf, ISU-care, UMD-diag |
| `heat` | Hangs in a hot afternoon on moist soil, and is up again in the evening | Shade at midday; if limp in the morning, look at soil and roots | UMD-veg |
| `air` | Dry tips and edges in winter, near a radiator | Away from it, near other plants, on damp pebbles with the pot above the water | ISU-env, RHS-leaf, RHS-grow |
| `lime` | Plants that do not bear lime: new leaves yellow between green veins; tips of the sensitive ones | Rainwater; lime-free soil | RHS-leaf, RHS-nutr, ISU-env |
| `fluor` | Tips of the plants that `sources.tsv` says mind fluoride; the app does not know whether the water has any, and says so | Rain or distilled water | The pages of each plant in `catalogue/sources.tsv` |
| `feed` | Pale old leaves, weak growth, long in the same soil | Feed while it grows, as the label says, on moist soil; or fresh soil | RHS-nutr, RHS-poorly |
| `salt` | White crust; tips and edges first | Take off the crust, run plenty of water through or renew the soil, feed less | UMD-salt, CU |
| `pot` | Roots out of the holes or in circles, dries fast | One size larger | UMD-pot, IL-repot |
| `moved` | Leaves drop in the weeks after a new pot or place | Keep it where it is, water by the soil, no feed | PSU-move, ISU-move, IL-repot |
| `rest` | Short days, no other damage | Water less, wait | ISU-care, UMD-winter, IL-care |
| `splash` | White or straw marks where water fell | Room-temperature water, on the soil | CU, RHS-leaf |
| `fungus` | Brown with a yellow edge, spots that merge | Take off those leaves, keep the rest dry, air, apart from the others | CU, PSU-pest, RHS-poorly |
| `mildew` | White dust or grey fuzz | Take off those parts and old flowers, more air | UMD-diag, PSU-pest |
| `gnats` | Tiny black flies from the soil | Let the soil dry between waterings, no standing water, no dead leaves | UC, ISU-pest |
| `whitefly` | Tiny white flies that flutter up | Apart; wash the leaves underneath | UC, ISU-pest, PSU-pest |
| `mealybugs` | White cotton where leaves join, or brown bumps that do not move | Apart; wipe or scrape off, wash, cut the worst | UC, ISU-pest |
| `mites` | Fine dots, thin webs | Apart; rinse both sides, cut the worst, less dry air | ISU-pest, UC, PSU-pest |
| `aphids` | Small ones crowded on new tips | Apart; a strong rinse, cut the worst tips | UC, ISU-pest |

- Left out: a pot far too big (RHS-overpot), leaf-shine sprays (RHS-leaf), bacteria and thrips (CU, UC): rarer, or treated the same way.
- RHS does not advise fungicides on house plants. The app names no product and no dose.
- Sources disagree on low yellow leaves: Clemson reads them as a lack of nitrogen or iron, RHS says iron shows on the youngest first. RHS is followed.
- No page says how long after a change of watering a plant gets better. The leaves already damaged never do (ISU-env, CU).

## What is ours

- The weights of the causes, and how much each thing the app knows moves them (`LIKELY` and `heard`). A finger in the soil today counts more than weeks of answers.
- The signs: moist in 3 of the last 5 looks; dry for long in half of the waterings; a night colder than the plant bears in the last 10 days; 30 °C in the last 3; a new pot in the last 5 weeks; water harder than the plant bears; under 3 hours of sun for who wants it, 5 or more for who does not.
- **Two weeks** until the app asks whether it helped, then until 60 days from when it was noted.
- After "too much water" the pot waits as those that like to dry out do, after "too little" it is asked about sooner, until someone says of that trouble that it did not help.

## Holidays

| Fact | Source |
|---|---|
| Out of direct sun and close together, pots dry more slowly | RHS-hol, RHS-gardenhol, UF, UGA |
| Water well just before leaving | RHS-hol, UF |
| Cacti and succulents need no extra water: the evening before, the app names them only if it is their time | RHS-hol |
| Roots that stay wet rot: no pot standing in water | ISU-care, IL-care |
| Most house plants bear a few days; one or two weeks in a cool room in winter | RHS-hol, RHS-grow |
| Over a couple of weeks, ask someone | RHS-hol, UF |

- RHS advises saucers of water as a reserve for outdoor pots in summer, Iowa never. The app says never: it is the safer of the two.
- Who will be thirsty, and when, comes from the prediction of each pot ([prediction.md](../prediction.md)), not from these figures.
- Pages that could not be read, and are not used: University of Minnesota, University of Missouri, Connecticut CAES.
- Not covered: the diseases of vegetables, a much larger field.

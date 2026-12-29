# Which sources can say how to care for a plant (checked 2026-12-29)

The owner asked for one care database joined from several sources, only authoritative ones. This page says which count, how much of our plants each covers, and what joining them gives. The build is in [../plans/9-care-sources.md](../plans/9-care-sources.md).

## Why

The app said "tap water is fine" of 180 of the 200 common plants. Not one had a source for it: in the first research `soft` was simply empty, and empty was shown as "fine". Two of those plants cite a page that says the opposite: NC State tells to avoid tap water for [spider plants](https://plants.ces.ncsu.edu/plants/chlorophytum-comosum/) and to use distilled water for [Dracaena marginata](https://plants.ces.ncsu.edu/plants/dracaena-marginata/), because of fluoride.

## What counts

| | Sources | Use |
|---|---|---|
| Yes | Peer-reviewed data; university extensions; national databases | A value may rest on it |
| Yes | Botanic gardens, the RHS | The same |
| No | Shops, blogs, apps, forums, and datasets that name no source | Never, not even as a second voice |

Three open "care datasets" were opened and left out:

| Dataset | Why not |
|---|---|
| [Plantfolio](https://github.com/Luminoid/plantfolio-common-plants), 980 plants, CC BY-NC-SA | Says itself that no horticultural or botanical professional maintains it; a script infers missing soil pH |
| [Plantascore](https://github.com/homoplantus/plantascore-data), 4,200 plants | Scores with no source for each value |
| [GrowSpot](https://github.com/ranson0318-dot/growspot-light-dataset), 5,112 plants, CC BY | Light only, one word a plant, no source in the file |

## Many plants at once

Measured on our 200 common plants, for how sour or limy a soil they bear:

| Source | What it adds | Licence | Of 200 | Of the 86 of indoor kinds |
|---|---|---|---|---|
| [EIVE 1.0](https://doi.org/10.5281/zenodo.7534792), peer-reviewed; we use its light, moisture and warmth already | `R`, from sour to limy soil, for 10,735 species | CC BY 4.0 | 99 | 13 |
| [FAO EcoCrop](https://github.com/OpenCLIM/ecocrop) | pH, temperature and salt limits of crops | to confirm | 70 | 8 |
| [USDA PLANTS](https://zenodo.org/records/15582023), archived by the Encyclopedia of Life | Tolerance of limy soil, shade and drought, lowest temperature, about 2,000 species | the archive says "not specified"; a work of the US government | 15 | 5 |

- Together 109 of 200, nearly all of them outdoor plants and vegetables. The bird of paradise is in none.
- **EIVE holds only for plants wild in Europe.** Of garden plants it repeats one figure: 5.4 for camellia, jasmine, lettuce and petunia alike. Take it only where Kew says the plant is native.
- The USDA site did not answer from here; the archive did.

## One plant at a time

| Source | What was checked |
|---|---|
| [NC State Plant Toolbox](https://plants.ces.ncsu.edu/) | 175 pages that our values already cite, all read; 132 say the soil's pH |
| [UF/IFAS](https://ask.ifas.ufl.edu/publication/FP563) | Tolerance of soils and of salt, on a sheet for each plant |
| [RHS](https://www.rhs.org.uk/plants/17807/strelitzia-reginae/details) | pH of each plant. Its pages are read one by one, never collected by a script |

What the pages of NC State and the values we have say of lime:

| | Of 200 | Indoor kinds |
|---|---|---|
| Minds lime, with a source | 20 | 13 |
| Wants acid soil only: likely minds it | 8 | 3 |
| Bears alkaline soil | 52 | 20 |
| Acid to neutral: open | 59 | 27 |
| Nothing yet | 61 | 23 |

So for 61 plants other pages must be found, and 67 need a second one. Pages to open for those, seen only in a search: the fluoride table in an [NC State bulletin](https://hortscans.ces.ncsu.edu/file/../uploads/d/o/does_pea_53ff9244b7e3a.pdf) and in the [Pacific Northwest handbook](https://www.pnwhandbooks.org/plantdisease/pathogen-articles/nonpathogenic-phenomena/fluorine-toxicity-plants); "Salt-Tolerant Plants for Florida" of UF/IFAS.

## The bird of paradise and hard water

| Source | Says |
|---|---|
| [UF/IFAS](https://ask.ifas.ufl.edu/publication/FP563) | Bears "slightly alkaline" soil; salt tolerance "poor" |
| [NC State](https://plants.ces.ncsu.edu/plants/strelitzia-reginae/), [RHS](https://www.rhs.org.uk/plants/17807/strelitzia-reginae/details) | Acid, neutral or alkaline soil |
| [Ask Extension](https://ask.extension.org/kb/faq.php?id=712967) | Not known whether it is sensitive to what is added to tap water |
| Shops and blogs | "Sensitive to hard water", with no source |

Nobody we trust says that hard water harms it, nor that it does not. What can be said: lime in the soil it bears, the salts that hard water leaves in a pot it bears badly. So rinse the pot, and try rainwater if the edges turn brown. "Fine" was wrong, and "never" would be too.

## What holds for every pot

- Trouble begins above 150 mg/L of alkalinity ([Penn State](https://extension.psu.edu/interpreting-irrigation-water-tests)). That is our `LIMY`, 15 French degrees.
- Hard water leaves salts that harm the plant: rinse every 4 to 6 months with three times the volume of the pot ([Maryland](https://extension.umd.edu/resource/mineral-and-fertilizer-salt-deposits-indoor-plants)).

## What was joined

Of the 268 common plants, on 2026-12-29: 1,926 lines, from 636 pages and some of our own notes.

| | With a source | With two or more | That do not agree |
|---|---|---|---|
| Light | 268 | 110 | 3 |
| Cold | 261 | 99 | 36 |
| Watering | 216 | 40 | 6 |
| Cats and dogs | 178 | 1 | 0 |
| Feeding, the months | 156 | 0 | 0 |
| Lime, salts or fluoride | 47 of the 114 of indoor kinds | | 0 |

- An American zone alone promises too much: of 75 plants that had nothing else, the British rating asks for shelter sooner for 30. The careful one stands. No plant is left out below −5 °C on a zone alone any more, and a test keeps it so; the 60 that still have only a zone all come in before that.
- Where the page of the species gives no rating, the one of a common garden form stands for it, and the address says which. *Brassica oleracea* is the kale here (H5), as in its watering; the cabbage (H6) and the Brussels sprout (H5) bear as much.
- Where one species holds crops that bear cold differently, each has a line of its own: broccoli (H2; a purple sprouting one H4, so they do not agree and the careful one stands), cauliflower (H3) and kohlrabi (H3) are varieties of *Brassica oleracea* here, though Kew has only the species. Pl@ntNet does not tell them apart: after a photo of a cabbage the app offers all of them. Radicchio is not one kind: 'Rossa di Treviso' is H3, 'Palla Rossa' and 'Pan di Zucchero' are H5, so the careful one stands for *Cichorium intybus*.
- Missouri Botanical Garden is a source we would trust, but its `robots.txt` keeps programs out of the Plant Finder: nothing of it was used.
- The first pages of Florida on foliage plants are read from the Internet Archive: the station that wrote them has closed its site.
- Filter jugs take out much of the calcium and hardly any fluoride: [a study of 2024](https://pubmed.ncbi.nlm.nih.gov/39505386/).

## Not confirmed

- That a soil's pH says how a plant bears hard water in a pot: lime in the water does make the pot less sour (Penn State), but the step to one plant is ours, and each value that rests on it must say so.
- The terms of EcoCrop. How many plants NC State has in all.
- Fluoride: Italy adds none to its tap water ([ISS](https://www.epicentro.iss.it/cavo_orale/nota)); but many of its springs hold some by nature, those of volcanic ground a lot.

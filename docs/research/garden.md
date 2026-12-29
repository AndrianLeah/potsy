# Vegetables, aromatic and medicinal plants: what the app needs

Checked 2026-12-25. "(search)" = seen only in a search summary, page not opened. Not legal advice.

## What changes in the app

1. Each planting has a place (pot, raised bed, ground) and, for crops, a sowing or transplant date that gives its stage.
2. Ground base: soil type (sand, loam, clay) × root depth × allowed depletion, emptied by ET0 × Kc, refilled by rain (exposed places only).
3. Pots and raised beds dry faster, with no published multiplier: start short and let answers learn it, per planting.
4. A plant with no Kc (basil, parsley, most herbs) borrows its family or type, and the app says so.
5. Our own calendar, in weeks from the frost dates computed from Open-Meteo history: see "The calendar of the app". No open official Italian one was found.
6. Garden extras: sow, transplant and harvest reminders, harvest log, plant family for rotation; quantities and spacing later.
7. Medicinal: no doses, recipes or "good for". Only identity, care, safety warnings and a link to the EMA monograph.
8. A photo result is a suggestion: never "edible", always confirmed by a person, look-alike warnings, poison centre number.
9. Cold alert from each plant's threshold and the forecast minimum: "bring inside" for pots, "cover" for ground.

## 1. Water

### Method (FAO-56)
| Point | Fact | Source |
|---|---|---|
| Crop water use | ETc = Kc × ET0. Stages: initial (soil evaporation dominates), development (Kc rises), mid-season (peak), late (Kc falls) | https://www.fao.org/4/x0490e/x0490e0b.htm |
| Soil reservoir | TAW = 1000 × (θFC − θWP) × root depth (mm); water before stress RAW = p × TAW | https://www.fao.org/4/x0490e/x0490e0e.htm |
| Heat correction | p = p(table) + 0.04 × (5 − ETc), kept within 0.1 to 0.8 | same |
| Standard conditions | Kc is for well-managed field crops in a subhumid climate; adjust for wind and humidity. Kc ini also depends on how often the soil is wetted | https://www.fao.org/4/x0490e/x0490e0b.htm |

### Coefficients, roots, depletion
Kc from Table 12 (https://www.fao.org/4/x0490e/x0490e0b.htm); root depth and p from Table 22 (https://www.fao.org/4/x0490e/x0490e0e.htm). Kc ini is the group value unless the crop has its own. p is at ETc ≈ 5 mm/day.

| Crop | Kc ini | Kc mid | Kc end | Root depth m | p |
|---|---|---|---|---|---|
| Tomato | 0.6 | 1.15 | 0.70–0.90 | 0.7–1.5 | 0.40 |
| Courgette | 0.5 | 0.95 | 0.75 | 0.6–1.0 | 0.50 |
| Lettuce | 0.7 | 1.00 | 0.95 | 0.3–0.5 | 0.30 |
| Pepper | 0.6 | 1.05 | 0.90 | 0.5–1.0 | 0.30 |
| Aubergine | 0.6 | 1.05 | 0.90 | 0.7–1.2 | 0.45 |
| Green bean | 0.5 | 1.05 | 0.90 | 0.5–0.7 | 0.45 |
| Onion (dry) | 0.7 | 1.05 | 0.75 | 0.3–0.6 | 0.30 |
| Carrot | 0.7 | 1.05 | 0.95 | 0.5–1.0 | 0.35 |
| Strawberry | 0.40 | 0.85 | 0.75 | 0.2–0.3 | 0.20 |
| Mint | 0.60 | 1.15 | 1.10 | 0.4–0.8 | 0.40 |
| Cucumber (fresh) | 0.6 | 1.00 | 0.75 | 0.7–1.2 | 0.50 |
| Potato | 0.5 | 1.15 | 0.75 | 0.4–0.6 | 0.35 |
| Spinach | 0.7 | 1.00 | 0.95 | 0.3–0.5 | 0.20 |
| Garlic | 0.7 | 1.00 | 0.70 | 0.3–0.5 | 0.30 |
| Cabbage | 0.7 | 1.05 | 0.95 | 0.5–0.8 | 0.45 |
| Broccoli | 0.7 | 1.05 | 0.95 | 0.4–0.6 | 0.45 |
| Cauliflower | 0.7 | 1.05 | 0.95 | 0.4–0.7 | 0.45 |
| Basil, parsley | not listed | | | | |

### Stage lengths, days (Mediterranean examples, Table 11, same page)
| Crop | Initial / development / mid / late | Planted |
|---|---|---|
| Tomato | 30 / 40 / 45 / 30 | April–May |
| Courgette | 20 / 30 / 25 / 15 | May–June |
| Lettuce | 20 / 30 / 15 / 10 | April |
| Pepper | 25–30 / 35 / 40 / 20 | April–June |
| Aubergine | 30 / 45 / 40 / 25 | May–June |
| Green bean | 20 / 30 / 30 / 10 | February–March |
| Onion | 15 / 25 / 70 / 40 | April |
| Carrot | 30 / 40 / 60 / 20 | February–March |

FAO says local observation beats this table. No strawberry row.

### Water a soil holds per 10 cm
From Table 19 (θFC − θWP) × 100 mm: https://www.fao.org/4/x0490e/x0490e0c.htm. 1 mm = 1 litre per m².

| Soil | Available water per 10 cm |
|---|---|
| Sand | 5–11 mm |
| Loamy sand | 6–12 mm |
| Sandy loam | 11–15 mm |
| Loam | 13–18 mm |
| Silt loam | 13–19 mm |
| Clay | 12–20 mm |

### Pots and raised beds against open ground
| Fact | Source |
|---|---|
| Containers dry faster: exposed sides evaporate. Plastic may still need water once or twice a day; unglazed ceramic dries faster than plastic | https://extension.colostate.edu/resource/container-gardens/ |
| Minimum pot: tomato 5 US gal (19 L); beet, carrot, lettuce 3 gal (11 L); most herbs 1 gal (4 L) or less | same |
| Raised beds dry faster than ground; on hard surfaces faster still, since roots cannot reach soil below | https://extension.umd.edu/resource/growing-vegetables-raised-beds |

No source gives a number for "how much faster".

## 2. Calendar

### Is there an open official calendar?
| Looked at | Result | Source |
|---|---|---|
| dati.gov.it | 0 datasets for "semina raccolta ortaggi" (one query) | https://www.dati.gov.it/opendata/api/3/action/package_search?q=semina+raccolta+ortaggi |
| CREA, regional services | no home-garden calendar found; Emilia-Romagna has crop sheets, PDF, licence not stated (search) | https://agricoltura.regione.emilia-romagna.it/educazione-alimentare/pubblicazioni/le-schede-dellorto-appendice/ |
| Wikibooks "Orto" | CC BY-SA 4.0, but no calendar and several crops missing | https://it.wikibooks.org/wiki/Orto |
| Open Garden (CC0), Growli (CC BY 4.0) | open, but US/UK based (search) | https://www.getgrowli.app/data |

So: write our own, per crop, with a source for each. The months below are a **cross-check only**: a private site, © reserved, not official: https://www.coltivarelorto.com/calendario-di-semina-semenzaio-ed-orto/

Months are numbers (4–6 = April to June). N = its "Centro Nord", S = its "Centro Sud". "Sow" = seedbed; where marked *, straight in the ground.

| Crop | Sow N / S | Transplant N / S | Harvest N / S |
|---|---|---|---|
| Tomato | 2–4 / 1–4 | 4–6 / 2–8 | 6–10 / 4–10 |
| Courgette | 2–4 / 1–3 | 5–6 / 4–8 | 6–10 / 4–11 |
| Lettuce | 2–3 / 1–3 | 2–6, 8–10 / 2–6, 8–11 | 3–12 / all year |
| Pepper | 1–4 / 1–4 | 3–6 / 3–8 | 5–11 / 4–11 |
| Aubergine | 2–4 / 1–4 | 4–7 / 3–8 | 6–11 / 4–11 |
| Green bean* | 3–6 / 4–10 | none | 4–9 / 4–10 |
| Winter onion | 8–9 / 8 | 3–5 / 2–5 | 3–6 / 3–5 |
| Carrot* | 1–10 / all year | none | 3–11 / all year |
| Basil | 1–4 / 1–4 | 4–6 / 3–9 | 4–10 / 4–11 |
| Cucumber | 2–4 / 1–4 | 4–6 / 4–8 | 5–10 / 5–11 |
| Potato* | 2–6 / 5–6, 9–10 | none | 6–9 / 3–9 |
| Spinach* | 2–6, 8–11 / 8–5 | none | 3–12 / 10–6 |
| Garlic* | 2–3 / 10–12 | none | 5–8 / 4–7 |
| Pea* | 1–5 / 9–1 | none | 3–8 / 2–6 |
| Parsley | 2–4 / 1–3 | 3–8 / 3–7 | 4–11 / 3–12 |
| Cabbage (cappuccio) | 2–4 / 1, 6–8 | 3–8 / 7–8 | 5–10 / 4–6, 9–12 |

### The calendar of the app

Checked 2026-12-26. `shared/crops.ts` holds these rows. Weeks are counted from the last frost of spring (seedbed, place) and from the first frost of autumn (autumn). Crops that die in the frost (tomato, pepper, aubergine, the gourds, bean, maize, basil) count from the last frost of a late year, one in ten; the others from the usual one.

| Crop | Start | Seedbed | Place | Autumn | Ready after days | Sources |
|---|---|---|---|---|---|---|
| Solanum lycopersicum | bed | -7 … -4 | +1 … +9 |  | 65–80 from planting out | UNH, VCE, Clemson, CSU |
| Capsicum annuum | bed | -8 … -6 | +2 … +13 |  | 60–75 from planting out | UNH, VCE, Clemson, CSU |
| Solanum melongena | bed | -8 … -5 | +2 … +13 |  | 60–80 from planting out | UNH, VCE, Clemson, CSU |
| Solanum tuberosum | set |  | -2 … +4 |  | 90–125 from sowing | UNH, VCE, Clemson, CSU |
| Cucurbita pepo | straight |  | +2 … +9 | goes on until -17 | 50–60 from sowing | UNH, CSU, VCE, Clemson |
| Cucurbita maxima | straight |  | +2 … +10 |  | 90–120 from sowing | UNH, CSU, VCE, Clemson |
| Cucumis sativus | straight |  | +1 … +9 | goes on until -15 | 50–60 from sowing | UNH, CSU, VCE, Clemson |
| Cucumis melo | bed | -2 … -1 | +2 … +10 |  | 75–85 from sowing | UNH, VCE, Clemson, CSU |
| Citrullus lanatus | straight |  | +2 … +12 |  | 80–100 from sowing | USU, CSU, VCE, Clemson |
| Phaseolus vulgaris | straight |  | 0 … +7 | goes on until -14 | 50–60 from sowing | UNH, VCE, Clemson, CSU |
| Lathyrus oleraceus | straight |  | -6 … -3 |  | 60–80 from sowing | Montana, VCE, CSU, Clemson |
| Vicia faba | straight |  | -5 … -1 |  | 70–100 from sowing | PSU, NCSU, RHS-beans, PSU-autumn |
| Lactuca sativa | bed | -9 … -7 | -4 … +3 | -10 … -4 | 40–70 from sowing | UNH, VCE, Clemson, CSU |
| Cichorium intybus | bed | -6 … -5 | 0 … +2 | -9 … -7 | 60–90 from sowing | USU-chicory, Wisconsin-salads |
| Cichorium endivia | straight |  | -3 … -1 | -17 … -13 | 52–95 from sowing | USU, Purdue, Wisconsin-salads |
| Spinacia oleracea | straight |  | -6 … -1 | -12 … -7 | 40–60 from sowing | UNH, VCE, UMD, CSU, Montana |
| Beta vulgaris | straight |  | -4 … +14 | -11 … -6 | 50–60 from sowing | UNH, UMD, VCE, Purdue, CSU |
| Eruca vesicaria | straight |  | -4 … +7 | -12 … -4 | 21–40 from sowing | UMD, Wisconsin-rocket |
| Brassica oleracea | bed | -10 … -8 | -4 … +2 | -15 … -10 | 60–90 from planting out | UNH, VCE, Clemson, Montana |
| Brassica oleracea var. italica | bed | -10 … -8 | -4 … +2 | -14 … -11 | 60–80 from planting out | UNH, VCE, Montana, UMD |
| Brassica oleracea var. botrytis | bed | -10 … -8 | -4 … -1 | -17 … -12 | 50–80 from planting out | UNH, VCE, UMD-cauliflower, UMD |
| Brassica oleracea var. gongylodes | straight |  | -4 … +2 | -16 … -10 | 45–60 from sowing | UNH, Montana, UMD |
| Raphanus sativus | straight |  | -4 … +2 | -9 … -3 | 25–30 from sowing | UNH, VCE, Clemson, CSU, Purdue |
| Daucus carota | straight |  | -4 … +7 | -19 … -12 | 60–80 from sowing | Montana, UMD, VCE, Clemson, CSU |
| Apium graveolens | bed | -12 … -10 | 0 … +4 |  | 125 from sowing | UNH, PSU, Montana, USU-celery |
| Petroselinum crispum | straight |  | -3 … +1 |  | 60–75 from sowing | UNH, USU, PSU, UMD |
| Coriandrum sativum | straight |  | 0 … +8 |  | 60 from sowing | USU-coriander, UC-coriander |
| Anethum graveolens | straight |  | +2 … +8 |  | 42–56 from sowing | Alabama-dill, USU-dill |
| Allium cepa | bed | -14 … -12 | -4 … +2 |  | 100–120 from sowing | UNH, VCE, Clemson, CSU |
| Allium sativum | set |  | -4 … 0 | -3 … +1 | 250–270 from sowing | UMD, VCE, UMD-garlic |
| Allium porrum | bed | -14 … -12 | -4 … 0 | -26 … -16 | 70–120 from planting out | UNH, VCE, UMD-leeks |
| Zea mays | straight |  | 0 … +13 |  | 80–95 from sowing | USU, CSU, VCE, Clemson |
| Ocimum basilicum | bed | -6 … -4 | +2 … +10 |  | 42 from sowing | UNH, PSU, UMD-basil |

Sources: [UNH](https://extension.unh.edu/resource/growing-vegetables-when-plant-your-vegetable-garden-fact-sheet), [VCE](https://www.pubs.ext.vt.edu/426/426-331/426-331.html), [Clemson](https://hgic.clemson.edu/factsheet/planning-a-garden/), [CSU](https://extension.colostate.edu/resource/vegetable-planting-guide/), [USU](https://extension.usu.edu/yardandgarden/research/suggested-vegetable-planting-dates-for-utah.php), [Montana](https://extension-store.montana.edu/montguides/can-i-grow-that-here-vegetable-seed-and-transplant-schedules-for-garden-or-container), [PSU](https://extension.psu.edu/programs/master-gardener/counties/philadelphia/hotline/master-gardeners-philadelphia-planting-guide), [NCSU](https://plants.ces.ncsu.edu/plants/vicia-faba/), [RHS-beans](https://www.rhs.org.uk/advice/grow-your-own/features/sowing-broad-beans), [PSU-autumn](https://extension.psu.edu/programs/master-gardener/counties/allegheny/news/fall-vegetables-with-succession-planting), [USU-chicory](https://extension.usu.edu/yardandgarden/research/chicory-in-the-garden.php), [Wisconsin-salads](https://hort.extension.wisc.edu/articles/growing-salad-greens-wisconsin/), [Purdue](https://ag.purdue.edu/department/hla/extension/extension-publications-library/ext-pubs/ho-66-w.html), [UMD](https://extension.umd.edu/resource/when-plant-vegetables), [Wisconsin-rocket](https://hort.extension.wisc.edu/articles/arugula), [USU-celery](https://extension.usu.edu/yardandgarden/research/celery-in-the-garden), [USU-coriander](https://extension.usu.edu/yardandgarden/research/cilantro-coriander-in-the-garden.php), [UC-coriander](https://ucanr.edu/site/mg-sonoma/cilantro-and-coriander), [Alabama-dill](https://www.aces.edu/blog/topics/lawn-garden/grow-more-dill/), [USU-dill](https://extension.usu.edu/yardandgarden/research/dill-in-the-garden), [UMD-garlic](https://extension.umd.edu/resource/growing-garlic-home-garden/), [UMD-leeks](https://extension.umd.edu/resource/growing-leeks-home-garden), [UMD-basil](https://extension.umd.edu/resource/growing-basil-home-garden), [UMD-cauliflower](https://extension.umd.edu/resource/growing-cauliflower-home-garden/).

What is ours, not the sources':
- Most ends of a window, and the autumn weeks, were worked out from calendar dates: Virginia (zone 7a, frosts taken as 20 April and 20 October) and Maryland (15 April, 25 October). Where the two differ the earlier autumn was taken, because their autumns are mild.
- The seedbed is the week of planting out minus the age of the seedlings by UNH.
- Weak: chicory, endive, celery, parsley, coriander and dill. Their windows were widened by a week or more where a source gave a single one.
- Bean, courgette and cucumber go on being sown from spring into the summer until the week written there.
- Seedlings from a shop count as 35 days old; a seed put straight in its place needs 42 more than a seedling where the days count from planting out.
- A day on which less than 2 mm evaporate counts for less, in proportion: in winter little grows. Not for garlic, whose days have a winter in them.
- What was picked here before corrects the days for the same plant, with the source as one voice among the last three.

### In the open ground
Days until a check = share × water the soil holds × depth of the roots ÷ (Kc × 3.5 mm). From FAO: Kc, share and the smaller root depth of section 1; the soil is the middle of its range, loam until someone says otherwise. Chard has the row of table beet. Chicory, endive, rocket, kohlrabi and the herbs have no row: Kc of "small vegetables" and the roots of a lettuce; leek those of an onion.
Ours: a seed drinks from the first 10 cm and the roots reach their depth halfway to the harvest; a raised bed is 30 cm deep; nobody pours more than 25 mm at once (about an inch, the weekly watering most extension pages advise), so a deep-rooted crop is asked about sooner than FAO's theory says.
Rain in the ground takes back as many days as it brings water. In a pot 10 mm are enough to fill it.

### Rotation
A family should wait 3 to 4 years before it comes back to the same soil, 5 or more if it can: [Iowa State](https://yardandgarden.extension.iastate.edu/how-to/crop-rotation-vegetable-garden). RHS groups by kind of crop, in 3 or 4 years, and lets cucurbits, salads and sweetcorn go anywhere, only not too often: [RHS](https://www.rhs.org.uk/vegetables/crop-rotation). The app warns for 3 years, by family, and only in the open ground: pots get new soil (that fresh soil needs no rotation is our reading; no source says it in so many words).

### Frost dates
| Point | Fact | Source |
|---|---|---|
| Data | Open-Meteo history: daily minimum, ERA5 from 1940 (~25 km), ERA5-Land from 1950 (~11 km), adjusted with a 90 m elevation model | https://open-meteo.com/en/docs/historical-weather-api |
| Meaning | "Median last frost" = half the years have a later one; a 1-in-10 date is safer | https://extension.missouri.edu/media/wysiwyg/Extensiondata/Pub/pdf/agguides/pests/ipm1033.pdf (search) |
| Margin | planting out is typically 2–4 weeks after the last air frost | https://www.rhs.org.uk/garden-jobs/when-to-plant-out-tender-plants-avoiding-late-frosts |

Our method (not from a source): for the home's coordinates, take the last spring day at or below 0 °C in each of 20–30 years, then the median and the 9-in-10 date. A grid cell misses frost hollows and balconies: before planting out, the app looks at the forecast too.

## 3. What garden apps offer beyond watering

| App | Offers, and what reviewers ask | Source |
|---|---|---|
| GrowVeg | sowing and planting e-mails from local climate, calendar to harvest, rotation by plant family and past years, succession, spacing, plant counts; paid after a 7-day trial | https://www.growveg.com/garden-planner-intro.aspx |
| Planter (iOS 4.7, 2.4K) | bed layout, spacing, companions, planting times, seeds needed per bed; a 10-review sample asks for varieties, clearer task reminders, fruit trees | https://apps.apple.com/us/app/planter-garden-planner/id1542642210?see-all=reviews&platform=ipad |
| Seed to Spoon (iOS 4.8, 9.3K) | local planting dates, companions, log with expected harvest, frost and heat alerts; complaints: tracking limit, price, clutter | https://apps.apple.com/us/app/seed-to-spoon-garden-planner/id1312538762 |
| Seedtime (iOS 4.7, 450) | seeding, transplant and harvest dates, succession, task lists, journal; reviewers praise the automatic dates | https://apps.apple.com/us/app/seedtime-garden-planner-app/id6496536815 |
| Fryd | sowing calendar and reminders, companions, bed planner, harvest (maker's page) | https://fryd.app/en |

## 4. Medicinal plants

### EMA monographs
| Point | Fact | Source |
|---|---|---|
| Reuse | copying allowed, also commercial, if EMA is credited on each copy; third-party content excluded. Not a Creative Commons licence | https://www.ema.europa.eu/en/about-us/legal-notice |
| What it is | scientific opinion on a herbal *substance and preparations* used in medicinal products (basis of the package leaflet), not on a home-grown plant | https://www.ema.europa.eu/en/human-regulatory-overview/herbal-medicinal-products/european-union-monographs-list-entries |
| Levels | "well-established use" (efficacy data) and "traditional use" (safety data, plausible efficacy) | same |

### What an app may safely say
| Point | Fact | Source |
|---|---|---|
| Legal line | a substance "presented as having properties for treating or preventing disease" is a medicinal product (Directive 2001/83, art. 1(2), search) | https://eur-lex.europa.eu/eli/dir/2001/83/2022-01-01/eng |
| Implied claims | it counts if an average consumer would infer it (case C-319/05, search) | https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:62005CJ0319 |

Our reading: say "has an EU monograph" and link it; do not summarise uses or doses.

### Photo recognition and look-alikes
| Fact | Source |
|---|---|
| 25 real poisoning-centre cases, 6 apps: 38% to 74% correct (Pl@ntNet 72%); authors: not reliable enough (search) | https://doaj.org/article/4f635fcddb1a4f95a8073f3b2d2f4771 |
| 11 potentially toxic species: 5 were called edible by at least one app (search) | https://informahealthcare.com/doi/epub/10.1080/15563650.2023.2237282 |
| Colchicum is confused with wild garlic and saffron. Niguarda poison centre: do not eat what you cannot identify; do not induce vomiting or drink milk; 02 6610 1029, 24 h | https://www.ospedaleniguarda.it/news/leggi/colchico-o-non-colchico |
| Mandrake eaten as wild chard or borage (ISS report, search) | https://www.iss.it/documents/20126/45616/16_34_web.pdf/0e10478b-ef61-11ab-4dd5-3a918a80b15d?t=1581099230573 |
| Pl@ntNet API terms: no liability for accuracy; nothing on edibility or toxicity | https://my.plantnet.org/terms_of_use |

## 5. Cold: thresholds for "bring it inside tonight"

| Plant | Warn below | What the source says | Source |
|---|---|---|---|
| Basil | 10 °C | leaves damaged at 50 °F (search) | https://extension.illinois.edu/herbs/basil |
| Tomato, pepper (young, in pots) | 10 °C | bring in at night below 50 °F | https://extension.umd.edu/resource/planting-vegetable-transplants |
| Aubergine | 10 °C | plant out once nights stay above 50 °F (search) | https://extension.umn.edu/vegetables/growing-eggplant/ |
| Tomato, pepper, cucurbits | 10 °C | better above 10 °C; general planting out above 7 °C | https://www.rhs.org.uk/garden-jobs/when-to-plant-out-tender-plants-avoiding-late-frosts |
| Lemon | 5 °C | some are fine as low as 5 °C | https://www.rhs.org.uk/fruit/citrus/grow-your-own |
| Lime / kumquat / calamondin | 10 / 7 / 13 °C | minimum to keep them at | same |
| Geranium (Pelargonium) | 5 °C | minimum | https://www.rhs.org.uk/advice/in-month/january/greenhouse,-conservatory-and-houseplants |
| Echeveria, Aeonium | before frost (about 2 °C is our margin) | safer indoors; Sempervivum and Sedum usually survive outside | https://www.rhs.org.uk/plants/types/cacti-succulents/houseplants/growing-guide |
| Epiphyllum cacti | 10 °C | most do not survive below (search) | https://www.rhs.org.uk/plants/epiphyllum/growing-guide |
| Rosemary | -5 °C in pots (our margin) | hardy, H4–H5 (search) | https://www.rhs.org.uk/herbs/rosemary/grow-your-own |

Default for any other plant: its RHS rating (https://www.rhs.org.uk/advice/rhs-hardiness-rating): H1a above 15 °C; H1b 10–15; H1c 5–10; H2 1–5 (no frost); H3 -5 to 1; H4 -10 to -5, pots more at risk.

## Not confirmed

- Any number for how much faster pots or raised beds dry; water held by potting mix.
- Kc for single pots or widely spaced plants; any Kc, root depth or p for basil, parsley and most herbs and medicinal plants.
- An official or openly licensed Italian calendar; strawberry and chard months; the calendar above against an official source.
- A published Italian method or data for last frost dates.
- Official Italian text of EMA monographs, and whether parts of one are third-party content.
- How AIFA or the Ministry of Health treat herbal information in apps; the medical-device side was not studied.
- Edibility warnings shown inside Pl@ntNet's own app or site.
- Cold minimums for plants not listed (sage, mint, olive, bay, orange).
- Fryd rotation and spacing; app reviews are small samples from the US store, none Italian.

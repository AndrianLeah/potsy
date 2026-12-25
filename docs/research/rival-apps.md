# Houseplant apps: rivals, user voice, watering science (checked 2026-12-25)

Quotes are kept to short fragments; everything else is paraphrased. "nf" = not found.

## 0. What decides the design
- No fixed calendar. A reminder should mean "go and check", with a one-tap "still wet" that lengthens the interval.
- No validated formula for indoor drying time was found. Learn each pot's interval from the household's own answers.
- The top complaints are money (paywall, trial traps), then wrong watering advice. A free family app removes the first.
- Real shared care is rare: found only in Planta (Premium) and self-hosted tools.

## 1. Main apps

### Ratings (App Store lookup API; Google Play pages with gl=IT)
| App | App Store IT | App Store US | Google Play | Last release | Source |
|---|---|---|---|---|---|
| Planta | 4.55 / 2,470 | 4.75 / 115,113 | 4.0 / 21.3K | 2026-12-21 (iOS) | https://itunes.apple.com/lookup?id=1410126781&country=us , https://play.google.com/store/apps/details?id=com.stromming.planta |
| Greg | 4.4 / 15 | 4.59 / 20,861 | 3.8 / 8.6K | 2026-10-25 | https://itunes.apple.com/lookup?id=1512912236&country=us , https://play.google.com/store/apps/details?id=greg.io.care_app_android |
| Blossom | 4.39 / 793 | 4.61 / 68,766 | 4.2 / 186K | 2026-12-17 | https://itunes.apple.com/lookup?id=1487453649&country=us , https://play.google.com/store/apps/details?id=com.conceptivapps.blossom |
| PictureThis | 4.64 / 43,767 | 4.8 / 1,126,207 | 4.3 / 815K | 2026-12-24 | https://itunes.apple.com/lookup?id=1252497129&country=us , https://play.google.com/store/apps/details?id=cn.danatech.xingseus |
| PlantIn | 4.46 / 4,322 | 4.56 / 231,454 | 4.1 / 136K (ads) | 2026-11-04 | https://itunes.apple.com/lookup?id=1527399597&country=us , https://play.google.com/store/apps/details?id=com.myplantin.app |
| Plant Parent (same maker as PictureThis) | 4.54 / 6,858 | 4.68 / 93,713 | 4.4 / 117K | 2026-12-21 | https://itunes.apple.com/lookup?id=1612792132&country=us , https://play.google.com/store/apps/details?id=com.plantparentai.app |
| Flora (FloraSense) | 4.47 / 17 | 4.66 / 2,684 | nf | 2026-12-22 | https://itunes.apple.com/lookup?id=1556133160&country=us |
| Gardenia | 3.8 / 184 | 4.27 / 2,057 | nf | **2017-12-04, stale** | https://itunes.apple.com/lookup?id=1135246410&country=us |
| Florish (new) | 0 ratings | nf | nf | 1.0, 2026-10-13 | https://itunes.apple.com/search?term=Florish&country=it&entity=software |
| Vera (Bloomscape) | **not in store** | **not in store** | **404** | - | https://itunes.apple.com/lookup?id=1474870193&country=us , https://play.google.com/store/apps/details?id=us.crema.vera (the page https://bloomscape.com/vera/ still advertises it) |
| PlantNet (ID only, free) | 4.71 / 3,945 | nf | 4.6 / 265K | 2026-12-11 | https://play.google.com/store/apps/details?id=org.plantnet |

### Price and paywall
| App | Price (Italian store unless said) | Behind the subscription | Source |
|---|---|---|---|
| Planta | month €8.49-9.99; 3 months €18.49-19.99; year €20.99-47.99 (US year $35.99-47.99) | Light meter, plant ID, Dr. Planta, Care Share, care tasks beyond watering | https://apps.apple.com/it/app/id1410126781 , https://getplanta.com/offer/planta_offer_12m |
| Greg | €6.99-49.99, periods not labelled; US text says $29.99 a year | Water amount, watering reminders, light gauge, seasonal updates (store text; reviews confirm reminders are paid) | https://apps.apple.com/it/app/id1512912236 , https://apps.apple.com/us/app/id1512912236 |
| Blossom | year €59.99-79.99; month €5.99; week €4.99-7.99 | Unlimited ID, disease ID, water calculations, **reminders**, AI botanist | https://apps.apple.com/it/app/id1487453649 |
| PictureThis | Pro €3.99-44.99 (mostly €34.99), periods not labelled | Unlimited ID, advice, diagnosis | https://apps.apple.com/it/app/id1252497129 |
| PlantIn | week €5.99-11.99; month €9.99; year €22.99; lifetime €22.99-59.99 (also odd €99/€119 items) | Not itemised on the page | https://apps.apple.com/it/app/id1527399597 |
| Plant Parent | €3.99-34.99; lifetime €69.99 | Unlimited disease ID, experts, reminders for unlimited plants | https://apps.apple.com/it/app/id1612792132 , https://apps.apple.com/us/app/id1612792132 |
| Flora | €4.49 month; year €19.99-69.99 | nf | https://apps.apple.com/it/app/id1556133160 |

### Sharing, offline, reminder logic
- **Planta** schedule uses plant type, light and distance from window, pot size and material, drainage, soil, humidity, temperature, AC/heater, season, live weather. https://getplanta.com/article/how-does-planta-know-when-my-plant-needs-water
- Planta: snooze with "soil still wet" or add an extra watering and "the schedule will learn"; repeated snoozes trigger a warning; can reset (page dated 2025-11-20). https://getplanta.com/discover/getstartedwithplanta . A user says snoozing did not change it: https://apps.apple.com/us/app/id1410126781
- Planta Care Share: family or a sitter see tasks completed in real time; Premium. https://play.google.com/store/apps/details?id=com.stromming.planta , https://getplanta.com/offer/planta_offer_12m
- Apple Family Sharing (of the purchase, not the plants) is flagged on Planta and PlantIn listings (URLs above).
- **Greg**: precision watering, reminders, indoor light gauge. https://apps.apple.com/us/app/id1512912236 . Snooze learning: only search snippets of greg.app posts (site returns 403), unconfirmed.
- **Blossom**: water calculator, reminders, plants grouped by room. **PlantIn**: water calculator, AR light meter, care notifications. **PictureThis**: watering reminders and tracking. (store URLs above)
- Shared plants in Greg, Blossom, PictureThis, PlantIn, Plant Parent: nf.
- Offline: none of the pages read advertises it. A Plant Parent user reports "no offline mode" (2025-10-20): https://itunes.apple.com/gb/rss/customerreviews/page=2/id=1612792132/sortby=mostrecent/json

## 1b. Open / self-hosted
| Project | Licence | Last release | Notes | Source |
|---|---|---|---|---|
| HortusFox (1.7k stars) | MIT | v6.5, 2026-12-24 | Multi-user, locations, tasks, history, calendar, chat, REST API, Pl@ntNet ID, weather; needs PHP 8.3 + MariaDB + SMTP + cron | https://github.com/danielbrendel/hortusfox-web |
| Plant-it (1.4k) | GPL-3.0 | 1.0.1, 2026-01-07 | Now an Android app; a **logger**, deliberately gives no advice; development "slowed down" | https://github.com/MDeLuise/plant-it |
| dhrandy/plants (9) | MIT | beta, pushed 2026-10-03 | One Docker container, SQLite, multi-user; Done/Snooze/Skip, photo timeline | https://github.com/dhrandy/plants |
| Adaptive Plant (116) | MIT | v1.2.5, 2026-11-22 | Home Assistant; interval shortens if you water early, lengthens if you snooze | https://github.com/Big-Xan/adaptive_plant |
| OpenSprout (4) | AGPL-3.0 | pushed 2026-08-24 | PWA, logs, journal | https://github.com/sparshsam/opensprout |
| My Plants (124) | AGPL-3.0 | pushed 2026-08-01 | React Native watering reminders | https://github.com/benmotyka/myplants-app |
| happy-plants (297) | BSD-3 | release 2019 | effectively stale | https://github.com/morkro/happy-plants |
| plantfolio-common-plants | **CC BY-NC-SA 4.0** | v1.11.0, pushed 2026-12-19 | JSON of 980 plants: intervals, light, toxicity (EN/ES/ZH, no Italian). Usable only non-commercially, share alike; accuracy not vetted by botanists | https://github.com/Luminoid/plantfolio-common-plants |

**Asked for in issues**
- HortusFox: external plant database (#361, most reactions: 6) https://github.com/danielbrendel/hortusfox-web/issues/361 ; watering history per plant (#574) /issues/574 ; "watered" should tick the matching task (#543) /issues/543 ; table of all plants (#486) /issues/486 ; map of where plants are (#459) /issues/459 ; Apprise notifications (#487) /issues/487
- Plant-it: better species data (#218, #108, #589) https://github.com/MDeLuise/plant-it/issues/218 ; other login methods (#204) /issues/204 ; a slimmer deployment (#279) /issues/279

## 2. What people praise and hate

**Method (rough).** 1,764 App Store reviews dated 2025-01-01 to 2026-12-23 (most recent pages, US/GB/IT) for Planta, Greg, Blossom, PictureThis, PlantIn, Plant Parent: 910 rated 1-3 stars, 854 rated 4-5. Themes counted by English/Italian keywords, so counts overlap and are approximate; not a random sample. Feed pattern: `https://itunes.apple.com/{us|gb|it}/rss/customerreviews/page=N/id={appId}/sortby=mostrecent/json`

| Complaint (of 910 low reviews) | Mentions | Share |
|---|---|---|
| Price, subscription, paywall | 485 | 53% |
| Trial, charge, refund, cancel | 315 | 35% |
| Ads / upsell pop-ups | 70 | 8% |
| Watering advice wrong / overwatering | 62 | 7% |
| Wrong identification | 60 | 7% |
| Lost data, login, sync | 60 | 7% |
| Notifications (spam or missing) | 43 | 5% |
| Bugs, crashes | 34 | 4% |
| Tedious with many plants (narrow keywords, undercounts) | 2 | <1% |

Praise (of 854 high reviews): identification 155, easy/organised 71, diagnosis 68, photos/progress 52, reminders 45, family/sharing words 19 (mostly not about the feature), community 15.

Short voices:
| Theme | Fragment | Link |
|---|---|---|
| Overwatering | Planta "will have u over watering" (2026-09-18) | https://itunes.apple.com/us/rss/customerreviews/page=1/id=1410126781/sortby=mostrecent/json |
| No override | Greg "does not allow you to alter" the schedule (2026-09-20) | https://itunes.apple.com/us/rss/customerreviews/page=1/id=1512912236/sortby=mostrecent/json |
| Batch | Greg wants "check off in bulk" (2025-07-26) | https://itunes.apple.com/us/rss/customerreviews/page=3/id=1512912236/sortby=mostrecent/json |
| Lost data | Greg: "All my history lost" (2026-07-26) | https://itunes.apple.com/us/rss/customerreviews/page=1/id=1512912236/sortby=mostrecent/json |
| Family | Plant Parent lifetime, "Cannot share" with wife (2025-10-25) | https://itunes.apple.com/gb/rss/customerreviews/page=2/id=1612792132/sortby=mostrecent/json |
| Paywall | Blossom water advice "locked behind a paywall" (2026-01-17) | https://itunes.apple.com/us/rss/customerreviews/page=1/id=1487453649/sortby=mostrecent/json |
| Overload | PlantIn "too many tasks" (2026-07-24) | https://itunes.apple.com/us/rss/customerreviews/page=4/id=1527399597/sortby=mostrecent/json |
| Stale overdue (IT) | Plant Parent shows "compiti scaduti" despite following it (2026-11-09) | https://itunes.apple.com/it/rss/customerreviews/page=1/id=1612792132/sortby=mostrecent/json |
| Positive | Planta user organises "142 plants" (2026-10-09) | https://itunes.apple.com/us/rss/customerreviews/page=1/id=1410126781/sortby=mostrecent/json |

**Reddit** (archive api.pullpush.io, 92 comments 2025-01 to 2026-09; several queries timed out; rough): many like an app as memory and then check the soil themselves; critics say schedules drown plants; a few dislike paywalls and spam.
- "for a reminder of what's alive" (not the schedule): https://www.reddit.com/r/IndoorGarden/comments/1srwwef/anyone_here_managing_20_plants_without_losing/ohi1ywv/
- Uses Planta to be reminded, "Then I go around checking": https://www.reddit.com/r/IndoorGarden/comments/1srwwef/anyone_here_managing_20_plants_without_losing/ohicgnm/
- Planta "chronically known" for pushing overwatering: https://www.reddit.com/r/plantclinic/comments/1qeei1i/why_is_my_anthurium_drying_up/nzwr2si/
- Schedules "will actually kill your plant": https://www.reddit.com/r/IndoorGarden/comments/1tc3lgg/is_there_a_plant_watering_reminder_app_that/ollee6h/
- Liked an app that does not "constantly spam reminders": https://www.reddit.com/r/IndoorGarden/comments/1towtjp/what_is_the_best_plant_identifier_app/oo4pynb/

**Refused to load:** reddit.com (403, and blocked for the search tool), greg.app (403), extension.umn.edu (403), hgic.clemson.edu (403), help.greg.app (no connection). Google Play review lists were not scraped.

## 3. Why people stop, why they return (evidence only)
- No study of plant-app abandonment found.
- General self-tracking (CHI 2016, 193 surveyed; activity, money, location): reasons include the effort of logging, data concerns, unreliable data, guilt, having learned enough. https://pmc.ncbi.nlm.nih.gov/articles/PMC5428074/
- One blogger with 93 plants: setup took about two hours, then ignored daily notifications and deleted the app (2023, old). https://www.janeperrone.com/blog/2023/9/20/plant-apps
- Return hooks seen in reviews/comments: reminders as memory, diagnosis, photo/notes diary, list organisation, bulk tick-off wanted. Holiday: Planta promotes Care Share for plant sitters. https://apps.apple.com/us/app/id1410126781
- No evidence found about "all done" screens, care-by-who history or seasonal tips raising retention.

## 4. Watering and care science

| Point | Guidance | Source |
|---|---|---|
| No schedule | Water "when they need it", not on a schedule (updated 2023-03-10) | https://extension.umd.edu/resource/watering-indoor-plants |
| Why | Type, temperature, humidity, light, pot size, plant size, mix, drainage all change it | https://extension.illinois.edu/houseplants/watering |
| Finger | about 2 in / 5 cm (UMD, Illinois); about 1 in (UConn) | above; https://homegarden.cahnr.uconn.edu/factsheets/houseplant-watering-recommendations |
| Weight | Dry pots weigh much less; "Drier pots feel lighter" | https://www.rhs.org.uk/plants/types/houseplants/growing-guide |
| Skewer | Only a user tip found (soil sticking = still moist); UVM describes a no-soil-sticks check | https://www.uvm.edu/extension/news/houseplant-care-during-winter-months |
| Pot | Unglazed clay dries faster than plastic/glazed; oversize pots stay wet | UConn, Illinois |
| Heat | Faster drying when warm and near heat sources, "often the case" in winter | UConn |
| Winter heating | Pots can dry faster as heating lowers humidity; cool rooms need less | RHS growing guide |
| Amount | Water until it drains; empty saucer (UConn: within about an hour) | UMD, UConn, Illinois |
| Bone-dry pot | Soak in a sink until bubbles stop, drain | UConn |
| Water | Room temperature | UConn, RHS |
| Holiday | Winter, cool room: a week or two without water is fine | RHS growing guide |
| Dormancy | Winter "quiescence": slower growth, less water, no feed or repot unless necessary | UVM |
| Fertiliser | March-September; none in winter | https://extension.umd.edu/resource/fertilizer-indoor-plants . RHS differs: feed March-October, winter at most monthly |
| Repot | Every 2-3 years, in spring, pot 5-10 cm wider | RHS growing guide |
| Pests | Fungus gnats, red spider mite, mealybug, scale (also aphids, whitefly, thrips) | RHS growing guide; https://extension.umd.edu/resource/diagnose-indoor-plant-problems (2025-02-05) |
| Winter pests | Spider mites (dry air), fungus gnats (overwatering) | UVM |

**Too much vs too little** (https://www.rhs.org.uk/plants/types/houseplants/how-to-help-a-poorly-houseplant ; https://extension.umd.edu/resource/overwatered-indoor-plants)
| Too little | Too much |
|---|---|
| Wilting, crispy brown edges, flowers drop, **older lower** leaves yellow first | **Old and new** leaves yellow together, brown mid-leaf, mould, stem rot, dark mushy roots; wilting too (easy to mistake for thirst) |

**Estimating drying time**
- No published, validated method for home pots from light + pot + weather was found.
- Closest: ISHS study: available water (pot volume x holding capacity range) / daily evapotranspiration; measured 7-91 g per pot per day; humidity 70 vs 40% or 5 vs 15 °C cut it by up to 50%. It was about transport, not homes, and has no light term. https://ishs.org/ishs-article/644_39/
- Online calculators multiply days by factors for mix, pot, size, humidity; no validation shown. https://completecalculators.com/calculators/houseplant-care/soil-dry-down-time-calculator
- Sensible for the app (my inference): start from a per-species range, adjust for pot material/size and season, then let "wet/dry" answers dominate.

**Misting, meters, sensors**
- Misting: humidity gain ends in minutes (https://extension.psu.edu/humidity-and-houseplants); "not an effective way" (https://yardandgarden.extension.iastate.edu/faq/air-our-home-extremely-dry-winter-should-i-mist-houseplants). RHS still says frequent spraying can help.
- Meters: an Extension expert (2022, opinion, no tests) says probably less accurate than a finger. https://ask.extension.org/kb/faq.php?id=799752 . Illinois: may not be reliable.
- Capacitive sensors (2025 lab study, 4 sensors, 3 substrates): usable range, accuracy varies, need calibration per substrate. https://pmc.ncbi.nlm.nih.gov/articles/PMC11902863/
- University test of cheap resistive probes: nf.

## 5. Children and toxicity
- Only study found: 30 children aged 5-6 used iNaturalist and Plant Parent in a school vegetable garden; engagement reported up; no control group, not houseplants, weak journal. https://ijarped.com/index.php/journal/article/download/3574/3566/10704
- Evidence on streaks or plant personalities for children and plant care: nf. Greg auto-gives names to plants (user review, https://apps.apple.com/us/app/id1512912236).
- Kids write that they cannot pay (Greg, PictureThis, PlantIn reviews, RSS feeds above).
- Toxic to cats and dogs (ASPCA): golden pothos and peace lily (mouth burning, drooling, vomiting); spider plant is non-toxic.
  https://www.aspca.org/pet-care/aspca-poison-control/toxic-and-non-toxic-plants/golden-pothos , .../peace-lily , .../spider-plant
- ASPCA is about pets, not children; do not present "pet safe" as "child safe".
- Italy emergency: Centro Antiveleni Niguarda, 24h, **02 6610 1029** (also 112). https://www.ospedaleniguarda.it/servizi-al-paziente/numeri-utili
- Christmas plants: mistletoe berries, holly, poinsettia can harm. https://www.ospedaleniguarda.it/news/leggi/a-natale-non-puoi-la-doppia-faccia-delle-piante-tipiche-delle-feste
- Reuse terms of ASPCA data were not checked.

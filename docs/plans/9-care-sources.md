# One care database, joined from sources we trust

> **For agentic workers:** use superpowers:executing-plans to carry this out task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** every piece of care advice rests on one or more authoritative sources, says when they do not agree, and says when there are none. Asked for by the owner on 2026-12-29, after the app called hard water fine for a bird of paradise.

**Architecture:** `catalogue/sources.tsv` becomes the database: one line for each plant, value and source, so a value may have several. A script joins the lines by the rules below and checks `shared/common.ts` against them. The app carries only the result.

**Tech stack:** nothing new.

**Spec:** [../research/care-sources.md](../research/care-sources.md)

**Status:** approved by the owner on 2026-12-29, who also asked for published studies and official guidelines, and for advice that steps down from the species to something more general where nobody studied it.

## Global constraints

The "Rules for every step" of [../plan.md](../plan.md), all of them. Above all: every value has a source that was opened, in our own words; no doses, no remedies; for cats and dogs no source means "unknown".

## How sources are joined

| They | The app says |
|---|---|
| Agree, two or more | The value |
| Are only one | The value; the line in the database says that it stands alone |
| Do not agree | The more careful value, and that sources do not agree |
| Are none | What holds for its genus, else its family, else its type, and which of these it is; else nothing. Never that it is fine |

A value worked out from another (lime from the soil's pH) is marked `ours:` with the reason, and never overrules one that was written.

## Tasks

- [x] **1. No advice without a source.** "Tap water is fine" is gone. Where the water is known to be hard, every pot hears that lime stays in it and how to rinse it out.
- [x] **2. The database.** `catalogue/sources.tsv` holds several sources for one value and the day each was read; `catalogue/join.ts` makes one value of them. The tests refuse a value with no source, two that disagree without saying so (`apart`), and any site that is not a university, public research, a botanic garden, the RHS or, for pets, a poison centre.
- [x] **3. Water, for the common plants.** Lime, salts and fluoride, each on its own, and which water helps against each: a filter jug takes out lime, hardly fluoride. 47 of 114 plants of indoor kinds have a word on it, of their own or of their genus; of the others the family or the type speaks, and where none does, only what holds for every pot is said.
- [ ] **4. A second source.** Done for the light of 108 plants, the watering of 40, the cold of 41. Where it disagrees with the first both stay, and the careful one stands: 26 plants. Open: feeding, which has one source for each plant that has any, and the other plants, first those whose cold rests on an American zone alone.
- [x] **5. More plants.** 65, so 265 in all: *Felicia amelloides* and the ones most kept that were missing. Their light, cold and pets are from NC State, 19 of them with a second voice from Florida. Watering is there only for the 13 whose page says how; the others take that of their family or type.
- [ ] **6. The other 370,000.** Not built. Their genus, their family and their type speak for them, as today. EIVE says lime only of plants wild in Europe, which mostly grow in the ground; the archive of USDA PLANTS has 15 of our 200; the terms of EcoCrop are not confirmed.
- [x] **7. On the page of a plant:** where its advice comes from, one tap away (`shared/basis.ts`, from `catalogue/brief.ts`), and "the sources do not agree" where it is so. What nobody wrote is called our own estimate.

- [x] **8. Light in a room, by plant.** Hours of direct sun are the wrong question in a room: nobody can tell them, and 0 made a bright room dark. A room keeps the side its window faces; each plant says whether it stands at the window, near it or further in. Until it does, it counts as at the window.
- [x] **9. A little rain.** Between "it rains on it" and "it does not", a balcony where some rain is blown in: three tenths of it count.
- [x] **10. Sun by the season.** The hours of sun of a balcony are not asked any more: they are worked out from the side it faces and the latitude of the town, for every day of the year (`shared/sun.ts`). Who sees that a house or a tree stands in front corrects them, for summer and for winter.

## Review focus

- A value that rests on an empty field.
- A page that was cited but not opened.
- A figure that EIVE repeats for garden plants.

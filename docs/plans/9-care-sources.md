# One care database, joined from sources we trust

> **For agentic workers:** use superpowers:executing-plans to carry this out task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** every piece of care advice rests on one or more authoritative sources, says when they do not agree, and says when there are none. Asked for by the owner on 2026-12-29, after the app called hard water fine for a bird of paradise.

**Architecture:** `catalogue/sources.tsv` becomes the database: one line for each plant, value and source, so a value may have several. A script joins the lines by the rules below and checks `shared/common.ts` against them. The app carries only the result.

**Tech stack:** nothing new.

**Spec:** [../research/care-sources.md](../research/care-sources.md)

**Status:** task 1 done; the others wait for the owner's yes.

## Global constraints

The "Rules for every step" of [../plan.md](../plan.md), all of them. Above all: every value has a source that was opened, in our own words; no doses, no remedies; for cats and dogs no source means "unknown".

## How sources are joined

| They | The app says |
|---|---|
| Agree, two or more | The value |
| Are only one | The value; the line in the database says that it stands alone |
| Do not agree | The more careful value, and that sources do not agree |
| Are none | What holds for its genus or its type, and that it does; else nothing. Never that it is fine |

A value worked out from another (lime from the soil's pH) is marked `ours:` with the reason, and never overrules one that was written.

## Tasks

- [x] **1. No advice without a source.** "Tap water is fine" is gone. Where the water is known to be hard, every pot hears that lime stays in it and how to rinse it out.
- [ ] **2. The database.** Several sources for one value, the date each was read, and a test that refuses a value with none, or two that disagree without saying so.
- [ ] **3. Water, for the 200 common plants.** Lime, salts and fluoride, each on its own, and which water helps against each: a filter jug may not take out all three, to be looked up. First the plants whose own page contradicts us (spider plant, dracaenas), then the 86 of indoor kinds.
- [ ] **4. A second source** for watering, light, cold and feeding of the common plants. Where it disagrees with the first, both stay.
- [ ] **5. More plants.** First those of the home that have no values of their own, such as *Felicia amelloides*, then the most kept ones that two sources describe.
- [ ] **6. The other 370,000.** Lime from EIVE for plants wild in Europe; cold, shade and lime from USDA PLANTS; temperatures from EcoCrop, if its terms allow. Shown as where the plant grows, not as care someone wrote.
- [ ] **7. On the page of a plant:** where its advice comes from, one tap away, and "sources do not agree" where it is so.

## Review focus

- A value that rests on an empty field.
- A page that was cited but not opened.
- A figure that EIVE repeats for garden plants.

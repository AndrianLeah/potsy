# Houseplant app: a catalogue for almost every plant

Checked 2026-12-25 with page reads and small API queries, before any download. What was then made of it: [../../catalogue/README.md](../../catalogue/README.md). Adds to `data.md`. "(search)" = seen only in a search summary. Not legal advice.

## What to use

1. **Catalogue and start values: WCVP** (CC BY 4.0, 84 MB): accepted names, synonyms, family, life form, habitat climate.
2. **Our own cited rules** turn life form + climate into soil dryness, light and cold. Where a species has neither, it takes the commonest of its genus, then of its family. The app says it is an estimate.
3. **EIVE** (CC BY 4.0) overrides them with moisture, light and temperature for European plants.
4. **Italian names:** Wikidata (CC0), GBIF, Italian Wikipedia titles, Pl@ntNet `lang=it`; else show the scientific name and let the user rename.
5. **Use tags** (medicine, food): World Checklist of Useful Plant Species (CC BY 4.0, PDF only).
6. **Pet toxicity:** no open authoritative list. Small own list with a source per plant; no entry reads "unknown", never "safe".

## 1. Names and life form

| Source | What it gives | Count | Licence | Files / API | URL |
|---|---|---|---|---|---|
| **WCVP** (Kew) | Names, synonyms, family, distribution, `lifeform`, `climate` | 368,929 accepted species ([query](https://api.checklistbank.org/dataset/2232/nameusage/search?rank=species&status=accepted&limit=0), v16.0 of 2026-06-04) | [CC BY 4.0](https://api.gbif.org/v1/dataset/f382f0ce-323a-4091-bb9f-add557f3a9a2); distribution rows say CC BY 3.0, Kew as rights holder | `wcvp.zip` 84 MB, `wcvp_dwca.zip` 84 MB, 2026-06-04, no key; redistributable with credit | https://sftp.kew.org/pub/data-repositories/WCVP/ |
| **GBIF backbone** | Names, IDs, vernacular names | not checked | [CC BY 4.0](https://api.gbif.org/v1/dataset/d7dddbf4-2cf0-4f39-9b2a-bb099caae36c) | 926 MB, frozen [2023-08-28](https://hosted-datasets.gbif.org/datasets/backbone/current/); API answers without key. GBIF now defaults to Catalogue of Life XR (search) | https://data-blog.gbif.org/post/catalogue-of-life-taxonomic-backbone/ |

WCVP's fields are real. Raw records read through ChecklistBank (`/dataset/2232/verbatim/{key}`, inside `dynamicProperties`):

| Species | lifeform | climate |
|---|---|---|
| Aloe vera | succulent perennial | desert or dry shrubland |
| Ocimum basilicum | annual or subshrub | seasonally dry tropical |
| Monstera deliciosa | liana | wet tropical |
| Epipremnum aureum | climber | wet tropical |
| Lavandula angustifolia | subshrub | temperate |
| Solanum lycopersicum | scrambling subshrub | wet tropical |

- Life form follows a modified Raunkiær system; climate is the "Habitat type of the taxon, derived from published habitat information" ([rWCVPdata](https://matildabrown.github.io/rWCVPdata/reference/wcvp_names.html)). It is where the species grows wild, not a care instruction.
- Not every record is filled. Small sample on 2026-12-25 through ChecklistBank, 66 accepted species: life form 58%, climate 71%, at least one of the two 73%. Rough: groups of neighbouring records from the first 99,000 only, and the service then limited the requests. To be counted on the whole file.

## 2. Italian and English common names

| Source | Coverage found | Licence | URL |
|---|---|---|---|
| Wikidata `P1843` | English: 35,053 items with an IPNI ID (all ranks). Italian: count timed out; 1 of 20 houseplants (`data.md`) | [CC0](https://www.wikidata.org/wiki/Wikidata:Licensing) | https://query.wikidata.org/ |
| Italian Wikipedia | 6,005 plant species items (with a POWO ID) have an article; how many titles are common names is unknown | link is in Wikidata; article text is CC BY-SA | same |
| GBIF vernacular (`ita`) | 3 of 6: basilico, potos, lavanda vera; none for aloe, tomato, monstera | per source dataset (`data.md`) | https://api.gbif.org/v1/species/2927096/vernacularNames |
| iNaturalist `locale=it` | 11 of 20, the best of the three tried (`data.md`) | names not checked for bulk reuse | `data.md` |

No open source checked covers Italian well. Ship the merged names and let the family add their own.

## 3. Water need, moisture, light, cold

| Source | Fields | Species | Licence | Files / date | URL |
|---|---|---|---|---|---|
| **EIVE 1.0** | Soil moisture, light, temperature (0-10), nitrogen, reaction | 14,835 taxa; moisture 14,714, light 14,054, temperature 14,496 (search) | [CC BY 4.0](https://zenodo.org/api/records/7534792) | XLSX 16.1 MB (+0.4, 2.9 MB), 2023-01-13 | https://zenodo.org/records/7534792 |
| Tichý et al. 2023 (alternative) | Ellenberg-type moisture, light, temperature, more; includes an Italian source (search) | count not confirmed | [CC BY 4.0](https://zenodo.org/api/records/7427088) | XLSX 19.5 MB, 2022-11-07 | https://zenodo.org/records/7427088 |
| Pignatti et al. 2005 (Italy) | Light, temperature, moisture and others | not confirmed | not confirmed | in R package TR8 (search) | https://search.r-project.org/CRAN/refmans/TR8/html/pignatti.html |
| **Permapeople** | Water requirement, light, USDA hardiness | "8,500+ plants" ([home](https://permapeople.org/)) | [CC BY-SA 4.0](https://permapeople.org/knowledgebase/api-docs.html), non-commercial use free | API only, 100 per page, 2,500 calls/hour; **needs an account and key**; fields not on every plant for sure | https://permapeople.org/knowledgebase/api-docs.html |
| USDA PLANTS | Characteristics incl. minimum temperature | about 2,000 species + 500 cultivars with characteristics (search); North American conservation plants | CC0 / not copyrighted (search) | ASCII export (search) | https://catalog.data.gov/dataset/plants |
| Trefle | see `data.md` | | | the [2020 dump](https://github.com/treflehq/dump) is archived, ODbL | `data.md` |
| PFAF | Edible and medicinal plants | over 8,000 | conflicting: CC BY and CC BY-NC-SA (search) | database is sold (search) | https://pfaf.org/user/cmspage.aspx?pageid=136 |
| OpenFarm | Crops | | | **servers shut down April 2025** (search) | https://farm.bot/blogs/news/sunsetting-openfarm |
| FAO Ecocrop | Temperature, rain, light for crops | 2,568 (search) | not confirmed | discontinued about 2015 (search) | https://en.wikipedia.org/wiki/Ecocrop |
| RHS | Care advice | | no open licence found (search) | none | https://www.rhs.org.uk/ |

- Ellenberg-type values describe where a plant grows in European vegetation, not pot care, and miss most tropical houseplants.
- Permapeople share-alike: keep it in its own table with its own licence.
- Cold tolerance for ornamentals: no open species-level source confirmed; estimate from WCVP climate.

## 4. Toxicity for cats and dogs

**No open, authoritative, reusable list was found.**

| Source | Status | URL |
|---|---|---|
| ASPCA | Closed: "You must not copy, download, reproduce, republish, reuse, distribute..." without written permission. Link only | https://www.aspca.org/about-us/legal-information |
| Bio-Vet pet-food-safety | Data CC BY 4.0; 48 house/garden plants; says its vets reviewed it (not checked); names in English and Russian; 1 star; cites ASPCA among sources | https://github.com/Bio-Vet/pet-food-safety |
| Growli table | Says CC BY 4.0 but is built from ASPCA, with no permission stated. **Do not use** | https://www.getgrowli.app/data/plant-toxicity |
| TPPT (Agroscope) | 844 species, human and rodent/aquatic toxicity, not dogs or cats; XLSX 1.4 MB, 2018; commercial use needs permission (search) | https://www.agroscope.admin.ch/en/toxic-plants-phytotoxin-tppt-database |
| CliniTox (Zurich) | Site did not answer | https://www.vetpharm.uzh.ch/clinitox/index.htm |
| Italian sources | No open dataset surfaced (one search) | |

## 5. Uses and recognition

**World Checklist of Useful Plant Species** (Kew, 2020): 40,292 species; categories Animal Food, Environmental Uses, Fuels, Gene Sources, Human Food, Invertebrate Food, Materials, Medicines, Poisons, Social Uses; CC BY 4.0; published as a PDF, so it must be parsed. https://knb.ecoinformatics.org/knb/d1/mn/v2/object/doi:10.5063%2FF1CV4G34 . "Poisons" is not a pet-safety flag.

**Pl@ntNet**
- Recognises **84,710 species** ([homepage counter](https://plantnet.org/en/)).
- Answer: ranked species with score, `bestMatch`, `gbif.id` (not on every result), common names in the `lang` asked ([docs](https://my.plantnet.org/doc/api/identify)).
- So it can return far more species than any care list: store all of WCVP, match by scientific name and synonyms. GBIF IDs may be old backbone keys (inference).

## Not confirmed

- WCVP: exact share of accepted species with life form and climate filled; Kew's own page (refused the request).
- Italian name counts in Wikidata (timeouts, then rate limit).
- Which species Pl@ntNet can return (no list checked; the list endpoints need a key or were not looked up); family field in its answer; which languages `/v2/languages` offers (needs a key).
- EIVE taxa counts seen only in a search summary; Tichý and Pignatti counts; Pignatti licence; any newer Italian indicator values.
- USDA PLANTS licence and fields (site timed out); PFAF current licence (site unavailable); TPPT, RHS, FAO Ecocrop terms; CliniTox terms.
- Size of the Useful Plants PDF.

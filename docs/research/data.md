# Houseplant app (family, Italy): free and legal data

Researched 2026-12-25. Every fact has its URL. "(search)" = seen only in a search summary, page not opened or not readable. Not legal advice.

## Verdict
- **Weather:** Open-Meteo (free, no key, CC BY 4.0); MET Norway as fallback.
- **Water:** no national hardness API found. Ask the user for one number (from the bill or the utility's page), with a source and date. Milan is the exception: CC BY open data with an API.
- **Plants:** own hand-checked list (about 40-150 species, cited), Italian names typed by hand. Wikidata/GBIF for IDs and synonyms only.
- **Photo ID:** Pl@ntNet free (500/day). Gemini free tier is not allowed for an app used in the EEA.
- **Pictures:** Wikimedia Commons CC0 / CC BY / CC BY-SA, stored with author, licence, source URL.

## 1. Weather

### Open-Meteo
| Point | Term | Source |
|---|---|---|
| Free limits | under 10,000 calls/day, 5,000/hour, 600/min; 300,000/month | https://open-meteo.com/en/terms |
| Non-commercial | includes "apps that do not have subscriptions or advertising" | same |
| Licence | CC BY 4.0: "You must include a link next to any location Open-Meteo data are displayed" | https://open-meteo.com/en/licence |
| Attribution | `<a href="https://open-meteo.com/">Weather data by Open-Meteo.com</a>` | same |
| Key | none for non-commercial; `apikey` "Only required to commercial use" | https://open-meteo.com/en/docs/geocoding-api |
| Variables | `temperature_2m`, `relative_humidity_2m`, `vapour_pressure_deficit`, `shortwave_radiation` (daily `_sum`), `daylight_duration`, `sunshine_duration`, `et0_fao_evapotranspiration` | https://open-meteo.com/en/docs |
| Forecast | default 7 days, max 16 | same |
| Geocoding | `https://geocoding-api.open-meteo.com/v1/search?name=Bologna&language=it&countryCode=IT`; data from GeoNames | https://open-meteo.com/en/docs/geocoding-api |
| GeoNames licence | CC BY 4.0 (credit it too) | https://www.geonames.org/about.html |

### Fallback: MET Norway (https://api.met.no/doc/TermsOfService)
- CC BY 4.0, attribution required. Under 20 requests/s.
- Identifying User-Agent with app/domain name and contact (403/blocking risk without). A public repo should make each installer set their own.
- Honour `Expires` / `If-Modified-Since`; coordinates max 4 decimals; mobile apps "must not retrieve new data" while not in use.
- No geocoding in what was checked.

### What outdoor weather says about a plant indoors
| Signal | Use indoors | Source |
|---|---|---|
| Room relative humidity | Poor: "Outdoor RH is a poor indicator of indoor RH" (r = 0.55; absolute humidity r = 0.96; 16 Boston homes, 2014) | PubMed 23710826, https://pubmed.ncbi.nlm.nih.gov/23710826 |
| Room temperature | Weak in the cold season: r = 0.40, slope 0.04 (r = 0.91 when warm) | same |
| Light | Season and weather yes, level no: varies with "weather, seasons of the year, shade from trees" and the window; "decreases rapidly with increasing distance" | https://extension.umd.edu/resource/lighting-indoor-plants (2023-03-10) |

Window bands (same UMD page): north 25-100 fc, east/west 100-500, south 500-1000, unshaded south bay/sunroom >1000; outdoor direct sun about 10,000 fc. US latitudes; treat as rough.

Design: ask window direction and distance per plant; use daylight/radiation as a season factor; if room humidity matters, let the user type a hygrometer reading. Outdoor VPD and ET0 are for balcony plants only (inference).

## 2. Tap water

### Law
| Point | Content | Source |
|---|---|---|
| D.Lgs. 18/2023 art. 18 (text in force from 2025-07-19) | Utility informs users online and at least yearly (bill or app): quality incl. indicator parameters, price, consumption, link to the site | https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:decreto.legislativo:2023-02-23;18 |
| Allegato IV, point A | Online: latest results (not older than 1 year, unless monitoring is rarer); **hardness**, Ca, Mg, K; history up to 10 years on justified request | same (Allegato IV) |
| Art. 18(4) | Utilities send this to CeNSiA via AnTeA at least half-yearly; first time "non oltre il 12 gennaio 2029" | same |
| EU Directive 2020/2184, art. 17 and Annex IV | Same duties: online information; yearly; hardness, Ca, Mg, K | https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32020L2184 |
| Hardness value | Italian table: 15-50 °F, a *recommended minimum* for softened/desalinated water, not a general limit | https://lab-to.camcom.it/media/events/attachment/Slide_Vittone_FFSycU8.pdf |

The law requires publication, not a machine-readable format (none seen in art. 18 / Allegato IV).

### National dataset or API
- **None found** with hardness by municipality. dati.gov.it CKAN query "durezza acqua" returned 1 unrelated set (lakes): https://dati.gov.it/opendata/api/3/action/package_search?q=durezza+acqua
- AnTeA (ISS) is the intended national system; its ISS page shows no public portal, download or API: https://www.iss.it/en/antea-chi-siamo . Public consultation "from 2026" was announced (search), not confirmed live.
- Regional access completed late 2025 (search): https://www.acquadiqualita.it/it/news/intervista-a-mario-cerroni-gennaio-2026.php
- ARERA, ISPRA, Ministero della Salute: no such dataset surfaced (searches, not exhaustive).

### Large utilities
| | Milano (MM) | Bologna (Hera) |
|---|---|---|
| Form | Comune open data, CSV + JSON + CKAN datastore API, 2018-2026 | Web page (lookup by town/street), bill, "Acquologo" app (search) |
| Granularity | 4 zones (NE, NW, SE, SW), monthly; a second set maps street numbers to zones | Per municipality/street; report gives provincial means |
| Program-readable | **Yes** | Only by hand |
| Reuse | **CC BY** | Forbidden: reproduction "espressamente vietate" without written permission |
| Nov 2026 / 2025 | hardness 26-33 °F, pH 7.5-7.7, conductivity 467-572 µS/cm, sodium 16-19 mg/l, residual chlorine 0.05-0.06 mg/l, fluoride <0.15 | 2025 province mean: hardness 27 °F, pH 7.7, chloride 18 mg/l |

- Milan data: https://dati.comune.milano.it/dataset/ds2970_analisi-dell-acqua-2026 ; zones: https://dati.comune.milano.it/dataset/ds1827_analisi-dellacqua-civici-aggregati-per-zone-mm
- API example: `https://dati.comune.milano.it/api/3/action/datastore_search?resource_id=d5e9b818-3b05-4c7f-8169-ff9348243150` (resource id changes each year)
- Hera values: https://www.gruppohera.it/gruppo/sostenibilita/non-solo-bilancio-di-sostenibilita/in-buone-acque/dati-qualita-acqua ; terms: https://www.gruppohera.it/note-legali
- Aggregators (e.g. acquedottoitalia.it) exist; licence and accuracy not checked. Do not build on them.

### Units
- 1 °f = 10 mg/L CaCO3 (= 10 ppm): https://it.wikipedia.org/wiki/Durezza_dell%27acqua ; same page: 1 °dH = 1.79 °f.
- USGS classes (mg/L CaCO3): soft 0-60, moderately hard 61-120, hard 121-180, very hard >180: https://www.usgs.gov/special-topics/water-science-school/science/hardness-water

### Test strips
- Coarse steps only. Hach: "Test strips should not be used when an exact hardness value is required" (steps 0, 25, 50, 120, 250, 425 ppm): https://mena.hach.com/parameters/hardness
- Price example: Macherey-Nagel Aquadur, 100 strips, **42.44 EUR + VAT**, steps in °dH (4, >7, >14, >21): https://www.levanchimica.it/prodotto/cm0091220/ . Other EU listings about 30-53 EUR per 100 (search). No Italian consumer-shop price in °f confirmed.
- No independent accuracy study found.

### Which houseplants suffer
| Water issue | Plants / advice | Source |
|---|---|---|
| Softened (sodium) | Never: salts "highly toxic to plants and so should never be used" | https://www.rhs.org.uk/plants/types/houseplants/growing-guide |
| Softened | Avoid for houseplants | https://extension.umd.edu/resource/watering-indoor-plants (2023-03-10); https://extension.psu.edu/water-softening-video |
| Fluoride | Dracaena "very sensitive"; avoid high-perlite soil and superphosphate; pH 6.0-6.5 | https://hgic.clemson.edu/factsheet/dracaena/ (1999) |
| Fluoride, chlorine | "Corn Plant, Ti Plant, Spider plant"; stand water several days | https://ucanr.edu/sites/default/files/2024-11/404261.pdf |
| Fluoride | Accumulates over time | RHS houseplant guide (above) |
| Chlorine | Toxic to some plants; stand 24 h. Calathea tolerates tap water after 24 h | RHS guide; https://www.rhs.org.uk/plants/calathea/growing-guide |
| Hard / alkaline | Acid-lovers (ericaceous, e.g. indoor azalea): use rainwater | RHS guide |

Standing water does not remove fluoride or dissolved salts (inference; only chlorine is said to leave).

## 3. Plant data

| Source | Alive / free limit / key | Licence; store and republish? | Italian; houseplants | URL |
|---|---|---|---|---|
| Perenual | Yes; 100/day; species IDs 1-3000 only; disease IDs 1-100; key | Proprietary, "personal purposes"; no duplicate/public display unless allowed; no robots/data extraction. **Not for open source** | No Italian seen | https://perenual.com/subscription-api-pricing ; https://perenual.com/terms-of-service |
| Trefle | Yes (repo pushed 2026-12-19); 60 req/min; token | Compilation CC BY 4.0, "each upstream source keeps its own licence"; images own credit. Storable with credit | Care-field coverage for houseplants not checked | https://trefle.io/about ; https://trefle.io/terms |
| OpenPlantbook | Site up; "FREE... always"; account + key; about 200/day (search) | **No terms or licence found** on public pages. Ask before storing/republishing | Sensor thresholds (light, moisture); not checked | https://open.plantbook.io/ |
| Permapeople | Yes; 180/min, 2,500/h; key | CC BY-SA 4.0 (share-alike); free only non-commercial | Permaculture focus (inference) | https://permapeople.org/knowledgebase/api-docs.html |
| Pl@ntNet API | Identification, not care data (section 4) | | | https://my.plantnet.org/pricing |
| Plant.id / Kindwise | 100 free credits once, then from 0.05 EUR | Paid service | Mostly houseplants/ornamentals for plant.health | https://www.kindwise.com/pricing |
| GBIF | API answers, no key for name lookup | Records CC0 / CC BY / CC BY-NC per dataset (search) | Italian names patchy: 5/20 | https://techdocs.gbif.org/en/openapi/v1/species |
| Wikidata | Yes, no key | **CC0**: store and republish freely | 1/20 with Italian common name (P1843) | https://www.wikidata.org/wiki/Wikidata:Licensing |
| iNaturalist | Yes, no key | Photos default CC BY-NC, per photo | Italian names 11/20 | https://help.inaturalist.org/en/support/solutions/articles/151000169918-can-i-use-the-photos-and-sounds-that-are-posted-on-inaturalist- |
| RHS | Website, no open API found | No open licence found; catalogue bans scraping. Cite and link, do not copy | English | https://collections.rhs.org.uk/terms-of-use (search) |
| Missouri Botanical Garden | Website | "may not be re-published in print or electronic form without permission" | English | https://www.missouribotanicalgarden.org/conditions |
| ASPCA toxic list | Website | Personal, non-commercial; "must not copy... republish" without written permission (modified 2026-10-28). **Do not import**; link to it | English | https://www.aspca.org/about-us/legal-information |

Italian-name test (own run, 2026-12-25, 20 common houseplants, API queries to query.wikidata.org, api.gbif.org, api.inaturalist.org with `locale=it`): Wikidata P1843 1/20, GBIF 5/20, iNaturalist 11/20.

### Open care datasets
| Dataset | Licence | Caveat | URL |
|---|---|---|---|
| plantfolio-common-plants (980) | CC BY-NC-SA 4.0 | NC + share-alike; "not maintained by horticultural or botanical professionals"; no Italian | https://github.com/Luminoid/plantfolio-common-plants |
| plantascore-data | CC BY 4.0 | Repo created 2026-12, 1 star; provenance of values not documented in README; EN/FR names | https://github.com/homoplantus/plantascore-data |

**Recommendation:** our own list of 40-150 species. Facts written in our own words with a cited URL per field group (UMD, Clemson, RHS as references); no copied text or tables. Release it CC0 or CC BY. None of the open sets is verified enough for watering or pet-toxicity advice.

## 4. Photo recognition

| Option | Free limit | Terms | Source |
|---|---|---|---|
| **Pl@ntNet** | 500 identifications/day, resets 00:00 UTC; 20 concurrent; one account per person | Commercial use allowed within limit; photos "not stored"; query history (timestamps, image URLs) kept; "Powered by Pl@ntNet" appreciated | https://my.plantnet.org/pricing ; https://my.plantnet.org/terms_of_use |
| Pl@ntNet disease (`/v2/diseases/identify`) | Same quota | "only a limited list of species and pathologies"; do not rely on it for houseplants | https://my.plantnet.org/doc/api/diseases |
| Kindwise plant.health | 100 credits once | 548 classes; vendor claims 73% top-3 | https://www.kindwise.com/plant-health |
| **Gemini API free** | (not checked) | Content used to improve products; "human reviewers may read"; **EEA: "use only Paid Services when making API Clients available"**; 18+, not for apps likely used by under-18s. Italy is a listed region. **Not usable free here** | https://aistudio.google.com/docs/terms (effective 2026-03-23); https://aistudio.google.com/docs/available-regions |
| **Workers AI** | 10,000 Neurons/day, reset 00:00 UTC | "does not use Customer Content... to train" | https://developers.cloudflare.com/workers-ai/platform/pricing/ (2026-12-23); https://developers.cloudflare.com/workers-ai/platform/data-usage/ (2026-10-16) |

- Workers AI vision models listed include Mistral Small 3.1 24B, Qwen 3.8 27B, Moondream 3.1, Llama 3.2 11B vision, Llama 4 Scout: https://developers.cloudflare.com/workers-ai/models/
- **Avoid Llama multimodal:** rights "not being granted to you if you are an individual domiciled in... the European Union" (end users excepted): https://github.com/meta-llama/llama-models/blob/main/models/llama3_2/USE_POLICY.md (same in llama4).
- Plant/disease accuracy of these models and their per-image cost: not checked. Treat their answers as hints.
- Pl@ntNet houseplant accuracy: no figure found. Keys stay in server secrets, never in a public repo.

## 5. Pictures

| Source | OK to bundle? | Conditions | Source |
|---|---|---|---|
| Wikimedia Commons CC0 / PD | Yes | Credit recommended | https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia |
| Commons CC BY / BY-SA | Yes | Author + licence (+ link); note changes; BY-SA: edited images stay BY-SA. Do not rely on hotlinking | same |
| Commons in general | NC and ND are not accepted there | check each file's licence | https://commons.wikimedia.org/wiki/Commons:Licensing |
| iNaturalist CC0 / CC BY / CC BY-SA | Yes | filter on `license_code`; skip null (all rights reserved). CC BY-NC is default: avoid if code and assets are published | help article above; https://github.com/inaturalist/inaturalist-open-data |
| Unsplash | Caution | free, credit optional; no selling unmodified, no building a similar service; not an open licence | https://unsplash.com/license |
| Pexels | Caution | free, credit optional; no redistribution on stock/wallpaper services; not an open licence | https://www.pexels.com/license/ |

For an open-source repo, keep Unsplash/Pexels files out: their licences do not pass on open reuse rights (inference).

## Not confirmed
- AnTeA public access today; any national hardness dataset.
- Hera per-municipality Bologna values for 2026 (conductivity, sodium, chlorine for the town).
- OpenPlantbook official terms; Trefle care-field coverage for houseplants.
- GBIF terms page and iNaturalist recommended-practices page returned 403 (API rate limits unverified; about 5 GB/h media cap seen in search).
- RHS site-wide terms page not found.
- Gemini free-tier quotas; Workers AI model quality on plant diseases.
- Carnivorous plants and orchids water needs; fluoride threshold in mg/L for foliage plants.
- Independent accuracy of hardness strips.

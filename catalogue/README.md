# The catalogue

What the app knows of plants before anyone has cared for one.

| File | What it is |
|---|---|
| `species.txt.gz` | Every species of vascular plant that Kew accepts, and those it has not decided on that people keep, one line a genus, with its family, its type, its climate, its old names and, for wild European plants, how wet, light and warm it lives |
| `names.txt.gz` | Common names in the 15 languages, from Wikidata |
| `make.py` | Makes both from the raw lists. The format is written there and in `shared/species.ts` |
| `chinese.txt` | The letters the two Chinese scripts write differently, first towards the traditional one, then towards the simplified: `make.py` turns every Chinese name into both |
| `parts.ts` | Cuts them into the small files the app fetches while searching, and lists the families; those of the common plants go into the app itself |
| `sources.tsv` | Where each value of `shared/common.ts` comes from: plant, value, what the source says, its address, the day it was read. A value may have several lines |
| `join.ts` | Makes one value of them, and says which sites count |
| `brief.ts` | Which pages speak of each value, without what they say: the file behind "Where the data comes from" on a plant's page |

## Reading a page

What a page says is written in the words of the app, and only when it fits one of them:

| Value | Words | What the page has to say |
|---|---|---|
| `kind` | `thirsty` | Water as soon as the surface starts to dry, or keep moist at all times |
| | `normal` | Let the top 2 or 3 cm dry |
| | `dry` | Let the whole pot dry |
| `light` | `sun`, `part`, `bright`, `half`, `low` | Full sun; some hours of it; much light without sun; middling; little |
| `shelter` | degrees, a British rating or an American zone | A zone says where a plant lives through the winter in the ground, and for flowers of one summer only where they grow: of a common plant that has a zone alone look for its British rating too. Below −5 °C a test asks for it |

A species may hold several crops that do not bear the same cold, as *Brassica oleracea* does: broccoli stops at 5 °C, kale at −12 °C. Before a name is given to a common plant, read the rating of what that name means. Where it differs by more than 5 °C the variety gets a line of its own, "Brassica oleracea var. italica", with its names in every language, and those names leave the species.

"Moist, well-drained soil" fits both `thirsty` and `normal`: it is not written. The least light a plant lasts with does not contradict a page that wishes it more.

Of a plant that has no values of its own its genus speaks, then its family (`FAMILIES` in `shared/common.ts`; `shared/kin.ts` holds the genera of those families, by Kew), then its type (`KINDRED`), and the app says which.

## Making them again

The raw lists are about 110 MB and stay out of Git, in `catalogue/raw/`:

| Folder | What goes in it | Licence |
|---|---|---|
| `wcvp/` | `wcvp.zip`, from [Kew's World Checklist of Vascular Plants](https://sftp.kew.org/pub/data-repositories/WCVP/) | CC BY 4.0 |
| `eive/` | The files `SM_02`, `SM_03` and `SM_08` of [EIVE 1.0](https://doi.org/10.5281/zenodo.7534792) | CC BY 4.0 |
| `names/` | One file per kind of name and language, `title-it.tsv`, `common-it.tsv`, `label-it.tsv`, `alias-it.tsv`, with the columns id, scientific name (`P225`) and name, asked of [Wikidata](https://query.wikidata.org/) | CC0 |

Then `python -I catalogue/make.py`: about half a minute, only the standard library.

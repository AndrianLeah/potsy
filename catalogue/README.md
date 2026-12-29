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

## Making them again

The raw lists are about 110 MB and stay out of Git, in `catalogue/raw/`:

| Folder | What goes in it | Licence |
|---|---|---|
| `wcvp/` | `wcvp.zip`, from [Kew's World Checklist of Vascular Plants](https://sftp.kew.org/pub/data-repositories/WCVP/) | CC BY 4.0 |
| `eive/` | The files `SM_02`, `SM_03` and `SM_08` of [EIVE 1.0](https://doi.org/10.5281/zenodo.7534792) | CC BY 4.0 |
| `names/` | One file per kind of name and language, `title-it.tsv`, `common-it.tsv`, `label-it.tsv`, `alias-it.tsv`, with the columns id, scientific name (`P225`) and name, asked of [Wikidata](https://query.wikidata.org/) | CC0 |

Then `python -I catalogue/make.py`: about half a minute, only the standard library.

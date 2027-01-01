# Research (from 2026-12-25)

What was found before and while designing the app. Each report gives the source of every fact and lists what could not be confirmed.

- [hosting.md](hosting.md): free plans for the server, the database and the photos
- [reminders.md](reminders.md): what an installed web app can do on iPhone and Android, native routes, fallbacks
- [data.md](data.md): weather, tap water, plant data, photo recognition, pictures
- [rival-apps.md](rival-apps.md): prices, reviews, self-hosted projects, the science of watering
- [garden.md](garden.md): vegetables, herbs and medicinal plants: water, calendar, frost, safety
- [trouble.md](trouble.md): what is wrong with a house plant or a pot, how the app weighs it, and plants during a holiday
- [garden-trouble.md](garden-trouble.md): what is wrong with vegetables, herbs, roses and shrubs
- [ways.md](ways.md): how to water each kind of plant, and what to feed it with
- [year.md](year.md): larger pots, light of each place, pruning, cuttings, clean leaves, insects, soil
- [warnings.md](warnings.md): from when frost, hail, wind, heavy rain, snow and blight ask for something
- [catalogue.md](catalogue.md): names and a starting point for almost every plant

## Checked a second time at the source

Workers, D1, KV and R2 limits; R2's checkout; web push on iPhone from the Home Screen only; no background sync on iPhone; Notification Triggers never launched; Android's free account for 50 devices; Open-Meteo's and Pl@ntNet's free terms; Planta's prices; Milano's published hardness.

## Not proven yet, to test on the family's phones

- Whether a web app added to the iPhone's Home Screen is already signed in, or needs the PIN
- How long a push takes with battery saving on
- The Worker's CPU time when it sends a push. The half-hourly run with nothing to send took 49, 22 and 20 ms online on 2026-12-26, all of them completed, though the free plan states 10 ms. Most of it was making date and number formatters: the run now makes only those it needs, which took a cold run on a PC from about 20 to 12.5 ms. Not measured online yet

## What the old projects leave

Plant-Care and Plant-Care-Self-Hosted, removed on 2026-12-26, held the same data: 38 species, texts in English and Italian, 107 water presets, 38 pictures.

| Part | Verdict | Why |
|---|---|---|
| List of 38 species | Keep as a starting list | Common houseplants and kitchen herbs, with the right scientific names to look up |
| Care values and texts | Rewrite, one source per value | No sources recorded. Sage is marked unsafe for pets, while ASPCA lists it as non-toxic. The texts also name a real town |
| Water presets | Drop | Milano is 18 mg/L in the presets; the city publishes 31 and 33 French degrees (310 and 330 mg/L) for two zones in November 2026 |
| Pictures | Drop | They look like stock photos, and no source or licence was recorded |
| Watering estimate | Drop | It counts days from an average; it has no reminder, and nothing asks to check the soil |

The 38 species: Aglaonema commutatum, Aloe vera, Anethum graveolens, Anthurium andraeanum, Begonia ferox, Begonia maculata, Calathea ornata / medallion, Carpobrotus edulis, Ceropegia woodii, Chlorophytum comosum, Crassula ovata, Delosperma cooperi, Dieffenbachia seguine, Dracaena marginata, Dracaena trifasciata, Epipremnum aureum, Ficus benjamina, Ficus elastica, Ficus lyrata, Howea forsteriana, Mentha spicata, Monstera deliciosa, Ocimum basilicum, Origanum vulgare, Petroselinum crispum, Phalaenopsis hybrid, Philodendron hederaceum, Pilea peperomioides, Salvia officinalis, Salvia rosmarinus, Schefflera arboricola, Spathiphyllum wallisii, Strelitzia reginae, Syngonium podophyllum, Thymus vulgaris, Tradescantia zebrina, Yucca elephantipes, Zamioculcas zamiifolia.

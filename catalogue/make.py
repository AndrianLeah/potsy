"""Turns the raw lists into the files the app is built from: species.txt.gz and names.txt.gz. See README.md.
python -I catalogue/make.py"""
import collections, csv, difflib, gzip, io, os, re, sys, unicodedata, zipfile
import xml.etree.ElementTree as xml

HERE = os.path.dirname(os.path.abspath(__file__)); RAW = os.path.join(HERE, "raw")
csv.field_size_limit(10**9)

def plain(s):
    """As shared/species.ts does it: small letters, no accents, no sign of a hybrid."""
    s = unicodedata.normalize("NFD", s.replace("×", " ").lower())
    return re.sub(r"\s+", " ", "".join(c for c in s if not unicodedata.combining(c))).strip()

def kew():
    with zipfile.ZipFile(os.path.join(RAW, "wcvp", "wcvp.zip")) as z, z.open("wcvp_names.csv") as f:
        yield from csv.DictReader(io.TextIOWrapper(f, "utf-8"), delimiter="|", quoting=csv.QUOTE_NONE)

# ---- what a plant is, for someone who keeps it: the types of shared/types.ts, one letter each
TYPES = "succulent tropical climber palm fern orchid flowers bulb herb mediterranean shrub tree leafveg fruitveg rootveg".split()
LETTER = {t: chr(97 + i) for i, t in enumerate(TYPES)}
CLIMATE = {"wet tropical": "w", "seasonally dry tropical": "d", "montane tropical": "m", "subtropical": "s", "subtropical or tropical": "s", "temperate": "t", "subalpine or subarctic": "c", "desert or dry shrubland": "x"}
FERNS = set("Aspleniaceae Cyatheaceae Cystodiaceae Dennstaedtiaceae Dipteridaceae Equisetaceae Gleicheniaceae Hymenophyllaceae Hypodematiaceae Lindsaeaceae Lonchitidaceae Marattiaceae Matoniaceae Ophioglossaceae Osmundaceae Polypodiaceae Psilotaceae Pteridaceae Saccolomataceae Schizaeaceae Selaginellaceae".split())
PALMS = set("Arecaceae Cycadaceae Zamiaceae Pandanaceae Cyclanthaceae".split())
SUCCULENTS = set("Cactaceae Crassulaceae Aizoaceae Didiereaceae Anacampserotaceae".split())
# grasses, water plants, parasites and plants of bogs: none of the types fits, and it is better to say so
NONE = set("""Poaceae Cyperaceae Juncaceae Typhaceae Restionaceae Alismataceae Aponogetonaceae Cabombaceae Ceratophyllaceae Hydrocharitaceae Potamogetonaceae Pontederiaceae Podostemaceae Nymphaeaceae Nelumbonaceae
Isoetaceae Marsileaceae Salviniaceae Lentibulariaceae Droseraceae Nepenthaceae Sarraceniaceae Cephalotaceae Orobanchaceae Balanophoraceae Rafflesiaceae Loranthaceae Santalaceae Cymodoceaceae Zosteraceae Posidoniaceae Ruppiaceae Lycopodiaceae""".split())
MEDITERRANEAN = set("Cistaceae".split())
GENUS = {t: set(names.split()) for t, names in {
    "herb": "Ocimum Mentha Petroselinum Anethum Coriandrum Foeniculum Melissa Stevia Cymbopogon Perilla Anthriscus Levisticum Agastache Cuminum Pimpinella Carum Persicaria",
    "mediterranean": "Lavandula Thymus Origanum Satureja Santolina Helichrysum Cistus Rosmarinus Hyssopus Teucrium Phlomis Laurus Myrtus Sideritis Thymbra Micromeria Clinopodium Halimium",
    "leafveg": "Lactuca Spinacia Eruca Valerianella Brassica Cichorium Basella Tetragonia Barbarea Nasturtium Lepidium",
    "fruitveg": "Cucumis Cucurbita Citrullus Capsicum Lagenaria Luffa Momordica Phaseolus Vigna Abelmoschus Physalis Fragaria Sechium",
    "rootveg": "Daucus Raphanus Pastinaca Ullucus Smallanthus",
    # trees where they grow wild, leaves by the window at home
    "tropical": "Ficus Schefflera Heptapleurum Codiaeum Pachira Polyscias Radermachera Coffea Fatsia Strelitzia Araucaria Musa Ensete Clusia Begonia Peperomia Pilea Streptocarpus Aspidistra Ravenala Heliconia Alpinia Curcuma Zamioculcas Acalypha Aphelandra Medinilla Anthurium Alocasia Colocasia Caladium Chlorophytum Tradescantia Asparagus Clivia Soleirolia",
    "climber": "Hoya Epipremnum Scindapsus Monstera Rhaphidophora Dischidia Hedera Bougainvillea Mandevilla Wisteria Passiflora Vitis Clematis Trachelospermum Lonicera Parthenocissus Campsis Aeschynanthus Columnea Thunbergia",
    "palm": "Dracaena Cordyline Yucca",
    "succulent": "Beaucarnea Nolina Agave Haworthia Haworthiopsis Gasteria Aloe Aloidendron Gonialoe Aristaloe Portulacaria Adenium Pachypodium Stapelia Huernia Curio Dasylirion Hesperaloe Portulaca",
    "tree": "Citrus Mangifera Persea Psidium Annona Litchi Olea Punica Eriobotrya Diospyros Prunus Malus Pyrus Acer Magnolia Lagerstroemia Acca Eugenia Macadamia Theobroma Averrhoa Moringa Carica Dimocarpus",
    "shrub": "Rosa Hydrangea Rhododendron Camellia Hibiscus Gardenia Lantana Fuchsia Abutilon Vaccinium Rubus Ribes Buxus Nerium Brugmansia Datura Viburnum Euonymus Photinia Callistemon Melaleuca Ilex Berberis Nandina Pittosporum Plumbago Syringa Philadelphus Paeonia Erica Calluna Skimmia Aucuba Aloysia",
    "flowers": "Pelargonium Petunia Impatiens Tagetes Primula Viola Dianthus Lobelia Zinnia Calendula Dahlia Chrysanthemum Verbena Glandularia Salvia Geranium Helleborus Heuchera Gerbera",
    "bulb": "Tulipa Narcissus Hyacinthus Crocus Galanthus Lilium Hippeastrum Muscari Fritillaria Allium Gladiolus Iris Freesia Anemone Ranunculus Zantedeschia Oxalis Cyclamen Amaryllis Nerine Scilla Eucomis Crinum Canna",
}.items()}
OF_GENUS = {g: t for t, names in GENUS.items() for g in names}
# two plants had the same name: the number of the one that books mean ("Prunus dulcis" is the almond, not a cherry)
BOOKS = {"729673-1"}
# not like the others of their genus
OF_SPECIES = {"Ipomoea batatas": "rootveg", "Valeriana locusta": "leafveg"}

def type_of(family, genus, epithet, life, climate):
    if f"{genus} {epithet}" in OF_SPECIES: return OF_SPECIES[f"{genus} {epithet}"]
    if genus in OF_GENUS: return OF_GENUS[genus]
    if family in FERNS: return "fern"
    if family in PALMS: return "palm"
    if family in SUCCULENTS or re.search(r"succulent\b|caudex|pachycaul", life): return "succulent"
    # the wild orchids of our meadows do not live on bark like the ones at home
    if family == "Orchidaceae": return "orchid" if climate in "wdms" or "epiphyt" in life or "lithophyt" in life else None
    if family in NONE or re.search(r"hydro|helophyte|holoparasit|holomycotroph|hemiparasit|aquatic", life): return None
    if not life: return None
    warm, first = climate in ("w", "m"), life.split(" or ")[0]
    if re.search(r"climb|liana|scrambling", life): return "climber"
    if re.search(r"bulbous|tuberous", life): return "bulb"
    if "bamboo" in life: return "shrub"
    if family in MEDITERRANEAN: return "mediterranean"
    if first.endswith("subshrub"): return "tropical" if warm or family == "Araceae" else "mediterranean" if family == "Lamiaceae" and climate in "ts" else "flowers"
    if re.search(r"\btree\b", life): return "tropical" if climate == "w" else "tree"
    if first.endswith("shrub"): return "tropical" if warm else "shrub"
    if "epiphyt" in life or "lithophyt" in life: return "tropical"
    if first.startswith("annual") or first.startswith("biennial"): return "flowers"
    return "tropical" if climate in ("w", "m", "d") and climate else "flowers"

def eive():
    """Soil moisture, light and warmth, 0 to 10, of European plants: their name and three figures from 0 to 9."""
    N = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
    with zipfile.ZipFile(os.path.join(RAW, "eive", "EIVE_Paper_1.0_SM_08.xlsx")) as z:
        shared = ["".join(t.text or "" for t in si.iter(N + "t")) for si in xml.fromstring(z.read("xl/sharedStrings.xml")).iter(N + "si")]
        names = None
        for _, e in xml.iterparse(z.open("xl/worksheets/sheet2.xml")):
            if e.tag != N + "row": continue
            row = {}
            for c in e.iter(N + "c"):
                v = c.find(N + "v")
                if v is not None: row[re.match("[A-Z]+", c.get("r")).group()] = shared[int(v.text)] if c.get("t") == "s" else v.text
            e.clear()
            if names is None: names = {v: k for k, v in row.items()}; continue
            if row.get(names["TaxonRank"]) != "Species": continue
            try: values = [float(row[names["EIVEres-" + k]]) for k in "MLT"]
            except (KeyError, ValueError): continue
            yield row[names["TaxonConcept"]], "".join(str(min(9, max(0, int(v)))) for v in values)

def of(x):
    """What is kept of a line of Kew's: genus, epithet, family, how it lives, climate."""
    return ("×" if x["genus_hybrid"] else "") + x["genus"], ("×" if x["species_hybrid"] else "") + x["species"], x["family"], x["lifeform_description"], CLIMATE.get(x["climate_description"], "")

def most(counter): return max(sorted(counter), key=lambda k: counter[k]) if counter else None

def lists(famous):
    """Kew's species, where the smaller ranks belong, the old names, and which plant each number of IPNI means. `famous` are the numbers Wikidata knows."""
    species, parent, old, unplaced, number = {}, {}, [], {}, {}
    for x in kew():
        rank, status = x["taxon_rank"], x["taxon_status"]
        # "sect. Taraxacum" and the like are groups, not plants
        if not re.fullmatch(r"[^\sA-Z]+", x["species"]): continue
        if rank == "Species" and status in ("Accepted", "Artificial Hybrid"):
            species[x["plant_name_id"]] = of(x)
        elif status == "Accepted": parent[x["plant_name_id"]] = x["parent_plant_name_id"]
        elif rank == "Species" and status in ("Synonym", "Illegitimate", "Invalid", "Orthographic"): old.append((x["genus"], x["species"], x["accepted_plant_name_id"], status, x["ipni_id"]))
        # Kew has not decided yet, but people keep it and have a name for it
        elif rank == "Species" and status == "Unplaced" and x["ipni_id"] in famous: unplaced[x["plant_name_id"]] = of(x)
        if rank == "Species" and x["ipni_id"]: number[x["ipni_id"]] = x["accepted_plant_name_id"] or x["plant_name_id"]
    taken = {plain(s[0] + " " + s[1]) for s in species.values()} | {plain(o[0] + " " + o[1]) for o in old}
    species.update({k: s for k, s in unplaced.items() if plain(s[0] + " " + s[1]) not in taken})
    return species, parent, old, number

def slip(parts, science):
    """A scientific name written almost right: two words, nearly the same letters, and not an Italian or French ending."""
    return len(parts) == 2 and parts[1][-1] not in "eo" and difflib.SequenceMatcher(None, " ".join(parts), science, autojunk=False).ratio() >= .88

def wikidata():
    """What people call each plant: language, its number in IPNI, scientific name, name."""
    folder = os.path.join(RAW, "names")
    # the title of the article is the name most people use, the aliases the least; names written in Taiwan come before those turned into its letters
    for file in sorted(os.listdir(folder), key=lambda f: (not f.endswith(("zh-tw.tsv", "zh-hant.tsv")), "title label common alias".split().index(f.split("-")[0]), f)):
        lang = file[:-4].split("-", 1)[1]
        for line in open(os.path.join(folder, file), encoding="utf-8"):
            cells = line.rstrip("\n").split("\t")
            if len(cells) != 3 or not cells[0].startswith('"'): continue
            name = re.match(r'"(.*)"@', cells[2])
            if name: yield lang, cells[0].strip('"').rsplit(":", 1)[-1], cells[1].strip('"'), name.group(1)

# never "edible", in no language: a name is no promise
EATEN = re.compile("edible|commestibil|comestible|comest[ií]ve|essbar|eetba|jadaln|yenilebilir|съедобн|їстівн|食用|식용", re.I)
# the letters that the two Chinese scripts write differently, "from" and "to": first into the traditional one, then into the simplified
TRADITIONAL, SIMPLIFIED = ({ord(p[0]): p[1] for p in line.split()} for line in open(os.path.join(HERE, "chinese.txt"), encoding="utf-8"))

def main():
    said = list(wikidata())
    species, parent, old, number = lists({ipni for _, ipni, science, name in said if plain(name) != plain(science)})
    # the commonest climate and type of the genus, then of the family, where Kew says nothing
    of = collections.defaultdict(collections.Counter)
    for g, _, f, _, c in species.values():
        if c: of["c", g][c] += 1; of["c", f][c] += 1
    climate = {k: s[4] or most(of["c", s[0]]) or most(of["c", s[2]]) or "-" for k, s in species.items()}
    types = {}
    for k, (g, e, f, life, _) in species.items():
        types[k] = type_of(f, g.lstrip("×"), e, life, climate[k].strip("-"))
        if life and types[k]: of["t", g][types[k]] += 1; of["t", f][types[k]] += 1
    for k, (g, _, f, life, _) in species.items():
        if not life and not types[k] and f not in NONE: types[k] = most(of["t", g]) or most(of["t", f])
    # the same name given to two plants, or written with and without an accent: the one Kew knows more about
    now = {}
    for k, s in sorted(species.items(), key=lambda i: (not i[1][3], not i[1][4], i[0])): now.setdefault(plain(s[0] + " " + s[1]), k)
    species = {k: species[k] for k in now.values()}

    # the snake plants, now dracaenas for Kew, are kept like succulents
    for g, s, to, *_ in old:
        if g == "Sansevieria" and parent.get(to, to) in types: types[parent.get(to, to)] = "succulent"

    then, rank = {}, {"Synonym": 0, "Orthographic": 1, "Illegitimate": 2, "Invalid": 3}
    for g, s, to, status, _ in sorted(old, key=lambda o: (o[4] not in BOOKS, rank[o[3]])):
        to, name = parent.get(to, to), plain(g + " " + s)
        if to in species and name not in now and (name not in then): then[name] = to
    find = lambda name: (lambda p: now.get(p) or then.get(p))(plain(name))
    def meant(ipni, science):
        """The plant of a line of Wikidata, by its name; by its number when Kew spells it otherwise."""
        words = science.replace("×", " ").split()
        if len(words) != 2: return None
        k = number.get(ipni); k = parent.get(k, k)
        return find(" ".join(words)) or (k if k in species else None)
    for _, ipni, science, _ in said:
        k, name = meant(ipni, science), plain(science)
        if k and name not in now and len(name.split()) == 2: then.setdefault(name, k)

    measured = {}
    for name, figures in eive():
        k = find(" ".join(name.replace("×", "× ").split()[:3 if "×" in name else 2]))
        if k and k not in measured: measured[k] = figures

    # how many of our languages write about it: the well-known come first
    famous, names = collections.Counter(), collections.defaultdict(lambda: collections.defaultdict(list))
    genera = {s[0].lstrip("×").lower() for s in species.values()} | {n.split()[0] for n in then}
    seen = set()
    for lang, ipni, science, name in said:
        k = meant(ipni, science)
        if not k: continue
        if (k, lang) not in seen: seen.add((k, lang)); famous[k] += 1
        name = re.sub(r"\s*[(（].*?[)）]", "", name).strip()
        parts = [w for w in plain(name).split() if w != "x"]
        # another scientific name is no name for people; one letter too much is a slip, not a name
        if not name or len(name) > 40 or EATEN.search(name) or not re.search(r"\w", name) or (len(parts) > 1 and parts[0] in genera and re.fullmatch(r"[a-z-]+", parts[1]) and find(" ".join(parts[:2]))) or len(parts) > 6 or slip(parts, plain(" ".join(species[k][:2]))) or slip(parts, plain(science)): continue
        target = {"pt": ["pt-BR"], "pt-br": ["pt-BR"], **{z: ["zh-Hans", "zh-Hant"] for z in ("zh", "zh-cn", "zh-hans", "zh-tw", "zh-hant")}}.get(lang, [lang])
        for t in target:
            got, is_ = names[t][k], name.translate({"zh-Hans": SIMPLIFIED, "zh-Hant": TRADITIONAL}.get(t, {})).replace("蘿卜", "蘿蔔")
            if plain(is_) not in map(plain, got): got.append(is_[0].upper() + is_[1:])

    def code_of(k):
        # an annual of warm summers does not bear the frosts of the place it comes from: it is over by then
        summer = climate[k] in "tc" and re.search(r"\bannual\b", species[k][3].split(" or ")[0]) and measured.get(k, "999")[2] >= "6"
        return (LETTER[types[k]] if types[k] else "-") + ("a" if summer else climate[k]) + measured.get(k, "")
    lines, by = [], collections.defaultdict(list)
    for k in species: by[species[k][0]].append(k)
    assert len({plain(g) for g in by}) == len(by), "the same genus written in two ways"
    gone = collections.defaultdict(list)
    for name, k in then.items(): g, s = name.split(" ", 1); gone[g].append((s, k))
    first = {plain(g): g for g in by}
    for g in sorted(set(first) | set(gone)):
        mine = sorted(by.get(first.get(g), []), key=lambda k: (-famous[k], plain(species[k][1])))
        code = {k: code_of(k) for k in mine}
        usual = most(collections.Counter(c[:2] for c in code.values())) or "--"
        epithets = [("*" if famous[k] >= 6 else "") + species[k][1] + ("" if code[k] == usual else ":" + code[k]) for k in mine]
        olds = [f"{s}>{species[k][1] if species[k][0] == first.get(g) else species[k][0] + ' ' + species[k][1]}" for s, k in sorted(gone.get(g, []))]
        family = most(collections.Counter(species[k][2] for k in mine)) or ""
        lines.append("\t".join([first.get(g) or g[0].upper() + g[1:], usual, " ".join(epithets), ",".join(olds), family]).rstrip("\t"))
    write("species.txt.gz", lines)

    out = []
    for lang in sorted(names):
        # a plant that has a name in one language alone is hardly one that people keep; Italian has too few to choose
        for k in sorted((k for k in names[lang] if famous[k] > 1 or lang not in ("en", "zh-Hans", "zh-Hant")), key=lambda k: (-famous[k], species[k][:2])): out.append(f"{lang}\t{species[k][0]} {species[k][1]}\t{code_of(k)}\t{'|'.join(names[lang][k][:4])}")
    write("names.txt.gz", out)
    print(len(species), "species,", len(then), "old names,", len(measured), "measured;", {l: len(n) for l, n in names.items()})

def write(file, lines):
    data = ("\n".join(lines) + "\n").encode()
    with open(os.path.join(HERE, file), "wb") as f: f.write(gzip.compress(data, 9, mtime=0))
    print(file, len(data) // 1000, "KB,", os.path.getsize(os.path.join(HERE, file)) // 1000, "KB compressed")

if __name__ == "__main__": main()

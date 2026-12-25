import json, sys
from kit import Kit, scale

# ---------------------------------------------------------------- A: Cartellini
def cartellini():
    k = Kit("A Cartellini", dict(ground=("#E1EAE2", "#0C1510"), tag=("#FFD21F", "#F7C917"), tagInk=("#13231A", "#13231A"), card=("#FFFFFF", "#1A2820"), ink=("#13231A", "#ECF4EE"),
        ink2=("#4E6156", "#A3B6AA"), line=("#C3D0C6", "#304137"), green=("#0F5B3A", "#7FD6A4"), onGreen=("#FFFFFF", "#0C1510"), alert=("#C9361C", "#FF9077")),
        dict(dark="#0F5B3A", mid="#2F8F50", light="#86B62C", stem="#4C8433", bark="#6B4A2E", bloom="#D8432A", bloom2="#FFF1B8", blue="#3C62C9", sky="#8FA9EC", pink="#D9618A", fruit="#FFEB73"))
    k.plants()
    H = ("Big Shoulders Display", "Black"); D = ("Big Shoulders Display", "ExtraBold"); M = ("Onest", "Medium"); R = ("Onest", "Regular"); S = ("Onest", "SemiBold")
    def family(f, x, y, ring):
        for i, (l, c, t) in enumerate((("P", "#0F5B3A", "#FFFFFF"), ("E", "#D8432A", "#FFFFFF"), ("B", "#3C62C9", "#FFFFFF"))):
            k.dot(f, x+i*25, y, 17, c, stroke=ring, strokeWeight=2.5, strokeAlign="outside"); k.text(f, x+i*25-15, y-10, l, S, 14, t, 30, "center", 20)
    def tabs(f, on=0):
        k.rect(f, 0, 760, 390, 84, "card"); k.rect(f, 0, 760, 390, 1, "line"); k.homebar(f, "ink")
        for i, (ic, t) in enumerate((("sun", "Oggi"), ("leaf", "Piante"), ("home", "Casa"))):
            c = "ink" if i == on else "ink2"; x = 20+i*86; k.icon(f, ic, x+31, 771, 24, c, 2.2 if i == on else 1.8); k.text(f, x, 798, t, S if i == on else M, 12.5, c, 86, "center", 18)
        k.rect(f, 288, 773, 84, 46, "green", 10); k.icon(f, "plus", 299, 785, 22, "onGreen", 2.6); k.text(f, 323, 785, "Pianta", S, 14, "onGreen", lh=22)
    def section(f, y, name, act=True):
        k.text(f, 16, y, name, D, 27, "ink", lh=32)
        if act:
            k.rect(f, 224, y-3, 150, 38, None, 9, stroke="ink", strokeWeight=1.6, strokeAlign="inside"); k.text(f, 224, y+6, "Annaffiate tutte", S, 14, "ink", 150, "center", 20)
    TAG = "M30 0 L346 0 C353 0 358 5 358 12 L358 78 C358 85 353 90 346 90 L30 90 L0 60 L0 30 Z"
    def tag(f, y, plant, name, sub):
        k.path(f, TAG, 16, y, "tag", name="Tag/"+name); k.dot(f, 36, y+45, 6.5, "ground"); trail = plant == "pothos"; k.plant(f, plant, 80, y+(50 if trail else 76), .5 if trail or plant == "monstera" else .56)
        k.text(f, 116, y+18, name, D, 26, "tagInk", lh=30); k.icon(f, "half", 114, y+51, 18, "tagInk", 1.6); k.text(f, 135, y+51, sub, M, 14, "tagInk", lh=18)
        k.rect(f, 230, y+10, 66, 70, "tagInk", 9); k.icon(f, "can", 250, y+18, 26, "tag", 2.1); k.text(f, 230, y+52, "Annaffiata", S, 11.5, "tag", 66, "center", 16)
        k.rect(f, 302, y+10, 62, 70, None, 9, stroke="tagInk", strokeWeight=1.8, strokeAlign="inside"); k.icon(f, "half", 320, y+18, 26, "tagInk", 2.1); k.text(f, 302, y+52, "Umida", S, 11.5, "tagInk", 62, "center", 16)
    def slip(f, y, icon, title, sub, undo=True):
        k.rect(f, 16, y, 358, 62, "card", 12); k.icon(f, icon, 30, y+19, 24, "green", 2.6); k.text(f, 66, y+9, title, D, 21, "ink", lh=25); k.text(f, 66, y+35, sub, R, 13.5, "ink2", lh=18)
        if undo: k.text(f, 280, y+21, "Annulla", S, 14, "ink", 80, "right", 20, textDecoration="underline")
    def note(f, y, t): k.icon(f, "sun", 16, y-1, 20, "ink2", 1.8); k.text(f, 44, y, t, R, 14, "ink2", 330, lh=19)

    def today(dark):
        f = k.screen("A1 Oggi"+(" scuro" if dark else ""), "ground", dark); k.status(f, "ink")
        k.text(f, 15, 54, "Oggi", H, 66, "ink", lh=66, ls=-.5); family(f, 306, 88, "ground")
        k.text(f, 16, 131, "5 vasi da controllare", M, 16.5, "ink", lh=22); note(f, 159, "Sole e vento fino a giovedì: fuori asciuga prima.")
        section(f, 200, "Balcone sud")
        for i, (p, n, s) in enumerate((("rosemary", "Rosmarino", "5 giorni fa"), ("geranium", "Geranio", "4 giorni fa"), ("lemon", "Limone", "4 giorni fa"))): tag(f, 244+i*98, p, n, s)
        section(f, 556, "Soggiorno"); tag(f, 600, "pothos", "Potos", "8 giorni fa"); tag(f, 698, "monstera", "Monstera", "9 giorni fa"); tabs(f); return f
    def during():
        f = k.screen("A2 Durante il giro", "ground"); k.status(f, "ink"); k.text(f, 15, 54, "Oggi", H, 66, "ink", lh=66, ls=-.5); family(f, 306, 88, "ground")
        k.text(f, 16, 131, "Ne resta 1, poi hai finito", M, 16.5, "ink", lh=22); note(f, 159, "Sole e vento fino a giovedì: fuori asciuga prima.")
        slip(f, 200, "check", "Balcone sud", "3 annaffiate da te, adesso")
        section(f, 286, "Soggiorno", False); slip(f, 328, "half", "Potos ancora umido", "Lo ricontrolli tra 3 giorni"); tag(f, 400, "monstera", "Monstera", "9 giorni fa")
        k.text(f, 16, 522, "Le altre 15 stanno bene", D, 27, "ink", lh=32)
        for i, (d, t) in enumerate((("Domani", "Basilico"), ("Giovedì", "Felce, Ortensia, Edera"), ("Sabato", "Pilea, Calatea"), ("Poi", "Aloe, Sansevieria e altre 7"))):
            y = 566+i*46; k.rect(f, 16, y+42, 358, 1, "line"); k.text(f, 16, y+10, d, S, 15, "ink", lh=20); k.text(f, 104, y+10, t, R, 15, "ink2", 270, lh=20)
        tabs(f)
    def page():
        f = k.screen("A3 Scheda", "ground"); k.path(f, "M0 0 L390 0 L390 372 L330 420 L60 420 L0 372 Z", 0, 0, "tag"); k.status(f, "tagInk"); k.plant(f, "rosemary", 276, 350, 1.66)
        k.path(f, "M236 346 L316 346 L304 420 L248 420 Z", 0, 0, "tagInk"); k.icon(f, "back", 12, 58, 28, "tagInk", 2.6); k.icon(f, "more", 346, 58, 26, "tagInk")
        k.text(f, 16, 98, "Rosmarino", H, 74, "tagInk", lh=72, ls=-.5); k.text(f, 18, 172, "Salvia rosmarinus", M, 16, "tagInk", lh=22); k.text(f, 18, 196, "Balcone sud", R, 15, "tagInk", lh=20)
        k.text(f, 18, 316, "Acqua", M, 14, "tagInk", lh=18); k.text(f, 18, 334, "5 giorni fa", D, 34, "tagInk", lh=38)
        k.text(f, 16, 436, "Com’è la terra?", D, 25, "ink", lh=30)
        k.rect(f, 16, 474, 200, 62, "green", 11); k.icon(f, "can", 34, 491, 28, "onGreen", 2.2); k.text(f, 72, 485, "Asciutta,", S, 15.5, "onGreen", lh=20); k.text(f, 72, 504, "annaffiata", S, 15.5, "onGreen", lh=20)
        k.rect(f, 224, 474, 150, 62, "card", 11, stroke="ink", strokeWeight=1.6, strokeAlign="inside"); k.icon(f, "half", 240, 491, 28, "ink", 2.2); k.text(f, 276, 485, "Ancora", S, 15.5, "ink", lh=20); k.text(f, 276, 504, "umida", S, 15.5, "ink", lh=20)
        k.text(f, 16, 556, "Asciuga in 5 giorni", D, 25, "ink", lh=30); k.text(f, 214, 562, "A febbraio erano 11", R, 14, "ink2", 160, "right", 20)
        for i, (n, w) in enumerate(((11, "feb"), (10, ""), (9, ""), (8, "mar"), (7, ""), (6, ""), (5, "apr"), (5, ""))):
            x = 16+i*45; k.rect(f, x, 646-n*3.5, 39, n*3.5, "green" if i > 5 else "line", 4); k.text(f, x, 647-n*3.5-19, str(n), S, 13, "ink", 39, "center", 17); k.text(f, x, 650, w, R, 12.5, "ink2", 39, "center", 17)
        for i, (ic, a, b) in enumerate((("sun", "Sole pieno", "6 ore al giorno"), ("depth", "Asciutta a 5 cm", "prima di bagnare"), ("feed", "Concime", "marzo a settembre"), ("paw", "Sicuro", "per cani e gatti"))):
            x, y = 16+(i % 2)*183, 684+(i//2)*64; k.rect(f, x, y, 175, 58, "card", 11); k.icon(f, ic, x+12, y+17, 24, "green", 2); k.text(f, x+46, y+10, a, S, 14, "ink", lh=19); k.text(f, x+46, y+29, b, R, 12.5, "ink2", lh=17)
        k.rect(f, 0, 812, 390, 32, "ground"); k.homebar(f, "ink")
    today(False); during(); page(); today(True); return k

# ---------------------------------------------------------------- B: Mensole
def mensole():
    k = Kit("B Mensole", dict(ground=("#F1F5FC", "#0B1226"), panel=("#FFFFFF", "#18223F"), ink=("#121C3D", "#EEF2FF"), ink2=("#4C5878", "#A9B5D8"), line=("#CDD7EA", "#33406A"), cobalt=("#2348C7", "#6F8DFF"), onCobalt=("#FFFFFF", "#0B1226"),
        south=("#FFC23D", "#5A4108"), south2=("#EBA51B", "#3E2C04"), east=("#F7AF9F", "#5C2B27"), east2=("#E88F7D", "#421B18"), north=("#A3C1F5", "#24407A"), north2=("#82A6E6", "#182E5C"), pot=("#FFFFFF", "#DDE5FA"), wet=("#2348C7", "#2348C7"), field=("#121C3D", "#FFFFFF")),
        dict(dark="#0B6B45", mid="#2FA35A", light="#B4D53F", stem="#4E8F36", bark="#7A4A2A", bloom="#EF4F2F", bloom2="#FFF0B0", blue="#5A3FC0", sky="#8E78E6", pink="#D93F7F", fruit="#FFE75A"))
    k.plants(); W = {"opsz": 30, "wdth": 88}
    H = ("Bricolage Grotesque", "ExtraBold", {"opsz": 48, "wdth": 86, "wght": 800}); B = ("Bricolage Grotesque", "Bold", {"opsz": 20, "wdth": 92, "wght": 700}); T = ("Onest", "SemiBold"); M = ("Onest", "Medium"); R = ("Onest", "Regular")
    def pot(f, cx, rim, s, level, done=False):
        hw, bw, h = 24*s, 17*s, 38*s; at = lambda t: bw+(hw-bw)*t   # t: 0 bottom, 1 rim
        k.path(f, f"M{cx-hw} {rim} L{cx+hw} {rim} L{cx+bw} {rim+h} L{cx-bw} {rim+h} Z", 0, 0, "pot", name="Pot")
        if level: k.path(f, f"M{cx-at(level)} {rim+h*(1-level)} L{cx+at(level)} {rim+h*(1-level)} L{cx+bw} {rim+h} L{cx-bw} {rim+h} Z", 0, 0, "wet", name="Soil moisture")
        if done: k.icon(f, "check", cx-11*s, rim+8*s, 22*s, "#FFFFFF", 3)
    def potted(f, p, cx, base, s, level, done=False, ps=None): pot(f, cx, base-38*s, s, level, done); k.plant(f, p, cx, base-38*s+1, ps or s*.92)
    def family(f, x, y, ring):
        for i, (l, c) in enumerate((("P", "#2348C7"), ("E", "#EF4F2F"), ("B", "#0B6B45"))):
            k.dot(f, x+i*25, y, 17, c, stroke=ring, strokeWeight=2.5, strokeAlign="outside"); k.text(f, x+i*25-15, y-10, l, T, 14, "#FFFFFF", 30, "center", 20)
    def tabs(f, on=0):
        k.rect(f, 0, 764, 390, 80, "panel"); k.homebar(f, "ink")
        for i, (ic, t) in enumerate((("sun", "Oggi"), ("leaf", "Piante"), ("home", "Casa"), ("plus", "Aggiungi"))):
            c = "cobalt" if i == on else "ink2"; x = i*97.5; k.icon(f, ic, x+36.7, 772, 24, c, 2.4 if i == on else 1.9); k.text(f, x, 799, t, T if i == on else M, 12.5, c, 97.5, "center", 18)
    def dock(f, on=0, toast=None):
        k.rect(f, 0, 676, 390, 88, "panel"); k.rect(f, 0, 676, 390, 1, "line")
        for i, (ic, t, x, w) in enumerate((("can", "Annaffiata", 14, 176), ("half", "Ancora umida", 198, 178))):
            sel = i == on; k.rect(f, x, 690, w, 60, "cobalt" if sel else None, 30, **({} if sel else dict(stroke="line", strokeWeight=2, strokeAlign="inside")))
            c = "onCobalt" if sel else "ink"; k.icon(f, ic, x+18, 707, 26, c, 2.2); k.text(f, x+52, 710, t, T, 15.5, c, lh=20)
        if toast: k.rect(f, 14, 616, 362, 48, "ink", 24); k.text(f, 34, 630, toast, M, 14.5, "ground", lh=20); k.text(f, 270, 630, "Annulla", T, 14.5, "ground", 86, "right", 20, textDecoration="underline")
    SIZE = dict(aloe=.6, pilea=.6, fern=.64, monstera=.66, pothos=.62, ivy=.66, lemon=.74, lyrata=.72, sansevieria=.66)
    WIDTH = {"Balcone sud": 109, "Soggiorno": 92, "Balcone nord": 119}
    def shelf(f, y, c, name, expo, n, plants, act="Tutte", h=178):
        g = k.frame(f, 0, y, 390, h, c, name="Shelf/"+name, clip=True); k.rect(g, 0, h-34, 390, 34, c+"2")
        k.text(g, 16, 12, name, B, 20, "field", lh=24); k.text(g, 24+WIDTH[name], 17, expo, M, 13.5, "field", lh=17)
        if act: k.rect(g, 290, 7, 86, 34, None, 17, stroke="field", strokeWeight=1.6, strokeAlign="inside"); k.text(g, 290, 14, act, T, 14, "field", 86, "center", 20)
        step = 390/len(plants) if len(plants) > 4 else 92; x0 = step/2 if len(plants) > 4 else 56
        if n > len(plants): step, x0 = 83, 46
        for i, (p, t, l, d) in enumerate(plants):
            x = x0+i*step; thirsty = l < .2 and not d; potted(g, p, x, h-34, .82, l, d, SIZE.get(p, .74)); k.text(g, x-44, h-26, t, T if thirsty else M, 13, "field", 88, "center", 18, opacity=1 if thirsty or d else .84)
    SUD = [("rosemary", "Rosmarino", .1), ("geranium", "Geranio", .14), ("lemon", "Limone", .1), ("basil", "Basilico", .45), ("aloe", "Aloe", .7)]
    LIV = [("pothos", "Potos", .14), ("monstera", "Monstera", .1), ("lyrata", "Ficus", .6), ("sansevieria", "Sansevieria", .8), ("pilea", "Pilea", .5)]
    NOR = [("hydrangea", "Ortensia", .55), ("ivy", "Edera", .62), ("fern", "Felce", .5)]
    def head(f, a, b): k.status(f, "ink"); k.text(f, 15, 56, a, H, 36, "ink", lh=40, ls=-.6); family(f, 306, 77, "ground"); k.text(f, 16, 98, b, M, 15, "ink2", lh=20)
    def today(dark):
        f = k.screen("B1 Oggi"+(" scuro" if dark else ""), "ground", dark); head(f, "5 da controllare", "Tocca la terra, poi tocca il vaso.")
        shelf(f, 132, "south", "Balcone sud", "sole pieno, vento", 5, [(a, b, c, False) for a, b, c in SUD], "Tutte e 3"); shelf(f, 310, "east", "Soggiorno", "sole al mattino", 6, [(a, b, c, False) for a, b, c in LIV], "Tutte e 2")
        shelf(f, 488, "north", "Balcone nord", "ombra, bene fino a giovedì", 3, [(a, b, c, False) for a, b, c in NOR], None, 188); dock(f); tabs(f)
    def during():
        f = k.screen("B2 Durante il giro", "ground"); head(f, "Ne resta 1", "Tocca la terra, poi tocca il vaso.")
        shelf(f, 132, "south", "Balcone sud", "3 annaffiate da te, adesso", 5, [(a, b, 1 if i < 3 else c, i < 3) for i, (a, b, c) in enumerate(SUD)], None)
        shelf(f, 310, "east", "Soggiorno", "sole al mattino", 6, [(a, b, .42 if i == 0 else c, False) for i, (a, b, c) in enumerate(LIV)], None); shelf(f, 488, "north", "Balcone nord", "ombra, bene fino a giovedì", 3, [(a, b, c, False) for a, b, c in NOR], None, 188)
        dock(f, 0, "Potos: ricontrolli tra 3 giorni"); tabs(f)
    def page():
        f = k.screen("B3 Scheda", "ground"); k.rect(f, 0, 0, 390, 404, "south"); k.rect(f, 0, 366, 390, 38, "south2"); k.status(f, "field"); k.icon(f, "back", 12, 58, 28, "field", 2.6); k.icon(f, "more", 346, 58, 26, "field")
        k.text(f, 16, 98, "Rosmarino", H, 46, "field", lh=48, ls=-.8); k.text(f, 17, 146, "Salvia rosmarinus", M, 15, "field", lh=20); k.text(f, 17, 168, "Balcone sud", M, 15, "field", lh=20)
        potted(f, "rosemary", 288, 366, 1.8, .1); k.line(f, "M90 359 L252 359", "field", 1.6); k.text(f, 17, 326, "Terra: quasi\nasciutta", T, 15.5, "field", 130, lh=20); k.text(f, 17, 376, "Acqua 5 giorni fa", M, 13.5, "field", lh=18)
        k.rect(f, 14, 418, 190, 60, "cobalt", 30); k.icon(f, "can", 34, 435, 26, "onCobalt", 2.2); k.text(f, 70, 438, "Annaffiata", T, 16, "onCobalt", lh=20)
        k.rect(f, 212, 418, 164, 60, "panel", 30, stroke="line", strokeWeight=2, strokeAlign="inside"); k.icon(f, "half", 228, 435, 26, "ink", 2.2); k.text(f, 261, 438, "Ancora umida", T, 15, "ink", lh=20)
        k.text(f, 16, 498, "Asciuga in 5 giorni", B, 21, "ink", lh=26); k.text(f, 214, 502, "A febbraio erano 11", R, 14, "ink2", 160, "right", 20)
        days, x, d = (11, 9, 7, 6, 5), 16, ""; px = 358/sum(days)
        for n in days: d += f"M{x:.1f} 606 L{x:.1f} 540 L{x+n*px-3:.1f} 602 L{x+n*px-3:.1f} 606 Z "; x += n*px
        k.path(f, d, 0, 0, "wet", name="Drying rhythm"); x = 16
        for n, m in zip(days, ("feb", "", "mar", "", "apr")): k.text(f, x, 610, f"{n} giorni" if n > 6 else str(n), T, 12.5, "ink", n*px, lh=17); x += n*px
        for i, (ic, a, b) in enumerate((("sun", "Sole pieno", "6 ore al giorno"), ("depth", "Asciutta a 5 cm", "prima di bagnare"), ("feed", "Concime", "da marzo a settembre"), ("paw", "Sicuro", "per cani e gatti"))):
            xx, y = 16+(i % 2)*183, 646+(i//2)*56; k.icon(f, ic, xx, y+8, 26, "cobalt", 2); k.text(f, xx+38, y+3, a, T, 14.5, "ink", lh=19); k.text(f, xx+38, y+23, b, R, 13, "ink2", lh=17)
        k.rect(f, 16, 764, 358, 1, "line"); k.dot(f, 32, 793, 15, "#EF4F2F"); k.text(f, 17, 783, "E", T, 13, "#FFFFFF", 30, "center", 20); k.text(f, 58, 783, "Elena, giovedì alle 8:05: annaffiata", M, 14, "ink", lh=20); k.homebar(f, "ink")
    today(False); during(); page(); today(True); return k

if __name__ == "__main__":
    for i, k in enumerate((cartellini(), mensole())): json.dump([{"command": "command.batch", "params": {"onError": "continue", "commands": k.s}}], open(f"{sys.argv[1]}/dir{i}.json", "w", encoding="utf-8"))

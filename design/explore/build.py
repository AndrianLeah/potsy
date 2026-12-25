import json, os, sys
from kit import Kit
from photos import crop

OUT = os.path.abspath(sys.argv[1]).replace("\\", "/"); os.makedirs(OUT+"/crops", exist_ok=True)
T, M, R = ("Onest", "SemiBold"), ("Onest", "Medium"), ("Onest", "Regular")
TOKENS = dict(ground=("#FFFFFF", "#0D1014"), panel=("#EEF1F4", "#1B2027"), ink=("#10151C", "#F3F6FA"), ink2=("#525C69", "#A6B0BE"), line=("#D5DBE2", "#323A45"), water=("#1F49D6", "#1F49D6"), action=("#1F49D6", "#7F9BFF"), onAction=("#FFFFFF", "#0D1014"))

NOPHOTO = {"Calatea"}   # shows a plant that has no picture yet

class P(Kit):
    def photo(self, f, name, x, y, w, h, level=0, r=4, done=False, tag=None, veil=.8, shot=None):
        """A photo under water up to `level` (0 dry, 1 just watered)."""
        g = self.frame(f, x, y, w, h, "panel", name="Photo/"+name, clip=True, cornerRadius=r)
        if name in NOPHOTO: self.icon(g, "leaf", w/2-13, 6, 26, "ink2", 1.8)
        else: self.n += 1; self.cmd("image.place", {"path": crop(name, w, h, OUT+"/crops", shot), "parent": {"$ref": g}, "x": 0, "y": 0, "width": w, "height": h, "name": name}, f"n{self.n}")
        if level:
            t = 0 if level >= 1 else h*(1-level); a = min(5, h*.03) if level < 1 else 0
            d = f"M0 {t+a:.1f} C{w*.2:.1f} {t-a:.1f} {w*.32:.1f} {t-a:.1f} {w*.5:.1f} {t+a*.4:.1f} C{w*.68:.1f} {t+a*1.8:.1f} {w*.8:.1f} {t+a*1.8:.1f} {w} {t:.1f} L{w} {h} L0 {h} Z"
            self.path(g, d, 0, 0, "water", name="Water", opacity=veil)
        if done: self.icon(g, "check", w/2-17, h/2-17, 34, "#FFFFFF", 3.4)
        if tag: self.text(g, 7, h-22, tag, T, 12.5, "#FFFFFF", w-8, lh=16)
        return g
    def moist(self, f, x, y, s=44):
        self.dot(f, x+s/2, y+s/2, s/2, "#FFFFFF", name="Still moist"); self.icon(f, "half", x+s*.23, y+s*.22, s*.54, "#10151C", 2.1)
    def family(self, f, x, y, ring):
        for i, (l, c) in enumerate((("P", "#1F49D6"), ("E", "#C2410C"), ("B", "#0F6B46"))):
            self.dot(f, x+i*25, y, 17, c, stroke=ring, strokeWeight=2.5, strokeAlign="outside"); self.text(f, x+i*25-15, y-10, l, T, 14, "#FFFFFF", 30, "center", 20)
    def tabs(self, f, on=0):
        self.rect(f, 0, 764, 390, 80, "ground"); self.rect(f, 0, 764, 390, 1, "line"); self.homebar(f, "ink")
        for i, (ic, t) in enumerate((("sun", "Oggi"), ("leaf", "Piante"), ("home", "Casa"), ("plus", "Aggiungi"))):
            c = "action" if i == on else "ink2"; x = i*97.5; self.icon(f, ic, x+36.7, 773, 24, c, 2.4 if i == on else 1.9); self.text(f, x, 800, t, T if i == on else M, 12.5, c, 97.5, "center", 18)
    def toast(self, f, y, t): self.rect(f, 12, y, 366, 48, "ink", 8); self.text(f, 28, y+14, t, M, 14.5, "ground", lh=20); self.text(f, 270, y+14, "Annulla", T, 14.5, "ground", 92, "right", 20, textDecoration="underline")

SUD = (("Rosmarino", "Basilico", "Salvia"), (("Aloe", .8), ("Timo", .5))); SOG = (("Potos", "Ficus"), (("Pilea", .5), ("Monstera", .62), ("Calatea", .72), ("Sansevieria", .88))); NOR = ((), (("Menta", .55), ("Prezzemolo", .62), ("Spatifillo", .75)))

# ------------------------------------------------------------ C: Livello dell'acqua, every plant on one wall
def wall():
    k = P("C Livello", TOKENS, {}); H = ("Bricolage Grotesque", "ExtraBold", {"opsz": 48, "wdth": 88, "wght": 800}); B = ("Bricolage Grotesque", "Bold", {"opsz": 22, "wdth": 92, "wght": 700}); G = 4
    def place(f, y, name, sub, group, act, done=()):
        dry, fine = group; k.text(f, 16, y, name, B, 22, "ink", lh=28); w = {"Balcone sud": 129, "Soggiorno": 110, "Balcone nord": 137}[name]; k.text(f, 16+w, y+6, sub, R, 14, "ink2", lh=18)
        if act: k.rect(f, 282, y-3, 92, 34, "action", 6); k.icon(f, "can", 290, y+4, 20, "onAction", 1.9); k.text(f, 314, y+4, act, T, 14, "onAction", lh=20)
        y += 38
        if dry:
            w = (358-G*(len(dry)-1))/len(dry)
            for i, n in enumerate(dry):
                st = dict(done).get(n); x = 16+i*(w+G)
                g = k.photo(f, n, x, y, w, 148, {"full": 1, "moist": .46}.get(st, .07), done=st == "full")
                if st is None: k.moist(g, w-50, 148-50)
                k.text(f, x, y+152, n, T if st is None else M, 15, "ink" if st is None else "ink2", w, lh=20)
                if st == "moist": k.text(g, 9, 148-28, "tra 3 giorni", T, 14, "#FFFFFF", lh=18)
            y += 180
        w = (358-G*(len(fine)-1))/len(fine)
        for i, (n, l) in enumerate(fine): k.photo(f, n, 16+i*(w+G), y, w, 62, l, tag=n)
        return y+62+24
    def head(f, a): k.status(f, "ink"); k.text(f, 15, 52, a, H, 36, "ink", lh=42, ls=-.6); k.family(f, 306, 74, "ground"); k.text(f, 16, 96, "Annaffiata? Tocca la foto. Ancora umida? Tocca", R, 14, "ink2", lh=20); k.icon(f, "half", 331, 96, 18, "ink", 1.9)
    def today(dark):
        f = k.screen("C1 Oggi"+(" scuro" if dark else ""), "ground", dark); head(f, "5 da controllare")
        y = place(f, 134, "Balcone sud", "sole, vento", SUD, "Tutte 3"); y = place(f, y, "Soggiorno", "sole al mattino", SOG, "Tutte 2"); place(f, y, "Balcone nord", "bene fino a giovedì", NOR, None); k.tabs(f)
    def during():
        f = k.screen("C2 Durante il giro", "ground"); head(f, "Ne resta 1"); y = place(f, 134, "Balcone sud", "annaffiato da te", SUD, None, [(n, "full") for n in SUD[0]])
        y = place(f, y, "Soggiorno", "sole al mattino", SOG, None, [("Potos", "moist")]); place(f, y, "Balcone nord", "bene fino a giovedì", NOR, None); k.toast(f, 716, "Potos: ricontrolli tra 3 giorni"); k.tabs(f)
    def page():
        f = k.screen("C3 Scheda", "ground"); g = k.photo(f, "Rosmarino", 0, 0, 390, 396, .12, 0)
        k.text(g, 16, 367, "Terra quasi asciutta, acqua 5 giorni fa", T, 14.5, "#FFFFFF", lh=20)
        for x, ic in ((12, "back"), (334, "more")): k.dot(f, x+22, 76, 22, "#FFFFFF"); k.icon(f, ic, x+10, 64, 24, "#10151C", 2.4)
        k.text(f, 15, 408, "Rosmarino", H, 40, "ink", lh=46, ls=-.8); k.text(f, 17, 454, "Salvia rosmarinus, Balcone sud", R, 15, "ink2", lh=20)
        k.rect(f, 16, 488, 190, 58, "action", 8); k.icon(f, "can", 36, 504, 26, "onAction", 2.2); k.text(f, 72, 507, "Annaffiata", T, 16, "onAction", lh=20)
        k.rect(f, 212, 488, 162, 58, None, 8, stroke="ink", strokeWeight=1.8, strokeAlign="inside"); k.icon(f, "half", 225, 504, 26, "ink", 2.2); k.text(f, 258, 507, "Ancora umida", T, 15, "ink", lh=20)
        k.text(f, 16, 566, "Com’è cresciuto", B, 20, "ink", lh=26); k.text(f, 200, 570, "Aggiungi foto", T, 14.5, "action", 174, "right", 20)
        for i, m in enumerate(("gen", "feb", "mar", "apr")): k.photo(f, "Rosmarino", 16+i*92.5, 600, 80.5, 80.5, 0, shot=i); k.text(f, 16+i*92.5, 684, m, M, 13, "ink2", lh=17)
        k.text(f, 16, 716, "Asciuga in 5 giorni", B, 20, "ink", lh=26); k.text(f, 200, 720, "a febbraio erano 11", R, 14, "ink2", 174, "right", 20)
        for i, (ic, a, b) in enumerate((("sun", "Sole pieno", "6 ore al giorno"), ("depth", "Asciutta a 5 cm", "prima di bagnare"))):
            x = 16+i*183; k.icon(f, ic, x, 764, 26, "action", 2); k.text(f, x+38, 758, a, T, 14.5, "ink", lh=19); k.text(f, x+38, 778, b, R, 13, "ink2", lh=17)
        k.rect(f, 0, 812, 390, 32, "ground"); k.homebar(f, "ink")
    today(False); during(); page(); today(True); return k

# ------------------------------------------------------------ D: Una alla volta, one big photo at a time
def one():
    k = P("D Una alla volta", TOKENS, {}); H = ("Big Shoulders Display", "Black"); D = ("Big Shoulders Display", "ExtraBold"); ALL = SUD[0]+SOG[0]
    def turn(name, plant, sub, states, whole, dark=False, toast=None):
        f = k.screen(name, "ground", dark); g = k.photo(f, plant, 0, 0, 390, 492, .06, 0); k.rect(g, 0, 0, 390, 96, "#10151C", name="Shade"); k.cmd("node.set", {"ids": [{"$ref": f"n{k.n}"}], "props": {"fills": [{"type": "linearGradient", "stops": ["#10151CB8", "#10151C00"], "from": [0.5, 0], "to": [0.5, 1]}]}}); k.status(f, "#FFFFFF")
        if whole: k.rect(g, 14, 404, 218, 48, "#FFFFFF", 6); k.icon(g, "can", 26, 416, 24, "#10151C", 2); k.text(g, 58, 418, whole, T, 14.5, "#10151C", lh=20)
        for i, (n, s) in enumerate(zip(ALL, states)):
            x = 16+i*50+(10 if i > 2 else 0); now = n == plant
            if now: k.rect(f, x-3, 503, 50, 50, None, 7, stroke="ink", strokeWeight=2.5, strokeAlign="inside")
            q = k.photo(f, n, x, 506, 44, 44, {"full": 1, "moist": .5}.get(s, 0)); 
            if s == "full": k.icon(q, "check", 11, 11, 22, "#FFFFFF", 3)
            if s == "moist": k.icon(q, "half", 11, 13, 22, "#FFFFFF", 2.2)
        left = sum(s is None for s in states); k.text(f, 280, 517, "ultima" if left == 1 else f"altre {left-1}", M, 15, "ink2", 94, "right", 20)
        k.text(f, 15, 560, plant, H, 54, "ink", lh=58); k.text(f, 17, 620, sub, R, 15, "ink2", lh=20)
        k.rect(f, 16, 654, 200, 92, "action", 8); k.icon(f, "can", 98, 668, 36, "onAction", 2.6); k.text(f, 16, 711, "Annaffiata", T, 17, "onAction", 200, "center", 22)
        k.rect(f, 222, 654, 152, 92, None, 8, stroke="ink", strokeWeight=2, strokeAlign="inside"); k.icon(f, "half", 280, 668, 36, "ink", 2.6); k.text(f, 222, 711, "Ancora umida", T, 17, "ink", 152, "center", 22)
        if toast: k.toast(f, 432, toast)
        k.tabs(f)
    def finished():
        f = k.screen("D3 Finito", "ground"); k.status(f, "ink"); k.text(f, 15, 54, "Finito", H, 66, "ink", lh=66); k.family(f, 306, 88, "ground"); k.text(f, 17, 128, "4 annaffiate, 1 ancora umida.", M, 16.5, "ink", lh=22); y = 170
        for d, ns in (("Domani", ("Timo",)), ("Giovedì", ("Menta", "Pilea")), ("Venerdì", ("Potos", "Prezzemolo", "Calatea")), ("Più avanti", ("Orchidea", "Monstera", "Aloe", "Sansevieria", "Falangio", "Spatifillo"))):
            k.text(f, 16, y, d, D, 25, "ink", lh=30); y += 36
            for i, n in enumerate(ns): 
                w = 116.7; x = 16+(i % 3)*(w+4); yy = y+(i//3)*108; k.photo(f, n, x, yy, w, 78, {"Domani": .25, "Giovedì": .42, "Venerdì": .5}.get(d, .85)); k.text(f, x, yy+81, n, M, 14, "ink", w, lh=18)
            y += 108*((len(ns)+2)//3)+8
        k.tabs(f)
    turn("D1 Oggi", "Rosmarino", "Balcone sud. Acqua 5 giorni fa.", [None]*5, "Tutte 3 del Balcone sud"); turn("D2 Durante il giro", "Ficus", "Soggiorno. Acqua 9 giorni fa.", ["full"]*3+["moist", None], None, False, "Potos: ricontrolli tra 3 giorni")
    finished(); turn("D1 Oggi scuro", "Basilico", "Balcone sud. Acqua 4 giorni fa.", ["full"]+[None]*4, None, True); return k

if __name__ == "__main__":
    for i, k in enumerate((wall(), one())): json.dump([{"command": "command.batch", "params": {"onError": "continue", "commands": k.s}}], open(f"{OUT}/dir{i}.json", "w", encoding="utf-8"))

"""Three directions, the same two screens. Each has one typeface, one corner, one main button, one second button, one row."""
import json, os, sys
from kit import Kit
from photos import crop

OUT = os.path.abspath(sys.argv[1]).replace("\\", "/"); os.makedirs(OUT+"/crops", exist_ok=True)
CARE = (("Luce", "Sole pieno, 6 ore"), ("Acqua", "Quando è asciutta a 5 cm"), ("Concime", "Da marzo a settembre"), ("Cani e gatti", "Sicuro"))
LOG = (("Giovedì 8 aprile", "Annaffiata, Elena"), ("Martedì 6 aprile", "Ancora umida, Bruno"), ("Giovedì 1 aprile", "Annaffiata, Paolo"))
SUD = (("Rosmarino", None), ("Basilico", "4 giorni fa"), ("Salvia", "5 giorni fa")); SOG = (("Potos", "8 giorni fa"), ("Ficus", "9 giorni fa"))

class S(Kit):
    """r: corner of photos and buttons, f: (bold, semibold, regular) of the only typeface."""
    def __init__(self, name, tokens, r, f): super().__init__(name, tokens, {}); self.r = r; self.b, self.m, self.t = f
    def img(self, f, n, x, y, w, h, r=None, shot=None):
        g = self.frame(f, x, y, w, h, "line", name="Photo/"+n, clip=True, cornerRadius=self.r if r is None else r)
        self.n += 1; self.cmd("image.place", {"path": crop(n, w, h, OUT+"/crops", shot), "parent": {"$ref": g}, "x": 0, "y": 0, "width": w, "height": h, "name": n}, f"n{self.n}")
    def main(self, f, x, y, w, h, t="Annaffiata", s=15): self.rect(f, x, y, w, h, "act", min(self.r, h/2), name="Button/Main"); self.text(f, x, y+h/2-10, t, self.m, s, "onAct", w, "center", 20)
    def second(self, f, x, y, w, h, t="Umida", s=15): self.rect(f, x, y, w, h, "act2", min(self.r, h/2), name="Button/Second"); self.text(f, x, y+h/2-10, t, self.m, s, "onAct2", w, "center", 20)
    def link(self, f, x, y, w, t): self.text(f, x, y, t, self.m, 15, "link", w, "right", 20)
    def tabs(self, f, on=0):
        self.rect(f, 0, 764, 390, 80, "bar", name="Tab bar"); self.rect(f, 0, 764, 390, 1, "line"); self.homebar(f, "ink")
        for i, (ic, t) in enumerate((("sun", "Oggi"), ("leaf", "Piante"), ("home", "Casa"), ("plus", "Aggiungi"))):
            c = "link" if i == on else "ink2"; x = i*97.5; self.icon(f, ic, x+36.7, 773, 24, c, 2.2); self.text(f, x, 800, t, self.m, 12.5, c, 97.5, "center", 18)
    def row(self, f, y, n, when, x=16, w=358, ps=60, line=True, sub="ink2"):
        """The one row: photo, name, when, then the two answers. Without `when` it has just been done."""
        self.img(f, n, x, y+10, ps, ps); tx = x+ps+12
        if when: self.text(f, tx, y+18, n, self.m, 17, "ink", lh=22); self.text(f, tx, y+41, when, self.t, 14, sub, lh=18); self.second(f, x+w-168, y+18, 66, 44); self.main(f, x+w-96, y+18, 96, 44)
        else: self.text(f, tx, y+18, n, self.m, 17, "ink", lh=22); self.icon(f, "check", tx-2, y+41, 18, "link", 2.6); self.text(f, tx+20, y+41, "Annaffiata adesso", self.t, 14, sub, lh=18); self.link(f, x+w-90, y+30, 90, "Annulla")
        if line: self.rect(f, tx, y+79, w-ps-12, 1, "line")
    def facts(self, f, y, rows, x=16, w=358, h=44):
        for i, (a, b) in enumerate(rows):
            self.text(f, x, y+12+i*h, a, self.t, 15, "ink2", lh=20); self.text(f, x+118, y+12+i*h, b, self.m, 15, "ink", w-118, "right", 20)
            if i < len(rows)-1: self.rect(f, x, y+h-1+i*h, w, 1, "line")
    def nav(self, f, y=54): self.icon(f, "back", 10, y, 28, "ink", 2.4); self.icon(f, "more", 350, y+2, 24, "ink")

# 1. Lista: like the phone's own apps. White, thin lines, one green.
def lista():
    k = S("1 Lista", dict(ground=("#FFFFFF", "#101512"), bar=("#FFFFFF", "#101512"), ink=("#141B16", "#EEF3EF"), ink2=("#5B675F", "#A2AFA6"), line=("#DFE5E0", "#2B342E"), act=("#1B6B3A", "#6FCB8F"), onAct=("#FFFFFF", "#0D1510"), act2=("#E4F0E7", "#223229"), onAct2=("#14532C", "#BFE8CC"), link=("#1B6B3A", "#6FCB8F")), 12, (("Onest", "Bold"), ("Onest", "SemiBold"), ("Onest", "Regular")))
    f = k.screen("1 Oggi", "ground"); k.status(f, "ink"); k.text(f, 16, 52, "Oggi", k.b, 34, "ink", lh=42, ls=-.5); k.text(f, 16, 94, "4 piante da controllare", k.t, 16, "ink2", lh=22)
    def group(y, t, rows): k.text(f, 16, y, t, k.b, 20, "ink", lh=26); k.link(f, 214, y+3, 160, "Tutte annaffiate"); [k.row(f, y+30+i*80, n, w, line=i < len(rows)-1) for i, (n, w) in enumerate(rows)]
    group(136, "Balcone sud", SUD); group(424, "Soggiorno", SOG); k.text(f, 16, 632, "Domani", k.b, 20, "ink", lh=26); k.img(f, "Timo", 16, 672, 60, 60); k.text(f, 88, 680, "Timo", k.m, 17, "ink", lh=22); k.text(f, 88, 703, "Balcone sud", k.t, 14, "ink2", lh=18); k.tabs(f)
    f = k.screen("1 Scheda", "ground"); k.status(f, "ink"); k.nav(f); k.img(f, "Salvia", 16, 96, 358, 236); k.text(f, 16, 344, "Salvia", k.b, 28, "ink", lh=36, ls=-.3); k.text(f, 16, 380, "Balcone sud, acqua 5 giorni fa", k.t, 16, "ink2", lh=22)
    k.second(f, 16, 416, 150, 52, "Ancora umida", 16); k.main(f, 174, 416, 200, 52, s=16); k.text(f, 16, 490, "Cura", k.b, 20, "ink", lh=26); k.facts(f, 514, CARE); k.text(f, 16, 704, "Ultimi controlli", k.b, 20, "ink", lh=26); k.facts(f, 728, LOG); k.rect(f, 0, 816, 390, 28, "ground"); k.homebar(f, "ink"); return k

# 2. Album: the photos are the interface. Black on white, square corners, no other colour.
def album():
    k = S("2 Album", dict(ground=("#FFFFFF", "#0E0E0E"), bar=("#FFFFFF", "#0E0E0E"), ink=("#0E0E0E", "#F5F5F5"), ink2=("#5E5E5E", "#ABABAB"), line=("#E0E0E0", "#303030"), act=("#0E0E0E", "#F5F5F5"), onAct=("#FFFFFF", "#0E0E0E"), act2=("#ECECEC", "#2A2A2A"), onAct2=("#0E0E0E", "#F5F5F5"), link=("#0E0E0E", "#F5F5F5")), 0, (("Manrope", "ExtraBold"), ("Manrope", "Bold"), ("Manrope", "Medium")))
    f = k.screen("2 Oggi", "ground"); k.status(f, "ink"); k.text(f, 16, 52, "Oggi", k.b, 34, "ink", lh=42, ls=-.8); k.text(f, 16, 94, "4 piante da controllare", k.t, 16, "ink2", lh=22)
    def card(x, y, n, w):
        k.img(f, n, x, y, 175, 176); k.text(f, x, y+182, n, k.m, 17, "ink", lh=22)
        if w: k.text(f, x, y+204, w, k.t, 14, "ink2", lh=18); k.second(f, x, y+228, 66, 44); k.main(f, x+70, y+228, 105, 44)
        else: k.text(f, x, y+204, "Annaffiata adesso", k.t, 14, "ink2", lh=18); k.second(f, x, y+228, 175, 44, "Annulla")
    def head(y, t): k.text(f, 16, y, t, k.b, 20, "ink", lh=26, ls=-.3); k.link(f, 214, y+3, 160, "Tutte annaffiate")
    head(134, "Balcone sud"); card(16, 168, "Rosmarino", None); card(199, 168, "Basilico", "4 giorni fa"); card(16, 464, "Salvia", "5 giorni fa"); head(756, "Soggiorno"); k.tabs(f)
    f = k.screen("2 Scheda", "ground"); k.img(f, "Salvia", 0, 0, 390, 390); k.rect(f, 0, 0, 390, 92, "ground"); k.status(f, "ink"); k.nav(f, 52); k.text(f, 16, 402, "Salvia", k.b, 34, "ink", lh=42, ls=-.8); k.text(f, 16, 444, "Balcone sud, acqua 5 giorni fa", k.t, 16, "ink2", lh=22)
    k.second(f, 16, 480, 150, 52, "Ancora umida", 16); k.main(f, 170, 480, 204, 52, s=16)
    k.text(f, 16, 552, "Cura", k.b, 20, "ink", lh=26, ls=-.3); k.facts(f, 576, CARE); k.text(f, 16, 766, "Foto", k.b, 20, "ink", lh=26, ls=-.3); [k.img(f, "Salvia", 16+i*90.5, 798, 86.5, 86, shot=i) for i in range(4)]; k.rect(f, 0, 822, 390, 22, "ground"); k.homebar(f, "ink"); return k

# 3. Stanze: one colour per place, everywhere that place appears. Soft round blocks.
def stanze():
    F = lambda st, w, o: ("Bricolage Grotesque", st, {"opsz": o, "wdth": 96, "wght": w})
    k = S("3 Stanze", dict(ground=("#FFFFFF", "#141218"), bar=("#FFFFFF", "#141218"), ink=("#221A2B", "#F6F1FA"), ink2=("#544A5E", "#C3B8CD"), line=("#221A2B1F", "#FFFFFF24"), act=("#221A2B", "#F6F1FA"), onAct=("#FFFFFF", "#221A2B"), act2=("#FFFFFF", "#FFFFFF24"), onAct2=("#221A2B", "#F6F1FA"), link=("#221A2B", "#F6F1FA"),
        south=("#FFD25E", "#5B430A"), living=("#BFE3A8", "#2C4A20"), north=("#B5D3FA", "#1F3E66")), 22, (F("Bold", 700, 28), F("SemiBold", 600, 16), F("Regular", 400, 14)))
    f = k.screen("3 Oggi", "ground"); k.status(f, "ink"); k.text(f, 16, 52, "Oggi", k.b, 34, "ink", lh=42, ls=-.5); k.text(f, 16, 94, "4 piante da controllare", k.t, 16, "ink2", lh=22)
    def block(y, c, t, rows):
        k.rect(f, 8, y, 374, 52+len(rows)*80+4, c, 28, name="Place/"+t); k.text(f, 24, y+16, t, k.b, 21, "ink", lh=26); k.link(f, 210, y+19, 160, "Tutte annaffiate"); [k.row(f, y+48+i*80, n, w, 20, 350, line=i < len(rows)-1) for i, (n, w) in enumerate(rows)]
    block(128, "south", "Balcone sud", SUD); block(432, "living", "Soggiorno", SOG)
    k.rect(f, 8, 656, 374, 200, "north", 28, name="Place/Balcone nord"); k.text(f, 24, 672, "Balcone nord", k.b, 21, "ink", lh=26); k.text(f, 24, 700, "Tutto a posto fino a giovedì", k.t, 15, "ink2", lh=20); [k.img(f, n, 24+i*68, 730, 60, 60) for i, n in enumerate(("Menta", "Prezzemolo", "Spatifillo"))]; k.tabs(f)
    f = k.screen("3 Scheda", "south"); k.status(f, "ink"); k.nav(f); k.img(f, "Salvia", 8, 96, 374, 252, 28); k.text(f, 24, 360, "Salvia", k.b, 34, "ink", lh=42, ls=-.5); k.text(f, 24, 402, "Balcone sud, acqua 5 giorni fa", k.t, 16, "ink2", lh=22)
    k.second(f, 16, 438, 150, 52, "Ancora umida", 16); k.main(f, 174, 438, 200, 52, s=16)
    k.rect(f, 8, 508, 374, 230, "ground", 28, name="Block"); k.text(f, 24, 522, "Cura", k.b, 21, "ink", lh=26); k.facts(f, 550, CARE, 24, 342); k.rect(f, 8, 746, 374, 180, "ground", 28, name="Block"); k.text(f, 24, 760, "Ultimi controlli", k.b, 21, "ink", lh=26); k.facts(f, 786, LOG, 24, 342); k.homebar(f, "ink"); return k

if __name__ == "__main__":
    for i, k in enumerate((lista(), album(), stanze())): json.dump([{"command": "command.batch", "params": {"onError": "continue", "commands": k.s}}], open(f"{OUT}/dir{i}.json", "w", encoding="utf-8"))

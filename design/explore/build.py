import json, os, sys
from kit import Kit
from photos import crop, sunk

OUT = os.path.abspath(sys.argv[1]).replace("\\", "/"); os.makedirs(OUT+"/crops", exist_ok=True); AIR = sys.argv[2] if len(sys.argv) > 2 else "#FCEE94"
T, M, R = ("Onest", "SemiBold"), ("Onest", "Medium"), ("Onest", "Regular")
H = ("Bricolage Grotesque", "ExtraBold", {"opsz": 60, "wdth": 88, "wght": 800}); B = ("Bricolage Grotesque", "Bold", {"opsz": 22, "wdth": 92, "wght": 700})
TOKENS = dict(air=(AIR, "#0C1013"), ink=("#0B1533", "#F1F5FF"), ink2=("#43506F", "#A9B4CC"), sea=("#1D45CC", "#16369F"), foam=("#FFFFFF", "#9DB6FF"), white=("#FFFFFF", "#FFFFFF"))
NOPHOTO = {"Calatea"}   # a plant that has no picture yet
# plants under water, in order of their next check
SOON = [("Timo", "domani"), ("Menta", "giovedì"), ("Pilea", "giovedì"), ("Prezzemolo", "venerdì"), ("Calatea", "venerdì"), ("Monstera", "sabato"), ("Spatifillo", "sabato"), ("Gomma", "domenica"), ("Falangio", "domenica"), ("Orchidea", "20 aprile"), ("Anturio", "20 aprile"), ("Dracena", "22 aprile"), ("Aloe", "25 aprile"), ("Zamia", "28 aprile"), ("Sansevieria", "30 aprile")]
G = 2

class Water(Kit):
    def img(self, f, path, name, x, y, w, h): self.n += 1; self.cmd("image.place", {"path": path, "parent": {"$ref": f}, "x": x, "y": y, "width": w, "height": h, "name": name}, f"n{self.n}")
    def grad(self, f, x, y, w, h, a, b, name="Depth"):
        self.rect(f, x, y, w, h, a, name=name); self.cmd("node.set", {"ids": [{"$ref": f"n{self.n}"}], "props": {"fills": [{"type": "linearGradient", "stops": [a, b], "from": [.5, 0], "to": [.5, 1]}]}})
    def surface(self, f, y, h, back=True, dark=False):
        """The waterline: one long wave over the whole width, what it covers stays visible down to y + h."""
        top = lambda y, a, s: f"M0 {y+a*s:.1f} C40 {y-a*1.5:.1f} 92 {y-a*1.7:.1f} 138 {y-a*.1:.1f} C182 {y+a*1.5:.1f} 226 {y+a*1.6:.1f} 268 {y:.1f} C308 {y-a*1.5:.1f} 352 {y-a*1.1:.1f} 390 {y+a*.7:.1f}"
        if back: self.path(f, top(y-7, 8, -.6)+f" L390 {y+h} L0 {y+h} Z", 0, 0, "sea", name="Water behind", opacity=.45)
        self.path(f, top(y, 9, .8)+f" L390 {y+h} L0 {y+h} Z", 0, 0, "sea", name="Water", opacity=.66); self.grad(f, 0, y+8, 390, h-8, "#1D45CC00", "#1D45CC" if not dark else "#16369F", "Below the surface"); self.line(f, top(y, 9, .8), "foam", 2.4)
    def family(self, f, x, y, ring):
        for i, (l, c) in enumerate((("P", "#7A35B8"), ("E", "#C2410C"), ("B", "#0F6B46"))):
            self.dot(f, x+i*25, y, 17, c, stroke=ring, strokeWeight=2.5, strokeAlign="outside"); self.text(f, x+i*25-15, y-10, l, T, 14, "#FFFFFF", 30, "center", 20)
    def tabs(self, f, on=0):
        self.grad(f, 0, 716, 390, 128, "#07123F00", "#07123F"); self.rect(f, 0, 764, 390, 80, "#07123F", name="Tab bar"); self.homebar(f, "white")
        for i, (ic, t) in enumerate((("sun", "Oggi"), ("leaf", "Piante"), ("home", "Casa"), ("plus", "Aggiungi"))):
            x = i*97.5; c = "#FFFFFF" if i == on else "#A9BDF5"; self.icon(f, ic, x+36.7, 773, 24, c, 2.5 if i == on else 1.9); self.text(f, x, 800, t, T if i == on else M, 12.5, c, 97.5, "center", 18)
    def under(self, f, y, plants, cols=3, h=112, deep0=0., step=.28, fade=True, dark=False):
        w = (390-G*(cols-1))/cols
        for i, (n, when) in enumerate(plants):
            r = i//cols; x = (i % cols)*(w+G); yy = y+r*(h+G); d = min(1, deep0+r*step)
            if n in NOPHOTO: self.rect(f, x, yy, w, h, "#%02X%02X%02X" % tuple(round(a+(b-a)*d) for a, b in zip((38, 78, 214), (18, 42, 140))), name="No photo"); self.icon(f, "leaf", x+w/2-17, yy+18, 34, "#B9C9FF", 2)
            else: self.img(f, sunk(n, w, h, OUT+"/crops", d), n, x, yy, w, h)
            if fade and not r: self.grad(f, x, yy, w, 40, "#1D45CC" if not dark else "#16369F", "#1D45CC00", "Light from above")
            self.grad(f, x, yy+h-68, w, 68, "#07123F00", "#07123FB8", "Shade"); self.text(f, x+10, yy+h-39, n, T, 14.5, "white", w-12, lh=18); self.text(f, x+10, yy+h-21, when, M, 12.5, "#D3DEFF", w-12, lh=16)
    def dry(self, f, y, h, plants, lift=0, cap=True):
        """Plants to check, in full colour. `lift` keeps the button above the waterline."""
        w = (390-G*(len(plants)-1))/len(plants)
        for i, n in enumerate(plants):
            x = i*(w+G); self.img(f, crop(n, w, h, OUT+"/crops"), n, x, y, w, h)
            tw = {"Rosmarino": 91, "Basilico": 76, "Salvia": 65, "Potos": 60, "Ficus": 58}[n]; self.path(f, f"M{x} {y-1} L{x+tw+8} {y-1} L{x+tw+8} {y+18} C{x+tw+8} {y+23} {x+tw+4} {y+26} {x+tw} {y+26} L{x} {y+26} Z", 0, 0, "air", name="Name tab"); self.text(f, x+(16 if not i else 9)-(6 if len(plants) > 2 and not i else 0), y+1, n, T, 15, "ink", lh=20)
            self.rect(f, x+w-92, y+h-lift-50, 84, 42, "air", 21, name="Still moist"); self.icon(f, "half", x+w-83, y+h-lift-40, 21, "ink", 2); self.text(f, x+w-58, y+h-lift-39, "Umida", T, 14, "ink", lh=20)
    def band(self, f, y, name, sub, act):
        self.text(f, 16, y+6, name, B, 21, "ink", lh=28); self.text(f, 16+{"Balcone sud": 125, "Soggiorno": 106}[name], y+12, sub, R, 14, "ink2", lh=18)
        if act: self.rect(f, 270, y+3, 108, 36, "ink", 18); self.icon(f, "can", 282, y+10, 21, "air", 2); self.text(f, 308, y+11, act, T, 14, "air", lh=20)
    def toast(self, f, y, t): self.rect(f, 12, y, 366, 48, "#FFFFFF", 24, name="Undo"); self.text(f, 32, y+14, t, M, 14.5, "#0B1533", lh=20); self.text(f, 266, y+14, "Annulla", T, 14.5, "#1D45CC", 92, "right", 20)

def build():
    k = Water("C2 Linea", TOKENS, {})
    def head(f, a, b, c="ink", c2="ink2"): k.status(f, c); k.text(f, 15, 46, a, H, 38, c, lh=44, ls=-.7); k.family(f, 306, 68, "air"); k.text(f, 16, 90, b, M, 14.5, c2, lh=20)
    def today(dark):
        f = k.screen("E1 Oggi"+(" scuro" if dark else ""), "air", dark); head(f, "5 da controllare", "Annaffiata? Tocca la foto.")
        k.band(f, 116, "Balcone sud", "sole, vento", "Tutte 3"); k.dry(f, 160, 160, ("Rosmarino", "Basilico", "Salvia")); k.band(f, 322, "Soggiorno", "sole al mattino", "Tutte 2"); k.dry(f, 366, 196, ("Potos", "Ficus"), 46)
        k.rect(f, 0, 562, 390, 282, "sea"); k.under(f, 564, SOON[:6], dark=dark); k.surface(f, 528, 36, dark=dark); k.tabs(f)
    def during():
        f = k.screen("E2 Durante il giro", "air"); head(f, "Ne resta 1", "Annaffiata? Tocca la foto."); k.band(f, 116, "Soggiorno", "sole al mattino", None); k.dry(f, 160, 236, ("Ficus",), 50)
        k.rect(f, 0, 396, 390, 448, "sea"); k.under(f, 398, SOON[:3]+[("Potos", "venerdì")]+SOON[3:8]); k.surface(f, 358, 40); k.grad(f, 0, 632, 390, 72, "#07123F00", "#07123F"); k.rect(f, 0, 704, 390, 60, "#07123F"); k.tabs(f); k.toast(f, 706, "Potos: ricontrolli tra 3 giorni")
    def finished():
        f = k.screen("E3 Finito", "air"); k.status(f, "ink"); k.rect(f, 0, 98, 390, 746, "sea"); k.surface(f, 78, 22); k.family(f, 306, 146, "sea"); k.text(f, 15, 122, "Tutto a posto", H, 40, "white", lh=48, ls=-.8)
        k.text(f, 16, 172, "Domani c’è solo il timo.", M, 16, "#D3DEFF", lh=22); k.under(f, 214, [SOON[0], SOON[1], SOON[2], ("Potos", "venerdì")]+SOON[3:14], step=.2); k.tabs(f)
    def page():
        f = k.screen("E4 Scheda", "air"); k.img(f, crop("Rosmarino", 390, 430, OUT+"/crops"), "Rosmarino", 0, 0, 390, 430); k.grad(f, 0, 0, 390, 96, "#07123FA0", "#07123F00"); k.status(f, "white")
        for x, ic in ((12, "back"), (334, "more")): k.dot(f, x+22, 76, 22, "#FFFFFF"); k.icon(f, ic, x+10, 64, 24, "#0B1533", 2.4)
        k.rect(f, 0, 428, 390, 416, "sea"); k.grad(f, 0, 500, 390, 344, "#07123F00", "#07123F"); k.surface(f, 376, 54)
        k.text(f, 15, 398, "Rosmarino", H, 46, "white", lh=52, ls=-1); k.text(f, 17, 452, "Balcone sud. Acqua 5 giorni fa, terra quasi asciutta.", M, 14.5, "#DCE5FF", lh=20)
        k.rect(f, 14, 488, 190, 60, "#FFFFFF", 30); k.icon(f, "can", 36, 505, 26, "#0B1533", 2.2); k.text(f, 72, 508, "Annaffiata", T, 16, "#0B1533", lh=20)
        k.rect(f, 212, 488, 164, 60, None, 30, stroke="#FFFFFF", strokeWeight=2, strokeAlign="inside"); k.icon(f, "half", 228, 505, 26, "#FFFFFF", 2.2); k.text(f, 260, 508, "Ancora umida", T, 15, "#FFFFFF", lh=20)
        k.text(f, 16, 566, "Com’è cresciuto", B, 20, "white", lh=26); k.text(f, 200, 570, "Aggiungi foto", T, 14.5, "#FFFFFF", 174, "right", 20, textDecoration="underline")
        for i, m in enumerate(("gen", "feb", "mar", "apr")): k.img(f, crop("Rosmarino", 96, 96, OUT+"/crops", i), m, i*98, 600, 96, 96); k.text(f, i*98+(16 if not i else 8), 700, m, M, 13, "#DCE5FF", lh=17)
        k.text(f, 16, 728, "Asciuga in 5 giorni", B, 20, "white", lh=26); k.text(f, 200, 732, "a febbraio erano 11", R, 14, "#DCE5FF", 174, "right", 20)
        for i, (ic, a, b) in enumerate((("sun", "Sole pieno", "6 ore al giorno"), ("depth", "Asciutta a 5 cm", "prima di bagnare"))): x = 16+i*183; k.icon(f, ic, x, 774, 26, "#FFFFFF", 2); k.text(f, x+38, 768, a, T, 14.5, "white", lh=19); k.text(f, x+38, 788, b, R, 13, "#DCE5FF", lh=17)
        k.homebar(f, "white")
    today(False); during(); finished(); page(); today(True); return k

if __name__ == "__main__": json.dump([{"command": "command.batch", "params": {"onError": "continue", "commands": build().s}}], open(f"{OUT}/dir0.json", "w", encoding="utf-8"))

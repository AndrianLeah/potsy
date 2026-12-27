"""The design system: variables, text styles, icons and components of the houseplant app."""
import os, re
from kit import Fig, FONT

COLOURS = {"ground": ("#FFFFFF", "#101512"), "ink": ("#141B16", "#EEF3EF"), "ink2": ("#56645A", "#A2AFA6"), "line": ("#DFE5E0", "#2B342E"), "act": ("#1B6B3A", "#6FCB8F"), "onAct": ("#FFFFFF", "#0D1510"), "act2": ("#E4F0E7", "#223229"), "onAct2": ("#14532C", "#BFE8CC"),
           "water": ("#2E7DF0", "#6BA6FF"), "leaf": ("#3FA65A", "#6FCB8F"), "bad": ("#B23A22", "#FF9C85"), "pot": ("#D97A4E", "#D97A4E"), "potInk": ("#3A1A0C", "#3A1A0C"), "bloom": ("#FF7A9C", "#FF7A9C"), "sun": ("#FFC93C", "#FFC93C"), "white": ("#FFFFFF", "#FFFFFF"), "shade": ("#0000007A", "#000000A6")}
NUMBERS = {"corner": 12, "space/4": 4, "space/8": 8, "space/12": 12, "space/16": 16, "space/24": 24}
WORDS = [("Umida", "Moist"), ("Annaffiata", "Watered"), ("Ancora umida", "Still moist"), ("Annulla", "Undo"), ("Tutte annaffiate", "All watered"), ("Oggi", "Today"), ("Piante", "Plants"), ("Casa", "Home"), ("Aggiungi", "Add")]
TEXT = {"Title": (36, 42, "Bold"), "Heading": (20, 26, "Bold"), "Name": (17, 22, "SemiBold"), "Lead": (16, 22, "Regular"), "Button": (16, 22, "SemiBold"), "Body": (15, 20, "Regular"), "Strong": (15, 20, "SemiBold"), "Small": (14, 19, "Regular"), "Tab": (13, 18, "SemiBold")}

# 24 x 24; s: line, f: filled
ICONS = {
 "today": [("f", "M12 7.6 C14.4 7.6 16.4 9.6 16.4 12 C16.4 14.4 14.4 16.4 12 16.4 C9.6 16.4 7.6 14.4 7.6 12 C7.6 9.6 9.6 7.6 12 7.6 Z"), ("s", "M12 1.8 L12 4.2 M12 19.8 L12 22.2 M1.8 12 L4.2 12 M19.8 12 L22.2 12 M4.8 4.8 L6.4 6.4 M17.6 17.6 L19.2 19.2 M4.8 19.2 L6.4 17.6 M17.6 6.4 L19.2 4.8")],
 "plants": [("s", "M12 21.5 L12 11 M12 15.5 C7 15.5 4.4 12.4 4.4 8 C9 8 12 10.6 12 15.5 M12 11.4 C12 6.8 15 3.8 19.8 3.8 C19.8 8.6 16.8 11.4 12 11.4")],
 "home": [("s", "M5.5 10.5 L5.5 20.2 L18.5 20.2 L18.5 10.5 M2.8 12 L12 3.6 L21.2 12 M10 20.2 L10 14.6 L14 14.6 L14 20.2")],
 "add": [("s", "M12 4.5 L12 19.5 M4.5 12 L19.5 12")],
 "back": [("s", "M15 5 L8 12 L15 19")], "go": [("s", "M9.5 6 L15.5 12 L9.5 18")], "close": [("s", "M6 6 L18 18 M18 6 L6 18")], "check": [("s", "M5 12.8 L10 17.6 L19.5 7")],
 "more": [("f", "M5 10 C7.6 10 7.6 14 5 14 C2.4 14 2.4 10 5 10 Z M12 10 C14.6 10 14.6 14 12 14 C9.4 14 9.4 10 12 10 Z M19 10 C21.6 10 21.6 14 19 14 C16.4 14 16.4 10 19 10 Z")],
 "search": [("s", "M10.5 4 C14.1 4 17 6.9 17 10.5 C17 14.1 14.1 17 10.5 17 C6.9 17 4 14.1 4 10.5 C4 6.9 6.9 4 10.5 4 Z M15.4 15.4 L20.5 20.5")],
 "cold": [("s", "M12 2.5 L12 21.5 M3.8 7.2 L20.2 16.8 M20.2 7.2 L3.8 16.8 M9.4 4.4 L12 6.6 L14.6 4.4 M9.4 19.6 L12 17.4 L14.6 19.6")],
 "rain": [("s", "M7 14.5 C4.6 14.5 3 12.9 3 10.8 C3 8.8 4.5 7.3 6.5 7.2 C7.3 4.9 9.3 3.5 11.8 3.5 C15 3.5 17.4 5.7 17.7 8.6 C19.7 8.7 21 10 21 11.7 C21 13.4 19.7 14.5 18 14.5 Z M8 18 L7 21 M12.5 18 L11.5 21 M17 18 L16 21")],
 "pot": [("s", "M4.4 5 L19.6 5 L19.6 9.2 L4.4 9.2 Z M6.2 9.2 L7.8 20.4 L16.2 20.4 L17.8 9.2")],
 "month": [("s", "M4 6 L20 6 L20 20.5 L4 20.5 Z M4 10.4 L20 10.4 M8.4 3.6 L8.4 7 M15.6 3.6 L15.6 7 M9 15.4 L11.2 17.4 L15.2 13.4")],
 "cut": [("s", "M8.4 16 L16.6 3.6 M15.6 16 L7.4 3.6 M7 15.4 C8.6 15.4 9.6 16.4 9.6 18 C9.6 19.6 8.6 20.6 7 20.6 C5.4 20.6 4.4 19.6 4.4 18 C4.4 16.4 5.4 15.4 7 15.4 Z M17 15.4 C18.6 15.4 19.6 16.4 19.6 18 C19.6 19.6 18.6 20.6 17 20.6 C15.4 20.6 14.4 19.6 14.4 18 C14.4 16.4 15.4 15.4 17 15.4 Z")],
 "leaf": [("s", "M5 19 C5 10 10 4.5 19.5 4.5 C19.5 14 14 19 5 19 Z M3.6 20.4 L13 11")],
 "insect": [("s", "M12 7.6 C15.4 7.6 17.2 10 17.2 13.6 C17.2 17.4 15.2 20.4 12 20.4 C8.8 20.4 6.8 17.4 6.8 13.6 C6.8 10 8.6 7.6 12 7.6 Z M12 7.6 L12 20.4 M9.2 8 C9.2 5.8 10.2 4.6 12 4.6 C13.8 4.6 14.8 5.8 14.8 8 M7.2 11 L3.8 9.4 M16.8 11 L20.2 9.4 M6.8 14.6 L3 14.6 M17.2 14.6 L21 14.6 M7.8 17.8 L4.6 19.8 M16.2 17.8 L19.4 19.8")],
 "basket": [("s", "M3.4 9.6 L20.6 9.6 L18.4 20.2 L5.6 20.2 Z M7.6 9.6 L10.6 4 M16.4 9.6 L13.4 4 M9.6 13 L9.6 16.6 M14.4 13 L14.4 16.6")],
 "faster": [("s", "M3.5 16.5 L9 11 L13 15 L20.5 7.5 M15 7 L20.8 7 L20.8 12.8")],
 "offline": [("s", "M3.5 9.5 C5 8.2 6.7 7.2 8.6 6.7 M13 6.2 C15.9 6.4 18.5 7.6 20.5 9.5 M7 13.4 C8.2 12.4 9.6 11.8 11 11.6 M9.9 17 C11.2 16 12.8 16 14.1 17 M4.5 3.5 L19.5 20.5")],
 "bell": [("s", "M6 16.5 C7.2 15 7.4 13.4 7.4 10.6 C7.4 7.8 9.3 5.6 12 5.6 C14.7 5.6 16.6 7.8 16.6 10.6 C16.6 13.4 16.8 15 18 16.5 Z M10.3 19.6 C11.2 20.6 12.8 20.6 13.7 19.6 M12 5.4 L12 3.4")],
 "room": [("s", "M4 11.5 C4 9.4 7 9.4 7 11.5 L7 14 L17 14 L17 11.5 C17 9.4 20 9.4 20 11.5 L20 18 L4 18 Z M6.5 9.2 L6.5 8 C6.5 6.4 7.5 5.5 9 5.5 L15 5.5 C16.5 5.5 17.5 6.4 17.5 8 L17.5 9.2 M6 18 L6 20 M18 18 L18 20")],
 "balcony": [("s", "M2.8 11 L21.2 11 M4.5 11 L4.5 20.5 L19.5 20.5 L19.5 11 M9.5 11 L9.5 20.5 M14.5 11 L14.5 20.5 M12 8.5 L12 5 M12 7.4 C10 7.4 8.8 6 8.8 4 C10.8 4 12 5.4 12 7.4 M12 6.4 C12 4.6 13.4 3.2 15.4 3.2 C15.4 5 14 6.4 12 6.4")],
 "garden": [("s", "M2.8 20 C6 17.6 9 17.6 12 20 C15 17.6 18 17.6 21.2 20 M7.4 17.8 L7.4 10.5 M7.4 13.5 C5 13.5 3.8 12 3.8 9.8 C6 9.8 7.4 11.3 7.4 13.5 M16.6 17.8 L16.6 7.5 M16.6 11 C16.6 8.4 18 6.8 20.6 6.8 C20.6 9.4 19 11 16.6 11 M16.6 13.6 C14.4 13.6 13 12.2 13 10 C15.2 10 16.6 11.4 16.6 13.6")],
 "area": [("s", "M12 21.2 C8 16.8 5.5 13.4 5.5 10 C5.5 6.2 8.4 3.4 12 3.4 C15.6 3.4 18.5 6.2 18.5 10 C18.5 13.4 16 16.8 12 21.2 Z M12 7.6 C13.4 7.6 14.4 8.6 14.4 10 C14.4 11.4 13.4 12.4 12 12.4 C10.6 12.4 9.6 11.4 9.6 10 C9.6 8.6 10.6 7.6 12 7.6 Z")],
 "family": [("s", "M9 4.5 C10.9 4.5 12.2 5.9 12.2 7.8 C12.2 9.7 10.9 11.1 9 11.1 C7.1 11.1 5.8 9.7 5.8 7.8 C5.8 5.9 7.1 4.5 9 4.5 Z M2.8 19.5 C2.8 16.2 5.4 14 9 14 C12.6 14 15.2 16.2 15.2 19.5 M15.6 5 C17.2 5.2 18.2 6.4 18.2 8 C18.2 9.6 17.2 10.8 15.6 11 M17.6 14.4 C19.8 15.1 21.2 17 21.2 19.5")],
 "away": [("s", "M4 8.5 L20 8.5 L20 19.5 L4 19.5 Z M9 8.5 L9 5.4 L15 5.4 L15 8.5 M8.5 12 L8.5 16 M15.5 12 L15.5 16")],
 "settings": [("s", "M4 7 L13 7 M17.6 7 L20 7 M4 17 L6.4 17 M11 17 L20 17 M15.3 4.7 C16.6 4.7 17.6 5.7 17.6 7 C17.6 8.3 16.6 9.3 15.3 9.3 C14 9.3 13 8.3 13 7 C13 5.7 14 4.7 15.3 4.7 Z M8.7 14.7 C10 14.7 11 15.7 11 17 C11 18.3 10 19.3 8.7 19.3 C7.4 19.3 6.4 18.3 6.4 17 C6.4 15.7 7.4 14.7 8.7 14.7 Z")],
 "camera": [("s", "M3.5 7.8 L7.4 7.8 L9 5 L15 5 L16.6 7.8 L20.5 7.8 L20.5 19 L3.5 19 Z M12 9.8 C14 9.8 15.5 11.2 15.5 13.2 C15.5 15.2 14 16.6 12 16.6 C10 16.6 8.5 15.2 8.5 13.2 C8.5 11.2 10 9.8 12 9.8 Z")],
 "pictures": [("s", "M3.5 5 L20.5 5 L20.5 19 L3.5 19 Z M3.8 16 L9 11 L13.5 15.5 L16.3 13 L20.2 16.6 M15.6 8.4 L15.8 8.6")],
 "help": [("s", "M12 3.4 C16.8 3.4 20.6 7.2 20.6 12 C20.6 16.8 16.8 20.6 12 20.6 C7.2 20.6 3.4 16.8 3.4 12 C3.4 7.2 7.2 3.4 12 3.4 Z M9.4 9.6 C9.4 8 10.5 7.2 12 7.2 C13.5 7.2 14.6 8.1 14.6 9.5 C14.6 11.5 12 11.6 12 13.6 M12 16.6 L12.1 16.7")],
 "share": [("s", "M12 15 L12 3.6 M8 7.2 L12 3.4 L16 7.2 M8 10.5 L5.5 10.5 L5.5 20.5 L18.5 20.5 L18.5 10.5 L16 10.5")],
 "addbox": [("s", "M4 4 L20 4 L20 20 L4 20 Z M12 8.2 L12 15.8 M8.2 12 L15.8 12")],
 "key": [("s", "M8 7.6 C10.4 7.6 12.4 9.6 12.4 12 C12.4 14.4 10.4 16.4 8 16.4 C5.6 16.4 3.6 14.4 3.6 12 C3.6 9.6 5.6 7.6 8 7.6 Z M12.4 12 L20.4 12 L20.4 15.4 M16.6 12 L16.6 14.8")],
 "drop": [("s", "M12 3 C12 3 5.6 10.4 5.6 15 C5.6 18.6 8.4 21.2 12 21.2 C15.6 21.2 18.4 18.6 18.4 15 C18.4 10.4 12 3 12 3 Z")],
 "sow": [("s", "M3 19.5 L21 19.5 M12 19.5 C12 16 10.6 14.4 8.4 13.4 M12 19.5 C12 15 13.6 12.8 16 11.6 M8.4 13.4 C6.2 13.4 5 12.2 5 10 C7.4 10 8.6 11.2 8.4 13.4 M16 11.6 C15.6 9 17 7.4 19.6 7.2 C19.8 9.8 18.4 11.4 16 11.6 M10.8 4 L11 4.2 M14 7 L14.2 7.2 M7 6 L7.2 6.2")],
}
DROP = "M12 1.5 C12 1.5 3.5 10.6 3.5 16 C3.5 20.7 7.3 24.5 12 24.5 C16.7 24.5 20.5 20.7 20.5 16 C20.5 10.6 12 1.5 12 1.5 Z"

def scaled(d, k, dx=0, dy=0):
    n = [0]
    def r(m): v = float(m.group())*k + (dy if n[0] % 2 else dx); n[0] += 1; return f"{v:.2f}"
    return re.sub(r"-?\d+(?:\.\d+)?", r, d)

class System(Fig):
    def __init__(self, photos=None):
        super().__init__(); self.photos = photos; self.c = {}
        self.cmd("page.rename", name="Foundations"); self.variables(COLOURS, NUMBERS, WORDS); self.text_styles(TEXT); self.foundations()
        self.comps = self.page("Components"); self.components(); self.finish()
    def glyph(self, parent, name, tone, size=26, x=0, y=0, w=2.2):
        for m, d in ICONS[name]:
            d = scaled(d, size/24, x, y); self.shape(parent, d, tone) if m == "f" else self.line(parent, d, tone, w)
    # ---- foundations page
    def foundations(self):
        for i, (dark, title) in enumerate(((False, "Light"), (True, "Dark"))):
            f = self.box(None, f"Colours, {title.lower()}", gap=16, pad=24, w=520, fill="ground", x=i*560, y=0); self.text(f, "Colours, "+title.lower(), "Heading")
            for a, b, use in (("ink", "ground", "Text"), ("ink2", "ground", "Quiet text"), ("act", "ground", "Main button, links"), ("onAct", "act", "Text on the main button"), ("act2", "ground", "Second button, tiles"), ("onAct2", "act2", "Text on it"), ("line", "ground", "Dividers"), ("water", "ground", "Water"), ("leaf", "ground", "Growth"), ("bad", "ground", "Deleting, errors")):
                r = self.box(f, a, "horizontal", 16, cross="center", w="fill"); q = self.box(r, "swatch", w=64, h=44, main="center", cross="center", fill=b if a in ("onAct", "onAct2") else a, r=12, stroke="line", strokeWeight=1)
                if a in ("onAct", "onAct2"): self.text(q, "Aa", "Button", a)
                self.text(r, a, "Strong", w=80); self.text(r, use, "Body", "ink2", w="fill")
            self.mode(f, dark, 1)
        f = self.box(None, "Type", gap=16, pad=24, w=640, fill="ground", x=1120, y=0); self.text(f, "Google Sans Flex, rounded ends", "Heading")
        for k, (size, lh, face) in TEXT.items():
            r = self.box(f, k, "horizontal", 16, cross="center", w="fill"); self.text(r, f"{k} {size}/{lh}", "Small", "ink2", w=130); self.text(r, "Annaffiata 5 giorni fa", k, w="fill")
        f = self.box(None, "Sizes", gap=12, pad=24, w=520, fill="ground", x=1800, y=0); self.text(f, "Sizes", "Heading")
        for t in ("One corner: 12", "Spaces: 4, 8, 12, 16, 24", "Row 80 high, photo 60", "Buttons 44 in a row, 52 on a page", "Nothing to tap smaller than 44 x 44", "Animations under 0.7 s, never before the answer is saved, off with reduced motion"): self.text(f, t, "Body", w="fill")
        self.finish()
    # ---- components page
    def components(self):
        c = self.c; y = 0
        # icons, one component per icon and tone
        for t, tone in enumerate(("ink", "ink2", "act")):
            for i, k in enumerate(ICONS):
                a = self.add("frame", None, f"Icon/{k}/{tone}", i*50, y+t*50, 26, 26, clip=False); self.glyph(a, k, tone); c[f"i:{k}:{tone}"] = self.comp(a)
        y += 170
        for i, k in enumerate(ICONS):   # the 60 x 60 tile a row can carry instead of a photo
            a = self.box(None, f"Tile/{k}", w=60, h=60, main="center", cross="center", fill="act2", r=12, x=i*80, y=y); self.use(a, c[f"i:{k}:act"]); c["t:"+k] = self.comp(a)
        y += 90
        a = self.box(None, "Photo/None", w=60, h=60, main="center", cross="center", fill="act2", r=12, x=0, y=y); self.use(a, c["i:plants:act"]); c["p:None"] = self.comp(a)
        import photos
        for i, k in enumerate(photos.P):
            a = self.box(None, "Photo/"+k, w=60, h=60, main="center", cross="center", fill="act2", r=12, x=80+i*80, y=y, clip=True)
            if self.photos: self.cmd("image.place", path=photos.crop(k, 60, 60, self.photos), target=self.ref(a))
            else: self.use(a, c["i:plants:act"])
            c["p:"+k] = self.comp(a)
        for i, k in enumerate(("Elena", "Bruno", "Paolo")):
            a = self.box(None, "Person/"+k, w=60, h=60, main="center", cross="center", fill="act2", r=12, x=1760+i*80, y=y); self.text(a, k[0], "Heading", "onAct2"); c["t:"+k] = self.comp(a)
        y += 90
        # marks on a photo
        a = self.add("frame", None, "Mark/Watered", 0, y, 34, 30, clip=False); self.line(a, "M17 29 C17 22 17 18 17 14", "leaf", 3); self.shape(a, "M17 16 C8 17 3 12 2 4 C11 3 17 8 17 16 Z", "leaf"); self.shape(a, "M17 14 C16 6 21 1 31 1 C32 10 26 15 17 14 Z", "act"); c["sprout"] = self.comp(a)
        a = self.add("frame", None, "Mark/Moist", 60, y, 25, 27, clip=False); self.add("vector", a, "drop", path=DROP, fill="water", stroke="ground", strokeWeight=2, strokeAlign="outside"); self.line(a, "M7.6 16.4 C8.7 17.5 9.6 17.5 10.6 16.4 M13.4 16.4 C14.5 17.5 15.4 17.5 16.4 16.4", "white", 1.7); c["nap"] = self.comp(a)
        # the little pot: one leaf per part of the round done, a flower at the end
        items = []
        for st in range(6):
            a = self.add("frame", None, f"Step={st}", 130+st*80, y, 62, 82, clip=False); top = [50, 40, 32, 24, 18, 14][st]
            self.line(a, f"M31 58 C31 52 30 46 31 {top}", "leaf", 3.6)
            for n, d, col in ((1, "M31 50 C20 51 14 45 13 36 C24 35 31 41 31 50 Z", "leaf"), (2, "M30 42 C30 32 37 27 48 27 C49 37 41 43 30 42 Z", "act"), (3, "M31 31 C22 31 17 26 17 18 C26 18 31 23 31 31 Z", "act")):
                if st >= n: self.shape(a, d, col)
            if st == 5:
                for px, py in ((31, 5.5), (38, 10.6), (35.4, 18.6), (26.6, 18.6), (24, 10.6)): self.dot(a, px, py, 5, "bloom")
                self.dot(a, 31, 12.8, 4.4, "sun")
            self.shape(a, "M14 57 L48 57 L45.4 76.6 C45 79.2 43 81 40.5 81 L21.5 81 C19 81 17 79.2 16.6 76.6 Z", "pot"); self.dot(a, 25.5, 67, 1.9, "potInk"); self.dot(a, 36.5, 67, 1.9, "potInk"); self.line(a, "M28.2 71.2 C30 73 32 73 33.8 71.2", "potInk", 1.7); items.append((a, {}))
        c["pot"] = self.variants("Little pot", items); self.potv = [a for a, _ in items]; y += 140
        # buttons, links, chips, switches
        self.btn = {}; items = []
        for i, (kind, bg, fg) in enumerate((("Main", "act", "onAct"), ("Second", "act2", "onAct2"))):
            for j, (sz, h, pad, st) in enumerate((("Row", 44, 11, "Strong"), ("Page", 52, 16, "Button"))):
                a = self.box(None, f"Kind={kind}, Size={sz}", "horizontal", 8, [0, pad, 0, pad], h=h, main="center", cross="center", fill=bg, r=12, x=i*320+j*150, y=y); l = self.text(a, "Annaffiata" if kind == "Main" else "Umida", st, fg, shared=sz == "Row"); items.append((a, {"Label": l} if sz == "Page" else {})); self.btn[kind, sz] = a
        c["button"] = self.variants("Button", items, [("Label", "text")])
        a = self.box(None, "Link", "horizontal", 0, 0, h=44, main="center", cross="center", x=660, y=y); l = self.text(a, "Dettagli", "Strong", "act"); c["link"] = self.comp(a); self.props(a, {"Label": ("text", l)})
        a = self.box(None, "Undo", "horizontal", 0, 0, h=44, main="center", cross="center", x=660, y=y+48); self.text(a, "Annulla", "Strong", "act", shared=True); c["undo"] = self.comp(a)
        items = []
        for i, on in enumerate((0, 1)):
            a = self.box(None, f"State={'On' if on else 'Off'}", "horizontal", 0, [0, 14, 0, 14], h=44, main="center", cross="center", fill="act2" if on else None, r=12, x=780+i*140, y=y, stroke="act" if on else "line", strokeWeight=2 if on else 1.5); l = self.text(a, "Medio", "Strong", "onAct2" if on else "ink"); items.append((a, {"Label": l})); self.c["chip"+("1" if on else "0")] = a
        self.variants("Choice", items, [("Label", "text")])
        for i, on in enumerate((0, 1)):
            a = self.add("frame", None, f"Switch/{'On' if on else 'Off'}", 1080+i*70, y+8, 50, 30, fill="act" if on else "ink2", cornerRadius=15); self.dot(a, 35 if on else 15, 15, 11.5, "ground"); c["switch"+str(on)] = self.comp(a)
        y += 110
        # the one kind of row
        items, self.row = [], {}
        for i, end in enumerate(("Check", "Watered", "Moist", "Plain", "Link")):
            a = self.box(None, "End="+end, "horizontal", 12, [10, 0, 10, 0], w=358, h="hug", cross="center", x=i*400, y=y, minHeight=80); ln = self.rect(a, 72, 0, 286, 1, "line", absolute=True, name="divider", constraints={"horizontal": "leftRight", "vertical": "top"})
            pw = self.add("frame", a, "picture", 0, 0, 60, 60, clip=False); pic = self.use(pw, c["p:None"], x=0, y=0)
            if end == "Watered": self.use(pw, c["sprout"], x=35, y=-17)
            if end == "Moist": self.use(pw, c["nap"], x=44, y=-10)
            t = self.box(a, "words", w="fill"); ti = self.text(t, "Rosmarino", "Name", w="fill"); de = self.text(t, "Forse asciutta", "Small", "ink2", w="fill"); L = {"Title": ti, "Detail": de, "Picture": pic, "Divider": ln}
            if end == "Check":
                b = self.box(a, "answers", "horizontal", 6); self.use(b, self.btn["Second", "Row"]); self.use(b, self.btn["Main", "Row"])
            elif end in ("Watered", "Moist"): self.use(a, c["undo"])
            elif end == "Link":
                lb = self.box(a, "action", "horizontal", h=44, cross="center"); L["Action"] = self.text(lb, "Fatto", "Strong", "act")
            items.append((a, L)); self.row[end] = a
        c["rows"] = self.variants("Row", items, [("Title", "text"), ("Detail", "text"), ("Picture", "instanceSwap"), ("Divider", "boolean"), ("Action", "text")]); y += 160
        # facts and settings
        items, self.fact = [], {}
        for i, end in enumerate(("Value", "Go", "On", "Off")):
            a = self.box(None, "End="+end, "horizontal", 12, [13, 0, 13, 0], w=358, h="hug", main="spaceBetween", cross="center", x=i*400, y=y, minHeight=52); ln = self.rect(a, 0, 0, 358, 1, "line", absolute=True, name="divider", constraints={"horizontal": "leftRight", "vertical": "top"})
            l = self.text(a, "Luce", "Body", "ink2"); L = {"Label": l, "Divider": ln}
            if end in ("Value", "Go"):
                b = self.box(a, "value", "horizontal", 4, w="fill", main="max", cross="center"); L["Value"] = self.text(b, "Sole pieno", "Strong", w="fill", align="right")
                if end == "Go": self.use(b, c["i:go:ink2"])
            else: self.use(a, c["switch1" if end == "On" else "switch0"])
            items.append((a, L)); self.fact[end] = a
        self.variants("Fact", items, [("Label", "text"), ("Value", "text"), ("Divider", "boolean")]); y += 100
        # group header, field, day
        a = self.box(None, "Group", "horizontal", 12, [22, 0, 0, 0], w=358, h=66, main="spaceBetween", cross="center", x=0, y=y); l = self.text(a, "Balcone sud", "Heading", w="fill"); k = self.box(a, "all", "horizontal", h=44, cross="center"); kt = self.text(k, "Tutte annaffiate", "Strong", "act"); c["group"] = self.comp(a); self.props(a, {"Title": ("text", l), "All": ("boolean", k), "Action": ("text", kt)})
        items, self.field = [], {}
        for i, st in enumerate(("Empty", "Filled", "Wrong")):
            a = self.box(None, "State="+st, "horizontal", 12, [0, 16, 0, 14], w=358, h=52, cross="center", r=12, x=400+i*400, y=y, stroke={"Empty": "line", "Filled": "act", "Wrong": "bad"}[st], strokeWeight=1.5 if st == "Empty" else 2); ic = self.use(a, c["i:search:ink2"]); l = self.text(a, "Cerca", "Lead", "ink2" if st == "Empty" else "ink", w="fill"); items.append((a, {"Text": l, "Icon": ic})); self.field[st] = a
        self.variants("Field", items, [("Text", "text"), ("Icon", "instanceSwap")]); y += 110
        items, self.day = [], {}
        for i, (st, lev) in enumerate((("Watered", None), ("Full", 1), ("Half", .55), ("Low", .25), ("Dry", 0), ("Check", 0))):
            a = self.box(None, "Soil="+st, "vertical", 4, [9, 0, 9, 0], w=48, h=78, main="center", cross="center", r=12, fill="act2" if st == "Check" else None, x=i*70, y=y); d = self.text(a, "Ven 9", "Tab", "onAct2" if st == "Check" else "ink2", align="center")
            q = self.add("frame", a, "soil", 0, 0, 34, 34, clip=False)
            if lev is None: self.use(q, c["sprout"], x=0, y=2)
            else:
                k = 26/26; self.add("vector", q, "drop", path=scaled(DROP, 1.15, 3.2, 1), fill=None, stroke="water", strokeWeight=2, strokeAlign="center")
                if lev: 
                    top = 1+28.2*(1-lev)*.93; m = self.add("frame", q, "water", 0, round(top, 1), 34, round(34-top, 1), clip=True); self.add("vector", m, "fill", path=scaled(DROP, 1.15, 3.2, 1-top), fill="water")
            items.append((a, {"Day": d})); self.day[st] = a
        self.variants("Day", items, [("Day", "text")]); y += 120
        # bars
        items, self.tabs = [], {}
        for i, on in enumerate(("today", "plants", "home", "add")):
            a = self.box(None, "On="+on, "horizontal", 0, [4, 0, 24, 0], w=390, h=88, cross="min", fill="ground", x=i*430, y=y); self.rect(a, 0, 0, 390, 1, "line", absolute=True, name="divider")
            for k, w in (("today", "Oggi"), ("plants", "Piante"), ("home", "Casa"), ("add", "Aggiungi")):
                b = self.box(a, w, "vertical", 2, w="fill", h=56, main="center", cross="center"); self.use(b, c[f"i:{k}:{'act' if k == on else 'ink2'}"]); self.text(b, w, "Tab", "act" if k == on else "ink2", shared=True)
            self.rect(a, 128, 76, 134, 5, "ink", 3, absolute=True, name="home indicator"); items.append((a, {})); self.tabs[on] = a
        self.variants("Tab bar", items)
        y += 130; a = self.add("frame", None, "Status bar", 0, y, 390, 47, clip=False); self.text(a, "8:12", "Button", "ink", x=34, y=14); self.rect(a, 330, 20, 25, 12, None, 3.5, stroke="ink", strokeWeight=1.2); self.rect(a, 332, 22, 17, 8, "ink", 1.8)
        for i in range(4): self.rect(a, 304+i*5, 30-i*2.6, 3.2, 3+i*2.6, "ink", 1)
        c["status"] = self.comp(a)
        a = self.box(None, "Bar", "horizontal", 0, [0, 0, 0, 0], w=374, h=44, main="spaceBetween", cross="center", x=430, y=y); b = self.box(a, "back", w=44, h=44, main="center", cross="center"); lead = self.use(b, c["i:back:ink"]); l = self.box(a, "action", "horizontal", 0, [0, 12, 0, 12], h=44, cross="center"); lt = self.text(l, "Modifica", "Strong", "act"); c["bar"] = self.comp(a); self.props(a, {"Lead": ("instanceSwap", lead), "Action": ("text", lt), "Has action": ("boolean", l)})

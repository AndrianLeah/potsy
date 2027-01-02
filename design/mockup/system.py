"""The design system of the app: variables, text styles, icons and components. Its values come from the app itself, through app.json: see app.ts."""
import re
from kit import Fig, FONT
from shapes import shapes

NUMBERS = {"corner": 12, "space/4": 4, "space/8": 8, "space/12": 12, "space/16": 16, "space/24": 24}
WORDS = [("Umida", "Moist"), ("Annaffiata", "Watered"), ("Annulla", "Undo"), ("Oggi", "Today"), ("Piante", "Plants"), ("Casa", "Home"), ("Aggiungi", "Add")]
FACES = {400: "Regular", 500: "Medium", 600: "SemiBold"}
USE = {"ink": "Text", "ink2": "Quiet text", "act": "Main button, links", "onAct": "Text on the main button", "act2": "Second button, chosen", "onAct2": "Text on it", "line": "Dividers", "water": "Water", "leaf": "Growth", "bad": "Taking away, errors"}
DROP = "M12 1.5 C12 1.5 3.5 10.6 3.5 16 C3.5 20.7 7.3 24.5 12 24.5 C16.7 24.5 20.5 20.7 20.5 16 C20.5 10.6 12 1.5 12 1.5 Z"
SPROUT = ("M17 29 C17 22 17 18 17 14", "M17 16 C8 17 3 12 2 4 C11 3 17 8 17 16 Z", "M17 14 C16 6 21 1 31 1 C32 10 26 15 17 14 Z")

# src/parts/Mascot.vue: in a square of 344 that begins at 84, 100
SMILING = (("M256 268C121.1 272 114 183.8 114 106C213.4 106 256 167.6 256 268Z", "#C9F0D5"), ("M256 268C390.9 272 398 183.8 398 106C298.6 106 256 167.6 256 268Z", "#86D9A2"),
    ("M128 274L384 274Q398 274 398 288L398 304.3Q398 318.3 384 318.3L376.7 318.3L353.3 408Q345.5 438 313.5 438L198.5 438Q166.5 438 158.7 408L135.3 318.3L128 318.3Q114 318.3 114 304.3L114 288Q114 274 128 274Z", "#F5A378"))

def scaled(d, k, dx=0, dy=0):
    n = [0]
    def r(m): v = float(m.group())*k + (dy if n[0] % 2 else dx); n[0] += 1; return f"{v:.2f}"
    return re.sub(r"-?\d+(?:\.\d+)?", r, d)

class System(Fig):
    def __init__(self, app, photos=None):
        super().__init__(); self.app, self.photos, self.c = app, photos, {}
        self.names = list(dict.fromkeys(app["names"].values()))
        self.cmd("page.rename", name="Foundations"); self.variables({k: tuple(v) for k, v in app["colours"].items()}, NUMBERS, WORDS)
        self.sizes = {k.capitalize(): (s, lh, FACES[w]) for k, (s, lh, w) in app["text"].items()} | {"Day": (12, 16, "Regular"), "Today": (12, 16, "Bold")}; self.text_styles(self.sizes); self.foundations()
        self.page("Components"); self.components(); self.finish()
    def glyph(self, parent, name, tone, size=26, x=0, y=0, w=2.2):
        for m, d, *_ in self.app["icons"][name]:
            d = scaled(d, size/24, x, y)
            if m == "f": self.shape(parent, d, tone)
            elif m == "k": self.add("vector", parent, "line", path=d, fill="act2", stroke=tone, strokeWeight=w, strokeAlign="center")
            else: self.line(parent, d, tone, w)
    # ---- foundations page
    def foundations(self):
        for i, (dark, title) in enumerate(((False, "Light"), (True, "Dark"))):
            f = self.box(None, f"Colours, {title.lower()}", gap=16, pad=24, w=520, fill="ground", x=i*560, y=0); self.text(f, "Colours, "+title.lower(), "Heading")
            for a, use in USE.items():
                on = {"onAct": "act", "onAct2": "act2"}.get(a); r = self.box(f, a, "horizontal", 16, cross="center", w="fill"); q = self.box(r, "swatch", w=64, h=44, main="center", cross="center", fill=on or a, r=12, stroke="line", strokeWeight=1)
                if on: self.text(q, "Aa", "Button", a)
                self.text(r, a, "Strong", w=80); self.text(r, use, "Body", "ink2", w="fill")
            self.mode(f, dark, 1)
        f = self.box(None, "Type", gap=16, pad=24, w=640, fill="ground", x=1120, y=0); self.text(f, "Google Sans Flex, rounded ends", "Heading")
        for k, (size, lh, face) in self.sizes.items():
            r = self.box(f, k, "horizontal", 16, cross="center", w="fill"); self.text(r, f"{k} {size}/{lh} {face}", "Small", "ink2", w=190); self.text(r, "Annaffiata 5 giorni fa", k, w="fill")
        f = self.box(None, "Sizes", gap=12, pad=24, w=520, fill="ground", x=1800, y=0); self.text(f, "Sizes", "Heading")
        for t in ("One corner: 12", "Distances: 0 between a title and its line, 8 after what goes back, 12 between things alike, 24 before a new part", "Row 80 high with a photo of 56, 68 with an icon", "Buttons 44 in a row, 52 on a page", "Nothing to tap smaller than 44 x 44", "Animations under 0.7 s, once, only after a tap, off with reduced motion"): self.text(f, t, "Body", w="fill")
        self.finish()
    # ---- components page
    def sprout(self, a, k=1, x=0, y=0): self.line(a, scaled(SPROUT[0], k, x, y), "leaf", 3*k); self.shape(a, scaled(SPROUT[1], k, x, y), "leaf"); self.shape(a, scaled(SPROUT[2], k, x, y), "act")
    def nap(self, a, k=1, x=0, y=0): self.add("vector", a, "drop", path=scaled(DROP, k, x, y), fill="water", stroke="ground", strokeWeight=2*k, strokeAlign="center"); self.line(a, scaled("M7.6 16.4 C8.7 17.5 9.6 17.5 10.6 16.4 M13.4 16.4 C14.5 17.5 15.4 17.5 16.4 16.4", k, x, y), "white", 1.7*k)
    def little(self, a, st, k=1, dx=-14, dy=0):
        """The little pot, with its corner at -dx, -dy of the drawing."""
        top = [50, 40, 32, 24, 18, 14][st]; at = lambda d: scaled(d, k, dx*k, dy*k); dot = lambda x, y, r, col: self.dot(a, (x+dx)*k, (y+dy)*k, r*k, col)
        self.line(a, at(f"M31 58 C31 52 30 46 31 {top}"), "leaf", 3.6*k)
        for n, d, col in ((1, "M31 50 C20 51 14 45 13 36 C24 35 31 41 31 50 Z", "leaf"), (2, "M30 42 C30 32 37 27 48 27 C49 37 41 43 30 42 Z", "act"), (3, "M31 31 C22 31 17 26 17 18 C26 18 31 23 31 31 Z", "act")):
            if st >= n: self.shape(a, at(d), col)
        if st == 5:
            for px, py in ((31, 5.5), (38, 10.6), (35.4, 18.6), (26.6, 18.6), (24, 10.6)): dot(px, py, 5, "bloom")
            dot(31, 12.8, 4.4, "sun")
        self.shape(a, at("M14 57 L48 57 L45.4 76.6 C45 79.2 43 81 40.5 81 L21.5 81 C19 81 17 79.2 16.6 76.6 Z"), "pot"); dot(25.5, 67, 1.9, "potInk"); dot(36.5, 67, 1.9, "potInk"); self.line(a, at("M28.2 71.2 C30 73 32 73 33.8 71.2"), "potInk", 1.7*k)
    def smiling(self, a, size):
        """The pot of the app's icon, beside its name."""
        k = size/344; at = lambda d: scaled(d, k, -84*k, -100*k)
        for d, col in SMILING: self.shape(a, at(d), col)
        for x in (212.3, 299.7): self.dot(a, (x-84)*k, 266.2*k, 13.8*k, "#14532C")
        self.line(a, at("M234.2 385.7Q256 409.9 277.9 385.7"), "#14532C", 12.6*k)
    def drawn(self, a, *what):
        """Shapes of the app in a frame: see shapes.py."""
        for d, fill, stroke, w in shapes(*what): self.line(a, d, stroke, w) if stroke else self.shape(a, d, fill)
    def pictures(self, y):
        """The pictures of people, one component for each and for each size it has on a screen."""
        def all(n): return [n]+[m for k in n.get("in", []) for m in all(k)]
        size = {"row": 36, "fact": 20}; seen = {(n.get("who") or n.get("of"), round(n["w"]) if n["k"] == "avatar" else size[n["k"]]) for b in self.app["boards"] for r in b["rows"] for s in r["screens"] for n in all(s["tree"]) if n["k"] == "avatar" or n["k"] in size and n.get("who")}
        self.who = {}
        for i, (of, s) in enumerate(sorted(seen | {("E", 36), ("E", 20)}, key=lambda one: (one[1], one[0]))):
            d = self.app["drawings"].get(of); a = self.add("frame", None, f"Person/{of}/{s}", i % 24*90, y+i//24*90, s, s, fill=d["ground"] if d else "act2", clip=True, cornerRadius=s/2)
            if d: self.drawn(a, d["shapes"], s/72, 0, 0, d.get("move"))
            elif of == "photo": f = self.app["face"]; k = s/f["side"]; self.drawn(a, self.app["person"], k, s/2-f["x"]*k, s/2-f["y"]*k)
            else: st = "Title" if s > 50 else "Strong" if s > 30 else "Tab"; self.text(a, of, st, "onAct2", w=s, align="center", x=0, y=(s-self.styles[st][1])/2)
            self.who[of, s] = self.comp(a)
        return y+90*(1+(len(self.who)-1)//24)+30
    def components(self):
        c = self.c; y = 0
        for t, tone in enumerate(("act", "ink2")):   # one component per icon and tone
            for i, k in enumerate(self.app["icons"]):
                a = self.add("frame", None, f"Icon/{k}/{tone}", i*50, y+t*50, 26, 26, clip=False); self.glyph(a, k, tone); c[f"i:{k}:{tone}"] = self.comp(a)
        a = self.add("frame", None, "Icon/go/end", 0, y+100, 22, 22, clip=False); self.glyph(a, "go", "ink2", 22, w=1.9); c["end"] = self.comp(a); y += 160
        a = self.box(None, "Photo/None", w=56, h=56, main="center", cross="center", fill="act2", r=12, x=0, y=y); self.use(a, c["i:plants:act"]); c["p:"] = self.comp(a)
        if self.photos:
            import photos
            for i, k in enumerate(n for n in self.names if n in photos.P):
                a = self.box(None, "Photo/"+k, w=56, h=56, fill="act2", r=12, x=80+i*80, y=y, clip=True); self.cmd("image.place", path=photos.crop(k, 56, 56, self.photos), target=self.ref(a)); c["p:"+k] = self.comp(a)
        y += 90
        a = self.add("frame", None, "Mark/Watered", 0, y, 34, 30, clip=False); self.sprout(a); c["sprout"] = self.comp(a)
        a = self.add("frame", None, "Mark/Moist", 60, y, 24, 26, clip=False); self.nap(a); c["nap"] = self.comp(a)
        items = []   # the little pot: one leaf per part of the round done, a flower at the end
        for st in range(6):
            a = self.add("frame", None, f"Step={st}", 130+st*80, y, 34, 82, clip=False); self.little(a, st); items.append((a, {}))
        c["pot"] = self.variants("Little pot", items); self.potv = [a for a, _ in items]; y += 140
        # buttons, links, choices, switches
        items = []
        for i, (kind, bg, fg) in enumerate((("Main", "act", "onAct"), ("Second", "act2", "onAct2"), ("Takes away", "bad", "onAct"))):
            a = self.box(None, f"Kind={kind}", "horizontal", 8, [8, 16, 8, 16], w=240, h=52, main="center", cross="center", fill=bg, r=12, x=i*260, y=y); items.append((a, {"Label": self.text(a, "Salva", "Button", fg)})); c["button:"+kind] = a
        self.variants("Button", items, [("Label", "text")])
        items = []
        for i, (kind, bg, fg) in enumerate((("Soft", "act2", "onAct2"), ("Quiet", None, "act"))):
            a = self.box(None, f"Kind={kind}", "horizontal", 8, [4, 12, 4, 12], h=44, main="center", cross="center", fill=bg, r=12, x=800+i*140, y=y); self.text(a, "Annaffiata" if kind == "Soft" else "Umida", "Strong", fg, shared=True); items.append((a, {})); c["small:"+kind] = a
        self.variants("Small button", items)
        items = []
        for i, tone in enumerate(("act", "bad")):
            a = self.box(None, f"Tone={'Plain' if tone == 'act' else 'Takes away'}", "horizontal", 0, 0, h=44, cross="center", x=1100+i*140, y=y); items.append((a, {"Label": self.text(a, "Annulla", "Strong", tone)})); c["link:"+tone] = a
        self.variants("Link", items, [("Label", "text")])
        items = []
        for i, on in enumerate((0, 1)):
            a = self.box(None, f"State={'On' if on else 'Off'}", "horizontal", 0, [8, 12, 8, 12], h=44, main="center", cross="center", fill="act2" if on else None, r=12, x=1400+i*140, y=y, stroke="act" if on else "line", strokeWeight=1, minWidth=44); items.append((a, {"Label": self.text(a, "Medio", "Body", "onAct2" if on else "ink")})); c["choice"+str(on)] = a
        self.variants("Choice", items, [("Label", "text")])
        for i, on in enumerate((0, 1)):
            a = self.add("frame", None, f"Switch/{'On' if on else 'Off'}", 1700+i*70, y+6, 52, 32, fill="act" if on else "ink2", cornerRadius=16); self.dot(a, 36 if on else 16, 16, 12, "ground"); c["switch"+str(on)] = self.comp(a)
        y += 100
        y = self.pictures(y)
        # the one kind of row: a photo, an icon or a person; what can be done with it at the end
        items, self.row = [], {}
        for i, (pic, end) in enumerate([("Photo", e) for e in ("None", "Link", "Two links", "Answers")]+[("Icon", e) for e in ("None", "Link", "Two links")]+[("Person", e) for e in ("None", "Link")]):
            wide = 56 if pic == "Photo" else 36
            a = self.box(None, f"Picture={pic}, End={end}", "horizontal", 12, [12, 0, 12, 0], w=358, h="hug", cross="center", x=i % 4*400, y=y+i//4*110, minHeight=80 if pic == "Photo" else 68)
            ln = self.rect(a, wide+12, 0, 358-wide-12, 1, "line", absolute=True, name="divider", constraints={"horizontal": "leftRight", "vertical": "top"}); L = {"Divider": ln}
            pw = self.add("frame", a, "picture", 0, 0, wide, wide, clip=False)
            if pic == "Photo": L["Photo"] = self.use(pw, c["p:"], x=0, y=0); L["Watered"] = self.use(pw, c["sprout"], x=31, y=-17); L["Moist"] = self.use(pw, c["nap"], x=41, y=-10)
            elif pic == "Icon": L["Icon"] = self.use(pw, c["i:area:act"], x=0, y=5)
            else: L["Person"] = self.use(pw, self.who["E", 36], x=0, y=0)
            t = self.box(a, "words", w="fill"); L["Title"] = self.text(t, "Rosmarino", "Name", w="fill"); L["Detail"] = self.text(t, "Forse asciutta", "Small", "ink2", w="fill"); L["Has detail"] = L["Detail"]
            if end != "None":
                b = self.box(a, "act", "horizontal", 8 if end == "Answers" else 16, h=44, cross="center")
                if end == "Answers": self.use(b, c["small:Quiet"]); self.use(b, c["small:Soft"])
                else:
                    for n in ("Other", "Action")[0 if end == "Two links" else 1:]: L[n] = self.text(b, "Fatto" if n == "Action" else "Trovati", "Strong", "act")
            items.append((a, L)); self.row[pic, end] = a
        self.variants("Row", items, [("Title", "text"), ("Detail", "text"), ("Has detail", "boolean"), ("Photo", "instanceSwap"), ("Icon", "instanceSwap"), ("Person", "instanceSwap"), ("Divider", "boolean"), ("Watered", "boolean", False), ("Moist", "boolean", False), ("Action", "text"), ("Other", "text")]); y += 360
        # on a tablet and a computer: what stands below a photo
        items, self.cards = [], {}
        for i, end in enumerate(("None", "Link", "Answers")):
            a = self.box(None, "End="+end, "vertical", 12, w=227, h="hug", main="spaceBetween", x=i*267, y=y); t = self.box(a, "words", w="fill"); L = {"Title": self.text(t, "Rosmarino", "Name", w="fill"), "Detail": self.text(t, "Forse asciutta", "Small", "ink2", w="fill")}; L["Has detail"] = L["Detail"]
            if end != "None": b = self.box(a, "act", "horizontal", 8, h=44, w="fill", cross="center")
            if end == "Link": L["Action"] = self.text(b, "Fatto", "Strong", "act")
            if end == "Answers":
                for word, wide in (("Umida", 84), ("Annaffiata", "fill")): q = self.box(b, word, "horizontal", 0, [4, 12, 4, 12], w=wide, h=44, main="center", cross="center", fill="act2", r=12); self.text(q, word, "Strong", "onAct2", shared=True)
            items.append((a, L)); self.cards[end] = a
        self.variants("Card", items, [("Title", "text"), ("Detail", "text"), ("Has detail", "boolean"), ("Action", "text")]); y += 160
        # facts, switches and lists to choose from
        items, self.fact = [], {}
        for i, end in enumerate(("Value", "Not said", "Go", "Go when not said", "On", "Off", "Pick", "Person")):
            a = self.box(None, "End="+end, "horizontal", 12, [4, 0, 4, 0] if end == "Pick" else [8, 0, 8, 0], w=358, h="hug", main="spaceBetween", cross="center", x=i*400, y=y, minHeight=36 if end in ("Value", "Not said", "Person") else 52); ln = self.rect(a, 0, 0, 358, 1, "line", absolute=True, name="divider", constraints={"horizontal": "leftRight", "vertical": "top"})
            l = self.text(a, "Luce", "Body", "ink2"); L = {"Label": l, "Divider": ln}
            if end[0] in "VNG":
                b = self.box(a, "value", "horizontal", 4, w="fill", main="max", cross="center"); L["Value"] = self.text(b, "Sole pieno", "Body", "ink2" if "ot said" in end else "ink", w="fill", align="right")
                if end[0] == "G": e = self.add("frame", b, "end", 0, 0, 14, 22, clip=False); self.use(e, c["end"], x=0, y=0)
            elif end == "Person": b = self.box(a, "value", "horizontal", 8, cross="center"); L["Person"] = self.use(b, self.who["E", 20]); L["Value"] = self.text(b, "Annaffiata, Elena", "Body")
            elif end == "Pick": b = self.box(a, "list", "horizontal", 4, [0, 12, 0, 12], h=44, cross="center", fill="act2", r=12); L["Value"] = self.text(b, "08:00", "Strong", "onAct2")
            else: self.use(a, c["switch1" if end == "On" else "switch0"])
            items.append((a, L)); self.fact[end] = a
        for i, end in enumerate(("Value, below", "Not said, below", "Go, below", "Go when not said, below", "On, beside", "Off, beside", "Person, below")):   # in columns, on a tablet and a computer
            down = "below" in end; a = self.box(None, "End="+end, "vertical" if down else "horizontal", 0 if down else 12, w=250, h="hug" if down else 44, cross="min" if down else "center", x=i*290, y=y+80); ln = self.rect(a, 0, 0, 250, 1, "line", absolute=True, name="divider"); L = {"Label": self.text(a, "Luce", "Small" if down else "Body", "ink2"), "Divider": ln}
            if down:
                b = self.box(a, "value", "horizontal", 8 if end[0] == "P" else 4, w="fill", cross="center"); L.update({"Person": self.use(b, self.who["E", 20])} if end[0] == "P" else {}); L["Value"] = self.text(b, "Sole pieno", "Name", "ink2" if "ot said" in end else "ink")
                if end[0] == "G": e = self.add("frame", b, "end", 0, 0, 14, 22, clip=False); self.use(e, c["end"], x=0, y=0)
            else: self.use(a, c["switch1" if end[:2] == "On" else "switch0"])
            items.append((a, L)); self.fact[end] = a
        self.variants("Fact", items, [("Label", "text"), ("Value", "text"), ("Person", "instanceSwap"), ("Divider", "boolean")]); y += 180
        # what a group is called, what goes back, a field, one of a list
        items, self.head = [], {}
        for i, end in enumerate(("None", "Link", "Link beside", "Close")):
            a = self.box(None, "End="+end, "horizontal", 12, w=358, h=44, main="min" if "beside" in end else "spaceBetween", cross="center", x=i*400, y=y); L = {"Title": self.text(a, "Balcone sud", "Heading", w="hug" if "beside" in end else "fill")}
            if "Link" in end: L["Action"] = self.text(a, "Tutte annaffiate", "Strong", "act")
            if end == "Close": e = self.add("frame", a, "close", 0, 0, 28, 44, clip=False); self.use(e, c["i:close:ink2"], x=9, y=9)
            items.append((a, L)); self.head[end] = a
        self.variants("Group", items, [("Title", "text"), ("Action", "text")]); y += 90
        items, self.bar = [], {}
        for i, end in enumerate(("Back", "Back and action", "Action")):
            a = self.box(None, "Has="+end, "horizontal", 0, w=358, h=44, main="max" if end == "Action" else "spaceBetween", cross="center", x=i*400, y=y); L = {}
            if end != "Action": e = self.add("frame", a, "back", 0, 0, 28, 44, clip=False); self.use(e, c["i:back:ink2"], x=-7, y=9)
            if end != "Back": L["Action"] = self.text(a, "Modifica", "Strong", "act")
            items.append((a, L)); self.bar[end] = a
        self.variants("Bar", items, [("Action", "text")]); y += 90
        items, self.field = [], {}
        for i, st in enumerate(("Empty", "Filled")):
            a = self.box(None, "State="+st, "horizontal", 12, [0, 16, 0, 16], w=358, h=52, cross="center", r=12, x=i*400, y=y, stroke="line", strokeWeight=1); ic = self.use(a, c["i:search:ink2"]); l = self.text(a, "Cerca", "Lead", "ink2" if st == "Empty" else "ink", w="fill"); items.append((a, {"Text": l, "Icon": ic})); self.field[st] = a
        for st, tone in (("Written on a line", "ink"), ("Empty on a line", "ink2")): a = self.box(None, "State="+st, "horizontal", 0, [0, 12, 0, 12], w=240, h=44, cross="center", r=12, x=(tone == "ink2")*260, y=y+64, stroke="line", strokeWeight=1); items.append((a, {"Text": self.text(a, "Nome", "Lead", tone, w="fill")})); self.field[st] = a
        self.variants("Field", items, [("Text", "text"), ("Icon", "instanceSwap")])
        items, self.option = [], {}
        for i, on in enumerate((0, 1)):
            a = self.box(None, f"State={'On' if on else 'Off'}", "vertical", 0, [8, 0, 8, 0], w=358, h="hug", main="center", x=840+i*420, y=y, minHeight=60)
            if on: self.rect(a, -12, 0, 382, 60, "act2", 12, absolute=True, name="chosen", stroke="act", strokeWeight=1, constraints={"horizontal": "leftRight", "vertical": "topBottom"})
            l = self.text(a, "Basilico", "Name", w="fill"); de = self.text(a, "Ocimum basilicum", "Small", "ink2", w="fill"); items.append((a, {"Title": l, "Detail": de, "Has detail": de})); self.option[on] = a
        self.variants("Option", items, [("Title", "text"), ("Detail", "text"), ("Has detail", "boolean")]); y += 150
        items, self.day = [], {}   # a day of the soil
        for i, (st, lev, now) in enumerate((st, lev, now) for now in (0, 1) for st, lev in (("watered", None), ("full", 1), ("half", .55), ("low", .25), ("dry", 0), ("check", 0))):
            a = self.box(None, f"Soil={st.capitalize()}, Today={'Yes' if now else 'No'}", "vertical", 4, [12, 0, 8, 0], w=48, h=84, main="spaceBetween", cross="center", r=12, fill="act2" if st == "check" else None, x=i*70, y=y); q = self.add("frame", a, "soil", 0, 0, 28, 28, clip=False)
            if lev is None: self.sprout(q, 28/34, 0, 1.6)
            else:
                k = 28/26; self.add("vector", q, "edge", path=scaled(DROP, k, 1.1, 0), fill=None, stroke="water", strokeWeight=2.1, strokeAlign="center")
                if lev: top = k*(1.5+23*(1-lev)); m = self.add("frame", q, "water", 0, round(top, 1), 28, round(28-top, 1), clip=True); self.add("vector", m, "fill", path=scaled(DROP, k, 1.1, -top), fill="water")
            d = self.text(a, "Ven\n9", "Today" if now else "Day", "onAct2" if st == "check" else "ink" if now else "ink2", align="center"); items.append((a, {"Day": d})); self.day[st, now] = a
        self.variants("Day", items, [("Day", "text")]); y += 130
        # where to go: at the bottom of a phone, at its left when it lies on its side, at the top of a tablet and a computer
        tabs = [("today", "Oggi"), ("plants", "Piante"), ("home", "Casa"), ("add", "Aggiungi")]; items, self.tabs = [], {}
        for i, on in enumerate(k for k, _ in tabs):
            a = self.box(None, f"Place=Bottom, On={on}", "horizontal", 0, [4, 0, 24, 0], w=390, h=84, fill="ground", x=i*430, y=y); self.rect(a, 0, 0, 390, 1, "line", absolute=True, name="divider"); self.rect(a, 128, 74, 134, 5, "ink", 3, absolute=True, name="home indicator")
            for k, w in tabs: b = self.box(a, w, "vertical", 4, w="fill", h=56, main="center", cross="center"); self.use(b, c[f"i:{k}:{'act' if k == on else 'ink2'}"]); self.text(b, w, "Tab", "act" if k == on else "ink2", shared=True)
            items.append((a, {})); self.tabs["phone", on] = a
            a = self.box(None, f"Place=Side, On={on}", "vertical", 12, w=80, h=390, main="center", fill="ground", x=i*120, y=y+130); self.rect(a, 79, 0, 1, 390, "line", absolute=True, name="divider", constraints={"horizontal": "right", "vertical": "topBottom"})
            for k, w in tabs: b = self.box(a, w, "vertical", 4, w="fill", h=56, main="center", cross="center"); self.use(b, c[f"i:{k}:{'act' if k == on else 'ink2'}"]); self.text(b, w, "Tab", "act" if k == on else "ink2", shared=True)
            items.append((a, {})); self.tabs["side", on] = a
            a = self.box(None, f"Place=Top, On={on}", "horizontal", 0, w=1440, h=64, main="center", fill="ground", x=520, y=y+130+i*84); self.rect(a, 0, 63, 1440, 1, "line", absolute=True, name="divider", constraints={"horizontal": "leftRight", "vertical": "bottom"})
            r = self.box(a, "as wide as the page", "horizontal", 4, [0, 24, 0, 24], w="fill", h=64, cross="center", maxWidth=1488)
            b = self.box(r, "name", "horizontal", 8, [0, 16, 0, 0], h=44, cross="center"); q = self.add("frame", b, "pot", 0, 0, 32, 32, clip=False); self.smiling(q, 32); self.text(b, "Potsy", "Heading")
            fam = self.box(r, "family", "horizontal", 4, [0, 16, 0, 0], h=44, cross="center"); which = self.text(fam, "Nonni", "Strong", "act"); go = self.add("frame", fam, "go", 0, 0, 16, 16, clip=False); self.glyph(go, "go", "act", 16, w=1.6)
            for k, w in tabs:
                if k == "add": self.box(r, "space", w="fill", h=44)
                lit = k in (on, "add"); b = self.box(r, w, "horizontal", 8, [0, 16, 0, 12], h=44, cross="center", r=12, fill="act2" if lit else None); self.use(b, c[f"i:{k}:{'act' if lit else 'ink2'}"]); self.text(b, w, "Button", "onAct2" if lit else "ink2", shared=True)
            items.append((a, {"Family": which, "Has family": fam})); self.tabs["computer", on] = self.tabs["tablet", on] = a
        self.variants("Navigation", items, [("Family", "text"), ("Has family", "boolean", False)]); y += 560
        a = self.add("frame", None, "Status bar", 0, y, 390, 47, clip=False); self.text(a, "9:12", "Button", "ink", x=34, y=14); self.rect(a, 330, 20, 25, 12, None, 3.5, stroke="ink", strokeWeight=1.2); self.rect(a, 332, 22, 17, 8, "ink", 1.8)
        for i in range(4): self.rect(a, 304+i*5, 30-i*2.6, 3.2, 3+i*2.6, "ink", 1)
        c["status"] = self.comp(a)

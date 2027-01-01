"""Draws every screen of the app, built only from the components, out of what app.ts read there.
python design/mockup/screens.py DIR [photos]: DIR holds app.json; photos builds the version with stand-in pictures, which is never committed."""
import json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, HERE+"/.."]
from shapes import oval, written
from system import System
TABS = {"/": "today", "/plants": "plants", "/home": "home", "/add": "add"}
ONE = {"side": 390}   # one screenful of it: what is beside stays there while the list moves
TOP, END = 47, 20   # the status bar and the line at the bottom of a phone, which the app in a window does not have

class App(System):
    size = "phone"
    def picture(self, parent, n, x=0, y=0, w=None, r=12, **kw):
        """A photo of any size: the one of the row where it is as large as that."""
        name = self.app["names"].get(n["of"], n.get("title") or self.plant or ""); w = w or n["w"]; h = n["h"]
        a = self.box(parent, "photo", w=w, h=h, main="center", cross="center", fill="act2", r=r, x=x, y=y, clip=False, **kw)
        if self.photos and n["shot"]:
            import photos
            if name in photos.P: self.shots[name] = i = self.shots.get(name, -1)+1; self.cmd("image.place", path=photos.crop(name, round(w), round(h), self.photos, None if w > 200 or i == 0 else (i-1) % 4), target=self.ref(a))
        elif n["large"]: g = self.add("frame", a, "camera", 0, 0, 44, 44, clip=False); self.glyph(g, "camera", "act", 44, w=3.4)
        elif n.get("icon"): g = self.add("frame", a, "icon", 0, 0, 48, 48, clip=False); self.glyph(g, n["icon"], "act", 48, w=2.4)
        else: self.use(a, self.c["i:plants:act"])
        if n.get("ring"): self.add("rectangle", a, "chosen", -4, -4, w+8, h+8, fill=None, cornerRadius=16, stroke="act", strokeWeight=2, absolute=True)
        if n["mark"] and n["large"]:
            k = 78/34 if n["mark"] == "watered" else 52/24; m = self.add("frame", a, "mark", w-14-78 if n["mark"] == "watered" else w-12-52, -14, 78, 69, clip=False, absolute=True); self.sprout(m, k) if n["mark"] == "watered" else self.nap(m, k)
        return a
    # ---- one thing of a screen: at x, y or in a column, as wide as it (w="fill") or as it was
    def put(self, parent, n, w, x=None, y=None):
        k, c = n["k"], self.c; at = {} if x is None else {"x": x, "y": y}; here = {"x": x or 0, "y": y or 0}
        if k == "row":
            if n["card"]: return self.card(parent, n, w, here)
            pic = "Photo" if n.get("photo") else "Person" if n.get("who") else "Icon"; acts = n["acts"]; end = "None" if n["below"] or not acts else "Answers" if acts[0]["kind"] != "link" else ("Link", "Two links")[len(acts) > 1]
            props = {"Title": n["title"], "Detail": n["detail"] or " ", "Has detail": bool(n["detail"]), "Divider": n["line"]}
            if pic == "Photo":
                ph = n["photo"]; props |= {"Watered": ph["mark"] == "watered", "Moist": ph["mark"] == "moist"}; name = self.app["names"].get(ph["of"], "") or self.known.get(n["title"], "")
                if ph["shot"] and "p:"+name in c: props["Photo"] = "@"+c["p:"+name]
            elif pic == "Icon": props["Icon"] = "@"+c[f"i:{n['icon']}:act"]
            else: props["Person"] = "@"+self.who[n["who"], 36]
            if end in ("Link", "Two links"): props |= dict(zip(("Other", "Action") if len(acts) > 1 else ("Action",), (a["text"] for a in acts)))
            if not n["below"]: return self.use(parent, self.row[pic, end], props, w=w, **at)
            b = self.box(parent, n["title"], w=w, **here); self.use(b, self.row[pic, end], props, w="fill"); l = self.box(b, "act", "horizontal", 16, [0, 0, 12, 0], w="fill", main="max"); [self.use(l, c["link:act"], {"Label": a["text"]}) for a in acts]; return b
        if k in ("fact", "switch", "pick"):
            end = ("Go when not said" if n["quiet"] else "Go") if n.get("go") else ("Not said" if n["quiet"] else "Value") if k == "fact" else "Pick" if k == "pick" else "On" if n["on"] else "Off"
            if n.get("who"): end = "Person"
            if n.get("under"): end += ", below"
            if n.get("near"): end += ", beside"
            return self.use(parent, self.fact[end], {"Label": n["label"], "Divider": n["line"], **({"Value": n["value"]} if "value" in n else {}), **({"Person": "@"+self.who[n["who"], 20]} if n.get("who") else {})}, w=w, **at)
        if k == "group": end = "Close" if n["close"] else ("Link beside" if n["near"] else "Link") if n["action"] else "None"; return self.use(parent, self.head[end], {"Title": n["title"], **({"Action": n["action"]} if n["action"] and not n["close"] else {})}, w=w, **at)
        if k == "bar": end = "Action" if not n["back"] else "Back and action" if n["action"] else "Back"; return self.use(parent, self.bar[end], {"Action": n["action"]} if n["action"] else None, w=w, **at)
        if k == "button": return self.use(parent, c["button:"+n["as"]], {"Label": n["text"]}, w=w, **at)
        if k == "link": return self.use(parent, c["link:"+("bad" if n["tone"] == "bad" else "act")], {"Label": n["text"]}, **at) if n["tone"] in ("act", "bad") else self.say(self.box(parent, "link", "horizontal", h=44, cross="center", **here), {**n, "lines": [n["text"]], "style": "small", "color": n["tone"]}, "hug", {})
        if k == "choice": return self.use(parent, c["choice"+str(int(n["on"]))], {"Label": n["text"]}, **at)
        if k == "field" and not n.get("icon"): return self.use(parent, self.field[("Empty" if n["empty"] else "Written")+" on a line"], {"Text": n["text"]}, w=w, **at)
        if k == "field": return self.use(parent, self.field["Empty" if n["empty"] else "Filled"], {"Text": n["text"] or " ", "Icon": "@"+c[f"i:{n['icon']}:ink2"]}, w=w, **at)
        if k == "option": return self.use(parent, self.option[int(n["on"])], {"Title": n["title"], "Detail": n["detail"] or " ", "Has detail": bool(n["detail"])}, w=w, **at)
        if k == "day": return self.use(parent, self.day[n["soil"], int(n["today"])], {"Day": n["day"]}, w=n["w"], h=n["h"], **at)
        if k == "icon" and n["w"] < 20: a = self.add("frame", parent, n["icon"], at.get("x", 0), at.get("y", 0), n["w"], n["w"], clip=False); self.glyph(a, n["icon"], "ink2" if n["tone"] == "ink2" else "act", n["w"], w=1.6); return a
        if k == "icon": return self.use(parent, c[f"i:{n['icon']}:{'ink2' if n['tone'] == 'ink2' else 'act'}"], **at)
        if k == "pot": return self.use(parent, self.potv[n["step"]], **at)
        if k == "photo": return self.picture(parent, n, w=None if w == "fill" else w, **here)
        if k == "avatar":
            one = self.who[n["of"], round(n["w"])]
            if not n.get("ring"): return self.use(parent, one, **at)
            s = round(n["w"]); a = self.add("frame", parent, "chosen", here["x"], here["y"], s, s, clip=False); self.use(a, one, x=0, y=0); self.dot(a, s/2, s/2, s/2+5, None, stroke="act", strokeWeight=3); return a
        if k == "crop": return self.crop(parent, n, here)
        if k == "range":
            a = self.add("frame", parent, "how large", here["x"], here["y"], n["w"], n["h"], clip=False); r, at = 8, 8+(n["w"]-16)*n["at"]; mid = n["h"]/2
            self.rect(a, 0, mid-3, n["w"], 6, "line", 3); self.rect(a, 0, mid-3, at, 6, "act", 3); self.dot(a, at, mid, r, "act"); return a
        if k == "text": return self.say(parent, n, w, here)
        if k == "box": return self.column(parent, n, w, here)
        print("not drawn:", k); return None
    def card(self, parent, n, w, here):
        """A photo, or four, or an icon, and below it the words and what can be done."""
        p, acts = n["card"], n["acts"]; b = self.box(parent, n["title"], gap=12, w=w, h=n["h"], **here); f = self.add("frame", b, "picture", 0, 0, p["w"], p["h"], clip=len(p["photos"]) > 1, cornerRadius=12)
        for ph in p["photos"] or [{**p, "of": "", "shot": False, "mark": ""}]: self.picture(f, {**ph, "title": self.known.get(n["title"], n["title"]), "large": False, "icon": p.get("icon") or "plants"}, ph["x"]-p["x"], ph["y"]-p["y"], r=12 if len(p["photos"]) < 2 else None)
        end = "None" if not acts else "Answers" if acts[0]["kind"] != "link" else "Link"; props = {"Title": n["title"], "Detail": n["detail"] or " ", "Has detail": bool(n["detail"])}
        self.use(b, self.cards[end], props | ({"Action": acts[0]["text"]} if end == "Link" else {}), w="fill", h=round(n["h"]-p["h"]-12, 1)); return b
    def crop(self, parent, n, here):
        """The photo under the circle it is moved in: what is outside of it is darker."""
        a = self.add("frame", parent, "photo to move", here["x"], here["y"], n["w"], n["h"], fill="act2", clip=True, cornerRadius=n["corner"]); p, o = n["photo"], n["hole"]; r = o["w"]/2; x, y = o["x"]-n["x"]+r, o["y"]-n["y"]+r
        self.drawn(a, self.app["person"], p["w"]/300, p["x"]-n["x"], p["y"]-n["y"])
        self.shape(a, f"M0 0 L0 {n['h']} L{n['w']} {n['h']} L{n['w']} 0 Z "+written(oval(x, y, r, r)), "shade"); self.dot(a, x, y, r+2, None, stroke="#FFFFFF", strokeWeight=2); return a
    def say(self, parent, n, w, here):
        wide = w if len(n["lines"]) > 1 or w == "fill" else "hug"
        a = self.text(parent, " ".join(n["lines"]), n["style"].capitalize(), n["color"] or "ink", w=wide+3 if isinstance(wide, (int, float)) else wide, align=n.get("align") if n.get("align") in ("center", "right") else "left", **here)
        if n.get("under"): self.under.append(a)
        return a
    def column(self, parent, n, w, here):
        """A box with its things in it, laid out as they are: one below the other, side by side, or each in its place."""
        kids = [k for k in n["in"] if k["k"] != "shape"]; name = next((k["title"] for k in kids if k["k"] == "group"), n["name"])
        if not kids: return None
        # a photo from one edge of a phone to the other does not say where the page begins
        inside = [k for k in kids if k["k"] != "crop" or k["w"] < n["w"]-1]
        left, top = max(0, min(k["x"] for k in inside)-n["x"]), max(0, min(k["y"] for k in kids)-n["y"]); right = left if n["w"]-left-left > 0 else 0; low = max(0, n["y"]+n["h"]-max(k["y"]+k["h"] for k in kids)) if n["fill"] or n["line"] else 0
        a = self.box(parent, name, w=w, pad=[round(v, 1) for v in (top, right, low, left)], fill=n["fill"], r=12 if n["fill"] else None, **here)
        if n["line"]: self.rect(a, 0, 0, *((1, n["h"]) if n["line"] == "left" else (n["w"], 1)), "line", absolute=True, name="divider")
        self.flow(a, kids, n["x"]+left, n["w"]-left-right); return a
    @staticmethod
    def cut(kids, at, size):
        """Splits things where a straight line passes between them."""
        out, end = [], None
        for k in sorted(kids, key=lambda k: k[at]):
            if end is None or k[at] >= end-1.5: out.append([k]); end = k[at]+k[size]
            else: out[-1].append(k); end = max(end, k[at]+k[size])
        return out
    def flow(self, a, kids, x, wide):
        """Fills a vertical box that starts at x."""
        ends = lambda band: max(k["y"]+k["h"] for k in band); starts = lambda band: min(k["y"] for k in band); bands = self.cut(kids, "y", "h"); below = starts(bands[0])
        gaps = [max(0, round(starts(b)-e)) for b, e in zip(bands[1:], map(ends, bands))]; same = max(set(gaps), key=gaps.count) if gaps else 0; same = same if min(gaps, default=0) >= same else min(gaps)
        if same: self.cmd("node.set", ids=[self.ref(a)], props={"gap": same}); f"space/{same}" in self.nums and self.bind("gap", f"s_space_{same}", a)
        for i, band in enumerate(bands):
            more = gaps[i-1]-same if i else 0; into = self.box(a, f"{more+same} above", w="fill", pad=[more, 0, 0, 0]) if more else a; sides = self.cut(band, "x", "w")
            if len(band) == 1: self.alone(into, band[0], x, wide); continue
            if len(sides) == 1: print("over each other:", [k["k"] for k in band]); [self.alone(into, k, x, wide) for k in band]; continue
            # a button that is only an icon stands a little outside: the words say where a column begins and ends
            said = lambda s: [k for k in s if k["k"] != "icon"] or s; edge = lambda s: max(k["x"]+k["w"] for k in said(s)); at = lambda s: min(k["x"] for k in said(s)); first, last = at(sides[0]), edge(sides[-1]); between = [at(b)-edge(c) for c, b in zip(sides, sides[1:])]; even = max(between)-min(between) < 3 and between[0] < 40
            middles = [starts(s)+ends(s) for s in sides]; level = max(middles)-min(middles) < 6
            over = {"w": "fill"}
            if first < x-1 or last > x+wide+1: into = self.add("frame", into, "a little wider", 0, 0, wide, ends(band)-starts(band), clip=False); over = {"w": round(last-first, 1), "x": round(first-x, 1), "y": 0}
            r = self.box(into, "side by side", "horizontal", round(between[0]) if even else 0, **over, main="min" if even else "spaceBetween", cross="center" if level else "min")
            for s in sides:
                w, down = edge(s)-at(s), 0 if level else round(starts(s)-starts(band)); to = self.box(r, f"{down} lower", w=round(w, 1), pad=[down, 0, 0, 0]) if down else r
                if len(s) > 1: self.flow(self.box(to, "column", w=round(w, 1)), s, at(s), w)
                else: self.put(to, s[0], "hug" if s[0]["k"] == "text" and len(s[0]["lines"]) == 1 else round(w, 1))
    def alone(self, a, k, x, wide):
        """One thing on its line: across the whole of it, or where it was."""
        if k["k"] == "crop" and k["x"] < x-1: f = self.add("frame", a, "edge to edge", 0, 0, wide, k["h"], clip=False); self.crop(f, k, {"x": k["x"]-x, "y": 0}); return
        full = not (k["k"] in ("row", "switch") and k.get("near")) and k["k"] in ("text", "row", "fact", "switch", "pick", "group", "bar", "button", "field", "option") or k["w"] > wide-2; dx = k["x"]-x; center = k.get("align") == "center" and k["k"] == "link" or not full and dx > 4 and abs(dx*2+k["w"]-wide) < 4
        if not full and dx > 1: a = self.box(a, "in the middle" if center else "to the right", "horizontal", w="fill", main="center" if center else "max" if abs(dx+k["w"]-wide) < 3 else "min", pad=[0, 0, 0, 0 if center or abs(dx+k["w"]-wide) < 3 else round(dx)])
        self.put(a, k, "hug" if k["k"] == "text" and len(k["lines"]) == 1 and not center and k.get("align") != "center" else "fill" if full else k["w"])
    # ---- a screen, and a row of them
    def screen(self, s, x, y, size, dark, en):
        if s.get("weather"): return self.storm(s, x, y, dark, en)
        phone = size == "phone"; top = TOP if phone else 0; h = s["h"]+TOP+END if phone else ONE.get(size, s["h"]); self.shots = {}
        f = self.add("frame", None, s["name"], x, y, s["w"], h, fill="ground", clip=True)
        if phone: self.use(f, self.c["status"], x=0, y=0)
        heads = [k for k in self.all(s["tree"]) if k["k"] == "text" and k["style"] in ("title", "lead")]; self.plant = next((self.known[" ".join(k["lines"])] for k in heads if " ".join(k["lines"]) in self.known), "")
        # the bar comes after the page and stays under a sheet
        self.fit(s["tree"])
        for n in sorted(self.lift(s["tree"]), key=lambda n: {"nav": 1, "shade": 2, "sheet": 3}.get(n["k"], 0)):
            if n["k"] == "nav": self.use(f, self.tabs[size if size in ("phone", "side") else "computer", TABS[n["on"]]], {"Family": n["family"], "Has family": True} if n.get("family") else None, x=0, y=h-84 if size == "phone" else 0, w=s["w"] if size not in ("phone", "side") else None, h=h if size == "side" else None); continue
            if n["k"] == "shade": self.rect(f, 0, 0, s["w"], h, "shade", name="shade"); continue
            if n["k"] == "sheet": b = self.box(f, "sheet", w=n["w"], h=n["h"]+(END if phone else 0), x=n["x"], y=n["y"]+top, fill="ground", clip=True, cornerRadius=[12, 12, 0, 0] if phone else 12); self.flow(b, n["in"], n["x"], n["w"]); continue
            if n["k"] != "shape": self.put(f, n, n["w"], round(n["x"], 1), round(n["y"]+top, 1))
        self.mode(f, dark, en); return f
    def storm(self, s, x, y, dark, en):
        """A warning over the whole screen: its weather is a picture, and its words, its photos and Ok lie on it."""
        n = next(k for k in self.all(s["tree"]) if k["k"] == "storm"); f = self.add("frame", None, s["name"], x, y, s["w"], s["h"], fill="ground", clip=True)
        g = self.add("rectangle", f, "weather", 0, 0, s["w"], s["h"], fill="ink"); self.cmd("image.place", path=os.path.abspath(s["weather"]), target=self.ref(g), mode="fill")
        for k in n["in"]:
            if k["k"] == "ok": b = self.box(f, "Ok", w=k["w"], h=k["h"], main="center", cross="center", fill="#FFFFFF", r=12, x=k["x"], y=k["y"]); self.text(b, k["text"], "Button", "#%02X%02X%02X" % tuple(int(v) for v in re.findall(r"\d+", k["on"])[:3]))
            elif k["k"] == "photo": self.picture(f, k, x=k["x"], y=k["y"])
            elif k["k"] == "more": b = self.box(f, "more", w=k["w"], h=k["h"], main="center", cross="center", fill="#FFFFFF29", r=12, x=k["x"], y=k["y"]); self.text(b, k["text"], "Heading", "#FFFFFF")
            # a little wider than it was: another program must not break its lines elsewhere
            else: self.say(f, k, k["w"]+16, {"x": k["x"]-(8 if k["align"] == "center" and len(k["lines"]) > 1 else 0), "y": k["y"]})
        self.mode(f, dark, en); return f
    def all(self, n): return [n]+[m for k in n.get("in", []) for m in self.all(k)]
    def fit(self, n):
        """What goes back stands a little above its page: the page begins there."""
        for k in n.get("in", []):
            self.fit(k)
            if k["k"] == "box" and k["in"]: low = k["y"]+k["h"]; k["y"] = min(k["y"], *(m["y"] for m in k["in"] if m["k"] not in ("shade", "sheet"))) if any(m["k"] not in ("shade", "sheet") for m in k["in"]) else k["y"]; k["h"] = low-k["y"]
    def lift(self, n):
        """What stands over the page is written inside it."""
        over = [k for m in self.all(n) if m["k"] != "sheet" for k in m.get("in", []) if k["k"] in ("shade", "sheet")]
        for m in self.all(n):
            if "in" in m: m["in"] = [k for k in m["in"] if k["k"] not in ("shade", "sheet")]
        return n["in"]+over
    def draw(self):
        self.known = {**{v: v for v in self.names}, **self.app["english"]}; self.under = []
        for b in self.app["boards"]:
            self.page(b["page"]); y = 0
            for r in b["rows"]:
                size = {390: "phone", 844: "side", 820: "tablet", 1180: "lying", 1440: "computer", 1080: "tall"}[r["screens"][0]["w"]]; t = self.text(None, r["title"], "Title", "ink", x=0, y=y); x = 0; y += 72
                for s in r["screens"]: self.text(None, s["name"], "Name", "ink2", x=x, y=y); self.screen(s, x, y+36, size, r["dark"], r["en"]); x += s["w"]+60
                y += max(ONE.get(size, s["h"]) for s in r["screens"])+200
            self.finish()
            if self.under: self.cmd("node.set", ids=[self.ref(a) for a in self.under], props={"textDecoration": "underline"}); self.under = []   # a text style takes it away
if __name__ == "__main__":
    out = sys.argv[1]; photos = out+"/ph" if "photos" in sys.argv else None
    if photos: os.makedirs(photos, exist_ok=True)
    d = App(json.load(open(out+"/app.json", encoding="utf8")), photos); d.draw(); sys.exit(not d.save(out+"/mockup.json", out+("/photos.figcraft" if photos else "/mockup.figcraft")))

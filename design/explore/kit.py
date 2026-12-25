"""Writes FigCraft commands: tokens as variables, plants and icons as components, screens from them."""
import re
from plants import PLANTS

ICONS = {
 "can": [("s", "M6.5 10 L16 10 L15 20 L7.5 20 Z M15.8 14 L21 8.5 M19 6.8 L22.6 10.2 M8 10 C8 3.6 14.6 3.6 14.6 10")],
 "half": [("s", "M12 3.2 C12 3.2 5.5 10.6 5.5 15 C5.5 18.7 8.4 21.2 12 21.2 C15.6 21.2 18.5 18.7 18.5 15 C18.5 10.6 12 3.2 12 3.2 Z"), ("f", "M6.6 14.2 C8.6 13 10 15.4 12 14.4 C14 13.4 15.4 13.4 17.4 14.4 C17.6 18 15.4 20 12 20 C8.6 20 6.4 17.8 6.6 14.2 Z")],
 "check": [("s", "M5 12.8 L10 17.6 L19.5 7")],
 "plus": [("s", "M12 5 L12 19 M5 12 L19 12")],
 "sun": [("f", "M12 7.4 C14.6 7.4 16.6 9.4 16.6 12 C16.6 14.6 14.6 16.6 12 16.6 C9.4 16.6 7.4 14.6 7.4 12 C7.4 9.4 9.4 7.4 12 7.4 Z"), ("s", "M12 1.8 L12 4.2 M12 19.8 L12 22.2 M1.8 12 L4.2 12 M19.8 12 L22.2 12 M4.8 4.8 L6.4 6.4 M17.6 17.6 L19.2 19.2 M4.8 19.2 L6.4 17.6 M17.6 6.4 L19.2 4.8")],
 "home": [("s", "M4 11 L12 4 L20 11 L20 20 L4 20 Z M10 20 L10 14 L14 14 L14 20")],
 "leaf": [("s", "M12 21 L12 11 M12 15 C7 15 4.6 12 4.6 7.6 C9 7.6 12 10 12 15 M12 11.4 C12 7 15 4 19.6 4 C19.6 8.6 16.8 11.4 12 11.4")],
 "undo": [("s", "M9 6.5 L4.5 11 L9 15.5 M5 11 L15 11 C18 11 20 13 20 16 L20 18.5")],
 "back": [("s", "M15 5 L8 12 L15 19")],
 "paw": [("f", "M12 12 C15 12 18 15.6 18 18.2 C18 20.4 15.6 20.6 14.4 20 C13 19.4 11 19.4 9.6 20 C8.4 20.6 6 20.4 6 18.2 C6 15.6 9 12 12 12 Z M7.4 9.2 C7.4 11 4.2 11.4 3.6 9.4 C3 7.4 6.4 5.8 7.4 9.2 Z M20.4 9.4 C19.8 11.4 16.6 11 16.6 9.2 C17.6 5.8 21 7.4 20.4 9.4 Z M11 6.4 C11 9 7.8 9 7.8 6.2 C7.8 3 11 3 11 6.4 Z M16.2 6.2 C16.2 9 13 9 13 6.4 C13 3 16.2 3 16.2 6.2 Z")],
 "feed": [("s", "M7.5 4 L16.5 4 L18 20.5 L6 20.5 Z M12 9.5 L12 15.5 M9 12.5 L15 12.5")],
 "depth": [("s", "M3.5 8 L20.5 8 M12 8 L12 18 M9 15.4 L12 18.6 L15 15.4")],
 "more": [("f", "M5 10 C7.6 10 7.6 14 5 14 C2.4 14 2.4 10 5 10 Z M12 10 C14.6 10 14.6 14 12 14 C9.4 14 9.4 10 12 10 Z M19 10 C21.6 10 21.6 14 19 14 C16.4 14 16.4 10 19 10 Z")],
}

def scale(d, k, dx=0, dy=0):
    n = [0]
    def r(m):
        v = float(m.group())*k + (dy if n[0] % 2 else dx); n[0] += 1; return f"{v:.2f}"
    return re.sub(r"-?\d+(?:\.\d+)?", r, d)

class Kit:
    def __init__(self, name, tokens, tones):
        self.name, self.s, self.n, self.tones = name, [], 0, tones
        self.cmd("page.add", {"name": name}, "page"); self.cmd("page.select", {"id": {"$ref": "page"}})
        self.cmd("variable.createCollection", {"name": name, "modes": ["Light", "Dark"]}, "col"); self.tok = set(tokens)
        for k, (l, d) in tokens.items():
            self.cmd("variable.create", {"collection": {"$ref": "col"}, "name": k, "type": "color", "values": {"Light": l, "Dark": d}}, "t_"+k)
        self.cx = 0
    def cmd(self, c, p, a=None):
        st = {"command": c, "params": p}
        if a: st["as"] = a
        self.s.append(st); return a
    def col(self, c): return {"$var": {"$ref": "t_"+c}} if c in self.tok else c
    def node(self, type, parent, x, y, w=None, h=None, fill=None, **kw):
        self.n += 1; a = f"n{self.n}"; p = {"type": type, "x": x, "y": y, "select": False}
        if parent: p["parent"] = {"$ref": parent}
        if w is not None: p["width"] = w
        if h is not None: p["height"] = h
        for k in ("name", "text", "path"):
            if k in kw: p[k] = kw.pop(k)
        pr = dict(kw); pr["fill"] = self.col(fill) if fill else "none"
        if "stroke" in pr: pr["stroke"] = self.col(pr["stroke"])
        p["props"] = pr; return self.cmd("node.create", p, a)
    def frame(self, parent, x, y, w, h, fill=None, **kw): return self.node("frame", parent, x, y, w, h, fill, **kw)
    def rect(self, parent, x, y, w, h, fill=None, r=0, **kw): return self.node("rectangle", parent, x, y, w, h, fill, cornerRadius=r, **kw)
    def dot(self, parent, cx, cy, r, fill=None, **kw): return self.node("ellipse", parent, cx-r, cy-r, 2*r, 2*r, fill, **kw)
    def path(self, parent, d, x=0, y=0, fill=None, **kw): return self.node("vector", parent, x, y, None, None, fill, path=d, **kw)
    def line(self, parent, d, stroke, w=2, x=0, y=0): return self.path(parent, d, x, y, None, stroke=stroke, strokeWeight=w, strokeAlign="center", startCap="round", endCap="round", strokeJoin="round")
    def text(self, parent, x, y, t, font, size, color, w=None, align="left", lh=None, ls=0, **kw):
        fam, sty = font[:2]; p = dict(fontFamily=fam, fontStyle=sty, fontSize=size, lineHeight=lh or round(size*1.3), letterSpacing=ls, textAlign=align)
        if len(font) > 2: p["fontVariations"] = font[2]
        p.update(kw); return self.node("text", parent, x, y, w, None, color, text=t, name=t[:30].replace("\n", " "), **p)
    def icon(self, parent, name, x, y, size, color, w=2):
        k = size/24; g = self.frame(parent, x, y, size, size, None, name="Icon/"+name, clip=False)
        for m, d in ICONS[name]:
            d = scale(d, k)
            self.path(g, d, 0, 0, color, name=name) if m == "f" else self.line(g, d, color, w)
        return g
    def plants(self):
        """Plant components, 140 x 170, the pot's rim at (70, 125)."""
        for i, (n, fn) in enumerate(PLANTS.items()):
            f = self.frame(None, (i % 8)*160, -900+(i//8)*190, 140, 170, None, name="Plant/"+n, clip=False)
            for d, t in fn(): self.path(f, d, 70, 125, self.tones[t], name=t, constraints={"horizontal": "scale", "vertical": "scale"})
            self.cmd("component.create", {"ids": [{"$ref": f}]}, "p_"+n)
    def plant(self, parent, name, cx, rim, k):
        """An instance with the pot's rim at (cx, rim)."""
        self.n += 1; a = f"n{self.n}"
        self.cmd("instance.create", {"component": {"$ref": "p_"+name}, "parent": {"$ref": parent}, "x": cx-70*k, "y": rim-125*k}, a)
        self.cmd("node.set", {"ids": [{"$ref": a}], "props": {"width": 140*k, "height": 170*k}}); return a
    def screen(self, name, fill, dark=False, h=844):
        f = self.frame(None, self.cx, 0, 390, h, fill, name=name, clip=True); self.cx += 450
        self.cmd("variable.setMode", {"ids": [{"$ref": f}], "collection": {"$ref": "col"}, "mode": "Dark" if dark else "Light"}); return f
    def status(self, f, color):
        self.text(f, 34, 17, "8:12", ("Onest", "SemiBold"), 16, color)
        self.rect(f, 330, 21, 25, 12, None, 3.5, stroke=color, strokeWeight=1.2); self.rect(f, 332, 23, 17, 8, color, 1.8)
        for i in range(4): self.rect(f, 304+i*5, 31-i*2.6, 3.2, 3+i*2.6, color, 1)
    def homebar(self, f, color): self.rect(f, 128, 831, 134, 5, color, 3)

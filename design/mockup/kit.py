"""Writes FigCraft commands: variables, text styles, components and screens with auto layout."""
import json, subprocess

CLI = "C:/Program Files/FigCraft/figcraft-cli.exe"
FONT = "Google Sans Flex"

class Fig:
    def __init__(self):
        self.s, self.n, self.colours, self.words, self.styles, self.nums, self.styled, self.bound, self.lang = [], 0, {}, {}, {}, {}, {}, {}, 0
    # ---- commands
    def cmd(self, c, _as=None, **p):
        st = {"command": c, "params": p}
        if _as: st["as"] = _as
        self.s.append(st); return _as
    def new(self): self.n += 1; return f"n{self.n}"
    @staticmethod
    def ref(a): return {"$ref": a}
    def page(self, name): a = self.new(); self.cmd("page.add", a, name=name); self.cmd("page.select", id=self.ref(a)); return a
    def go(self, page): self.cmd("page.select", id=self.ref(page))
    # ---- variables and styles
    def variables(self, colours, numbers, words):
        self.cmd("variable.createCollection", "cC", name="Colour", modes=["Light", "Dark"]); self.cmd("variable.createCollection", "cS", name="Size", modes=["Default"]); self.cmd("variable.createCollection", "cL", name="Language", modes=["Italiano", "English"])
        for k, (l, d) in colours.items(): self.cmd("variable.create", "c_"+k, collection=self.ref("cC"), name=k, type="color", values={"Light": l, "Dark": d}); self.colours[k] = l
        for k, v in numbers.items(): self.cmd("variable.create", "s_"+k.replace("/", "_"), collection=self.ref("cS"), name=k, type="number", value=v); self.nums[k] = v
        for i, (it, en) in enumerate(words): self.cmd("variable.create", f"w_{i}", collection=self.ref("cL"), name=en, type="string", values={"Italiano": it, "English": en}); self.words[it] = f"w_{i}"
    def paint(self, c): return "none" if c is None else {"$var": self.ref("c_"+c)} if c in self.colours else c
    def bind(self, field, var, a): self.bound.setdefault((field, var), []).append(a)
    def finish(self):
        """One command per style and per variable, for all the layers that use it."""
        for st, ids in self.styled.items():
            for i in range(0, len(ids), 200): self.cmd("style.apply", ids=[self.ref(a) for a in ids[i:i+200]], style=st)
        for (f, v), ids in self.bound.items(): self.cmd("variable.bind", ids=[self.ref(a) for a in ids], field=f, variable=self.ref(v))
        self.styled, self.bound = {}, {}
    # ---- layers
    def add(self, type, parent, name, x=0, y=0, w=None, h=None, text=None, path=None, fill=None, stroke=None, **kw):
        a = self.new(); p = {"type": type, "name": name, "x": x, "y": y, "select": False}
        if parent: p["parent"] = self.ref(parent)
        if w is not None: p["width"] = w
        if h is not None: p["height"] = h
        if text is not None: p["text"] = text
        if path: p["path"] = path
        if x or y:
            if kw.pop("float", False): kw["absolute"] = True
        else: kw.pop("float", None)
        kw["fill"] = self.paint(fill)
        if stroke: kw["stroke"] = self.paint(stroke)
        p["props"] = kw; self.cmd("node.create", a, **p); return a
    def box(self, parent, name, dir="vertical", gap=0, pad=0, w="hug", h="hug", main="min", cross="min", r=None, clip=False, **kw):
        pr = dict(layout=dir, gap=gap, padding=pad if isinstance(pad, list) else [pad]*4, mainAlign=main, crossAlign=cross, clip=clip, sizingH=w if isinstance(w, str) else "fixed", sizingV=h if isinstance(h, str) else "fixed", **kw)
        if r: pr["cornerRadius"] = r
        a = self.add("frame", parent, name, w=w if not isinstance(w, str) else 100, h=h if not isinstance(h, str) else 40, **pr)
        if r == self.nums.get("corner"): self.bind("cornerRadius", "s_corner", a)
        if gap and f"space/{gap}" in self.nums: self.bind("gap", f"s_space_{gap}", a)
        return a
    def rect(self, parent, x, y, w, h, fill, r=0, **kw): return self.add("rectangle", parent, kw.pop("name", "shape"), x, y, w, h, fill=fill, cornerRadius=r, **kw)
    def dot(self, parent, cx, cy, r, fill, **kw): return self.add("ellipse", parent, "dot", cx-r, cy-r, 2*r, 2*r, fill=fill, **kw)
    def shape(self, parent, d, fill): return self.add("vector", parent, "shape", path=d, fill=fill)
    def line(self, parent, d, stroke, w=2.2): return self.add("vector", parent, "line", path=d, stroke=stroke, strokeWeight=w, strokeAlign="center", startCap="round", endCap="round", strokeJoin="round")
    def text(self, parent, s, style, color="ink", w="hug", align="left", lines=None, name=None, shared=False, **kw):
        size, lh, face = self.styles[style]; pr = dict(fontFamily=FONT, fontStyle=face, fontVariations={"ROND": 100, "opsz": min(36, max(14, size))}, fontSize=size, lineHeight=lh, textAlign=align)
        if w == "fill": pr.update(sizingH="fill", textAutoResize="height")
        elif w != "hug": pr.update(textAutoResize="height")
        if lines: pr["maxLines"] = lines
        a = self.add("text", parent, name or s[:32], w=w if not isinstance(w, str) else None, text=s, fill=color, **pr, **kw)
        self.styled.setdefault(style, []).append(a)
        if shared: self.bind("characters", self.words[s], a)
        return a
    def text_styles(self, styles):
        self.styles = styles
        for k, (size, lh, face) in styles.items():
            a = self.add("text", None, k, text=k, fill="ink", fontFamily=FONT, fontStyle=face, fontVariations={"ROND": 100, "opsz": min(36, max(14, size))}, fontSize=size, lineHeight=lh)
            self.cmd("style.create", type="text", name=k, **{"from": self.ref(a)}); self.cmd("edit.delete", ids=[self.ref(a)])
    # ---- components
    def comp(self, a): self.cmd("component.create", ids=[self.ref(a)]); return a
    def variants(self, name, items, props=()):
        """items: [(frame, {property: layer})]; props: [(name, type)], and False for a layer that is there only when asked for. Returns the set."""
        for a, _ in items: self.comp(a)
        st = self.new(); self.cmd("component.combineVariants", st, ids=[self.ref(a) for a, _ in items]); self.cmd("node.set", ids=[self.ref(st)], props={"name": name})
        for pn, ty, *there in props:
            got = [l[pn] for _, l in items if l.get(pn)]
            if not got: continue
            self.cmd("component.addProperty", id=self.ref(st), name=pn, type=ty, layer=self.ref(got[0]), **({"default": not there} if ty == "boolean" else {}))
            for l in got[1:]: self.cmd("component.bindProperty", layer=self.ref(l), property=pn)
        return st
    def props(self, a, layers):
        for pn, (ty, l) in layers.items(): self.cmd("component.addProperty", id=self.ref(a), name=pn, type=ty, layer=self.ref(l), **({"default": True} if ty == "boolean" else {}))
    def use(self, parent, comp, props=None, w=None, x=None, y=None, h=None, **kw):
        a = self.new(); p = {"component": self.ref(comp)}
        if parent: p["parent"] = self.ref(parent)
        if x is not None: p["x"], p["y"] = x, y
        self.cmd("instance.create", a, **p)
        if props: self.cmd("instance.setProperties", ids=[self.ref(a)], properties={k: self.ref(v[1:]) if isinstance(v, str) and v.startswith("@") else v for k, v in props.items()})
        st = dict(kw)
        if w == "fill": st["sizingH"] = "fill"
        elif w: st["width"] = w
        if h: st["height"] = h
        if st: self.cmd("node.set", ids=[self.ref(a)], props=st)
        return a
    def mode(self, a, dark, lang):
        self.cmd("variable.setMode", ids=[self.ref(a)], collection=self.ref("cC"), mode="Dark" if dark else "Light"); self.cmd("variable.setMode", ids=[self.ref(a)], collection=self.ref("cL"), mode="English" if lang else "Italiano")
    def save(self, script, out):
        json.dump(self.s, open(script, "w", encoding="utf-8"), ensure_ascii=False)
        r = subprocess.run([CLI, "run", script, "--out", out], capture_output=True, text=True, encoding="utf-8"); bad = [l for l in (r.stdout+r.stderr).splitlines() if '"ok":false' in l or l.startswith("error")]
        print(len(self.s), "steps,", len(bad), "failed"); [print(b[:600]) for b in bad[:3]]; return not bad and r.returncode == 0

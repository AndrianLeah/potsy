"""Stand-in plant photos for the mockup, some made worse on purpose, as a phone takes them at home in the evening.
The pictures come from the old project, have no recorded licence and are never committed."""
import os, random
from PIL import Image, ImageChops, ImageEnhance, ImageFilter, ImageOps

SRC = "F:/Progetti/Plant-Care/src/assets/species/compressed/"
# name: (file, centre x, centre y, zoom, damage)
P = {"Rosmarino": ("rosemary", .55, .5, 1.0, "evening"), "Basilico": ("basil", .55, .5, 1.1, "yellow"), "Salvia": ("sage", .5, .5, 1.3, ""), "Aloe": ("aloe-vera", .5, .5, 1, "flash"), "Timo": ("thyme", .5, .6, 1.1, "evening"),
     "Potos": ("pothos", .42, .5, 1.25, "yellow"), "Monstera": ("monstera-deliciosa", .5, .5, 1, "evening"), "Ficus": ("fiddle-leaf-fig", .55, .5, 1, "yellow"), "Sansevieria": ("snake-plant", .62, .5, 1, "evening"), "Pilea": ("pilea", .4, .5, 1.05, ""), "Calatea": ("calathea", .5, .5, 1, "flash"),
     "Menta": ("mint", .5, .5, 1.1, "evening"), "Prezzemolo": ("parsley", .5, .5, 1.1, "flash"), "Orchidea": ("phalaenopsis", .5, .45, 1, "yellow"), "Falangio": ("spider-plant", .5, .5, 1, ""), "Spatifillo": ("peace-lily", .52, .5, 1, "yellow"),
     "Dracena": ("dragon-tree", .55, .5, 1, "yellow"), "Anturio": ("anthurium", .5, .4, 1, "evening"), "Zamia": ("zz-plant", .5, .5, 1, "flash"), "Gomma": ("rubber-plant", .5, .5, 1, "evening")}

def damage(im, kind, seed):
    if not kind: return im
    r = random.Random(seed); w, h = im.size
    im = im.resize((w*2//5, h*2//5)).resize((w, h), Image.BICUBIC).filter(ImageFilter.GaussianBlur(.8))
    gain = {"evening": (.74, .62, .50), "yellow": (1.0, .86, .52), "flash": (1.12, 1.12, 1.2)}[kind]
    im = Image.merge("RGB", [c.point(lambda v, g=g: min(255, int(v*g+10))) for c, g in zip(im.split(), gain)])
    im = ImageEnhance.Contrast(im).enhance(.82 if kind != "flash" else 1.15); im = ImageEnhance.Color(im).enhance(.8)
    noise = Image.effect_noise((w, h), 26 if kind == "evening" else 14).convert("RGB")
    im = Image.blend(im, noise, .07); return im.rotate(r.choice((-5, -3, 3, 4)), Image.BICUBIC, expand=False).crop((int(w*.06), int(h*.06), int(w*.94), int(h*.94)))

def crop(name, w, h, out, shot=None):
    f, cx, cy, z, d = P[name]; p = f"{out}/{name}-{w:.0f}x{h:.0f}-{shot}.jpg"
    if shot is not None: cx, cy, z, d = ((.62, .28, 2.1, "flash"), (.42, .62, 1.7, ""), (.6, .4, 1.35, "yellow"), (cx, cy, z, d))[shot]   # earlier pictures of the same plant
    if not os.path.exists(p):
        im = damage(Image.open(f"{SRC}{f}.webp").convert("RGB"), d, name); W, H = im.size; k = min(W/w, H/h)/z; cw, ch = w*k, h*k
        x = min(max(W*cx-cw/2, 0), W-cw); y = min(max(H*cy-ch/2, 0), H-ch)
        im.crop((int(x), int(y), int(x+cw), int(y+ch))).resize((round(w*3), round(h*3)), Image.LANCZOS).save(p, quality=88)
    return p

def sunk(name, w, h, out, deep):
    """The same crop seen under water: its own colours still show near the surface, then only blue, darker the deeper it lies (deep 0 to 1)."""
    src = crop(name, w, h, out); p = src[:-4]+f"-sunk{deep:.2f}.jpg"
    if not os.path.exists(p):
        g = ImageOps.autocontrast(Image.open(src).convert("L"), cutoff=2); mix = lambda a, b, t: tuple(round(x+(y-x)*t) for x, y in zip(a, b))
        blue = ImageOps.colorize(g, mix((16, 40, 140), (6, 16, 70), deep), mix((92, 132, 246), (40, 72, 190), deep), mix((38, 78, 214), (18, 42, 140), deep))
        lit = ImageOps.autocontrast(Image.open(src).convert("RGB"), cutoff=3, preserve_tone=True)
        lit = ImageChops.multiply(ImageEnhance.Color(lit).enhance(1.3), Image.new("RGB", g.size, (120, 190, 255)))
        Image.blend(blue, lit, max(0, .45-.7*deep)).save(p, quality=90)
    return p

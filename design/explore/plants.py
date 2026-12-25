"""Cut-paper plants, drawn in code. Origin: the middle of the pot's rim; y grows down.
Each plant is a list of (path, tone) with tones: dark, mid, light, stem, bark, bloom, bloom2, blue, sky, pink, fruit."""
from math import sin, cos, pi, radians, hypot
import random

def f(v): return f"{v:.2f}".rstrip("0").rstrip(".")

def smooth(pts, corners=()):
    """Closed path through pts, curved except at the corner indexes."""
    n = len(pts); d = f"M{f(pts[0][0])} {f(pts[0][1])}"
    def tan(i):
        if i % n in corners: return (0, 0)
        a, b = pts[(i-1) % n], pts[(i+1) % n]
        return ((b[0]-a[0]) / 6, (b[1]-a[1]) / 6)
    for i in range(n):
        p, q = pts[i], pts[(i+1) % n]; t, u = tan(i), tan(i+1)
        d += f" C{f(p[0]+t[0])} {f(p[1]+t[1])} {f(q[0]-u[0])} {f(q[1]-u[1])} {f(q[0])} {f(q[1])}"
    return d + " Z"

def put(pts, at=(0, 0), angle=0, s=1, sx=1):
    a = radians(angle); c, k = cos(a), sin(a)
    return [(at[0] + (x*sx*c - y*k)*s, at[1] + (x*sx*k + y*c)*s) for x, y in pts]

def sides(right):
    """A leaf from its right side, base to tip: base (0,0), tip (0,-1)."""
    return [(0, 0)] + right + [(0, -1)] + [(-x, y) for x, y in reversed(right)], (0, len(right)+1)

OVATE = sides([(.2, -.1), (.31, -.35), (.24, -.7)])
LONG = sides([(.11, -.12), (.17, -.4), (.13, -.75)])
HEART = sides([(.2, .13), (.44, .05), (.47, -.25), (.27, -.68)])
FIDDLE = sides([(.17, -.08), (.2, -.28), (.16, -.42), (.33, -.66), (.27, -.92)])
BLADE = sides([(.05, -.05), (.075, -.45), (.06, -.8)])
ROUND = ([(cos(2*pi*i/10)*.5, -.5+sin(2*pi*i/10)*.5) for i in range(10)], ())

def leaf(kind, at, angle, s, sx=1):
    pts, cor = kind; return smooth(put(pts, at, angle, s, sx), cor)

def stem(a, b, w=2.4, bend=0):
    dx, dy = b[0]-a[0], b[1]-a[1]; L = hypot(dx, dy) or 1; nx, ny = -dy/L, dx/L
    m = ((a[0]+b[0])/2 + nx*bend, (a[1]+b[1])/2 + ny*bend); h = w/2
    p = lambda q, k: f"{f(q[0]+nx*k)} {f(q[1]+ny*k)}"
    return f"M{p(a,h)} Q{p(m,h)} {p(b,h*.7)} L{p(b,-h*.7)} Q{p(m,-h)} {p(a,-h)} Z"

def disc(at, r, n=0, wave=0):
    k = 40 if n else 12
    pts = [(at[0]+cos(2*pi*i/k)*r*(1+wave*cos(n*2*pi*i/k)), at[1]+sin(2*pi*i/k)*r*(1+wave*cos(n*2*pi*i/k))) for i in range(k)]
    return smooth(pts)

def tip(at, angle, length):
    a = radians(angle); return (at[0]+sin(a)*length, at[1]-cos(a)*length)

def monstera_leaf(at, angle, s):
    right = [(.12, .1), (.34, .12), (.52, -.08), (.54, -.32), (.42, -.6), (.22, -.84)]
    def edge(t):
        p = [(0, 0)] + right + [(0, -1)]; x = t*(len(p)-1); i = min(int(x), len(p)-2); u = x-i
        return (p[i][0]*(1-u)+p[i+1][0]*u, p[i][1]*(1-u)+p[i+1][1]*u)
    pts, cor = [(0, 0)], [0]
    for lo, hi in ((.07, .40), (.45, .60), (.65, .79)):
        a, b = edge(lo), edge(hi)
        if lo > .1: cor.append(len(pts))
        pts.append(a)
        if lo < .1: pts += [edge(.2), edge(.29)]
        else: pts.append((lambda p: (p[0]*1.05, p[1]))(edge((lo+hi)/2)))
        cor.append(len(pts)); pts.append(b)
        m = edge(hi+.03); cor.append(len(pts)); pts.append((m[0]*.46, m[1]*.96+.06*(1-m[0])))
    cor.append(len(pts)); pts.append((0, -1))
    k = len(pts)-1
    left = [(-x, y) for x, y in reversed(pts[1:k])]
    lc = [k + (k - c) for c in cor if 0 < c < k]
    return smooth(put(pts+left, at, angle, s), tuple(cor + lc))

def frond(at, angle, length, curl, w):
    out, p, a, n = [], at, angle, 11
    for i in range(n):
        q = tip(p, a, length/n); k = sin(pi*(i+1.6)/(n+2.2)); L = w*k
        for side in (-1, 1): out.append(leaf(OVATE, q, a+side*62, L, .85))
        p, a = q, a+curl/n
    out.append(leaf(OVATE, p, a, w*.5, .8))
    return " ".join(out), None

def monstera():
    P = [(-30, 44, -26), (28, 46, 24), (-46, 38, -66), (47, 39, 66), (0, 52, 2)]; out = []
    for x, s, a in P:
        b = {-30: (-19, -46), 28: (20, -45), -46: (-25, -18), 47: (26, -19), 0: (0, -58)}[x]
        out.append((stem((0, 0), b, 2.6, 4 if x < 0 else -4), "stem"))
    for (x, s, a), b, t in zip(P, [(-19, -46), (20, -45), (-25, -18), (26, -19), (0, -58)], ["mid", "dark", "dark", "mid", "light"]):
        out.append((monstera_leaf(b, a, s), t))
    return out

def sansevieria():
    out = []
    for x, a, L, t in ((-13, -14, 74, "dark"), (14, 13, 80, "dark"), (-5, -5, 104, "mid"), (7, 5, 92, "mid"), (0, 1, 66, "light")):
        out.append((leaf(BLADE, (x*.6, 4), a, L*1.02, 1.55), "bloom2")); out.append((leaf(BLADE, (x*.6, 4), a, L*.97, .98), t))
    return out

def pothos():
    out = []
    vines = [[(0, 0), (-24, -10), (-38, 8), (-41, 34)], [(0, 0), (25, -10), (38, 10), (42, 26), (41, 50)], [(0, 0), (-8, -20)], [(0, 0), (12, -18)]]
    for v in vines:
        for a, b in zip(v, v[1:]): out.append((stem(a, b, 2), "stem"))
    L = [(-24, -10, -50, 24, "dark"), (-38, 8, -140, 24, "mid"), (-41, 34, 172, 25, "light"), (25, -10, 46, 25, "mid"), (38, 10, 120, 23, "light"), (42, 26, 205, 21, "dark"),
         (41, 50, 176, 25, "mid"), (-8, -20, -16, 30, "mid"), (12, -18, 18, 32, "dark"), (0, -8, 2, 24, "light"), (-13, -4, -80, 22, "light")]
    return out + [(leaf(HEART, (x, y), a, s), t) for x, y, a, s, t in L]

def lyrata():
    out = [(stem((0, 2), (1, -78), 4, 2), "bark")]
    L = [(-1, -26, -68, 32, "dark"), (1, -32, 64, 33, "mid"), (0, -45, -48, 35, "mid"), (1, -52, 46, 35, "dark"), (0, -62, -22, 34, "light"), (1, -66, 24, 35, "mid"), (1, -76, 0, 30, "dark")]
    return out + [(leaf(FIDDLE, (x, y), a, s), t) for x, y, a, s, t in L]

def calathea():
    out = []; L = [(-42, 40, -14, -20), (42, 40, 14, -20), (-22, 46, -9, -38), (24, 46, 10, -36), (0, 50, 0, -46)]
    for a, s, x, y in L: out.append((stem((0, 0), (x, y), 2.4), "bloom"))
    for (a, s, x, y), t in zip(L, ["dark", "mid", "mid", "dark", "dark"]):
        out.append((leaf(OVATE, (x, y), a, s, 1.2), t))
        for i in range(4):
            c = tip((x, y), a, s*(.2+.17*i)); r = s*(.2-.028*i)
            for side in (-1, 1): out.append((leaf(LONG, c, a+side*48, r, 1.05), "light"))
    return out

def fern():
    A = [(-84, 58, -50, 13, "dark"), (84, 58, 50, 13, "dark"), (-54, 66, -55, 14, "mid"), (54, 66, 55, 14, "mid"), (-24, 70, -40, 14, "light"), (26, 72, 40, 14, "dark"), (2, 74, 10, 14, "mid")]
    return [(frond((0, 0), a, L, c, w)[0], t) for a, L, c, w, t in A]

def rosemary():
    out = []; r = random.Random(4)
    for x, a, L, t in ((-16, -20, 72, "dark"), (16, 19, 76, "mid"), (-7, -8, 92, "mid"), (8, 8, 86, "dark"), (0, 0, 70, "light")):
        b = (x*.5, 2); out.append((stem(b, tip(b, a, L), 2.2), "bark")); n = []
        for i in range(12):
            p = tip(b, a, L*(.18+.82*i/12))
            for side in (-1, 1): n.append(leaf(LONG, p, a+side*(44+r.uniform(-6, 6)), 15-i*.45, .8))
        n.append(leaf(LONG, tip(b, a, L), a, 12, .8)); out.append((" ".join(n), t))
    for x, y in ((-20, -58), (21, -52), (5, -80), (-9, -78)): out.append((disc((x, y), 2.8), "blue"))
    return out

def geranium():
    out = []
    for a, L in ((-20, 78), (16, 88), (38, 62)): out.append((stem((0, 0), tip((0, 0), a, L), 2.2), "stem"))
    for x, y, r, t in ((-30, -14, 16, "dark"), (30, -14, 16, "mid"), (-15, -30, 17, "mid"), (15, -28, 16, "dark"), (0, -12, 16, "light"), (-34, -34, 12, "light"), (2, -46, 13, "mid")):
        out.append((disc((x, y), r, 5, .06), t)); out.append((disc((x, y), r*.5, 5, .08), {"dark": "mid", "mid": "dark", "light": "mid"}[t]))
    for a, L, r in ((-20, 78, 14), (16, 88, 15), (38, 62, 12)):
        c = tip((0, 0), a, L)
        for i in range(7):
            q = (c[0]+cos(i*2*pi/7)*r*.62, c[1]+sin(i*2*pi/7)*r*.62); out.append((disc(q, r*.42, 5, .16), "bloom"))
        out.append((disc(c, r*.42, 5, .16), "bloom2"))
    return out

def lemon():
    out = [(stem((0, 2), (0, -52), 4.4), "bark")]; r = random.Random(11); L = []
    for ring, n, s in ((34, 13, 25), (21, 9, 25), (8, 5, 24)):
        for i in range(n):
            a = 360*i/n + ring; c = tip((0, -66), a, ring*.62); L.append((leaf(OVATE, c, a+r.uniform(-18, 18), s, .95), ["dark", "mid", "light", "dark", "mid"][(i+ring) % 5]))
    out += L
    for x, y, a in ((-24, -52, 20), (22, -62, -15), (2, -44, 5), (-8, -84, 30)):
        out.append((smooth(put([(0, -.62), (.36, -.4), (.44, 0), (.34, .38), (0, .6), (-.34, .38), (-.44, 0), (-.36, -.4)], (x, y), a, 15), (0, 4)), "fruit"))
    return out

def aloe():
    out = []
    for a, L, t in ((-72, 56, "dark"), (72, 56, "dark"), (-50, 66, "mid"), (50, 66, "mid"), (-28, 74, "dark"), (29, 76, "dark"), (-9, 82, "mid"), (12, 78, "light")):
        out.append((leaf(BLADE, (sin(radians(a))*4, 3), a, L*1.08, 1.25), t))
    return out

def ivy_leaf(at, a, s):
    pts = [(0, 0), (.16, .1), (.42, .06), (.3, -.18), (.5, -.44), (.2, -.48), (0, -.98), (-.2, -.48), (-.5, -.44), (-.3, -.18), (-.42, .06), (-.16, .1)]
    return smooth(put(pts, at, a, s), (0, 2, 3, 4, 5, 6, 7, 8, 9, 10))

def ivy():
    out = []
    vines = [[(0, 0), (-22, -8), (-37, 6), (-43, 28), (-39, 48)], [(0, 0), (20, -8), (36, 4), (42, 22)], [(0, 0), (-4, -26)]]
    for v in vines:
        for a, b in zip(v, v[1:]): out.append((stem(a, b, 1.8), "bark"))
    L = [(-14, -6, -40, 22, "dark"), (-30, -2, -70, 21, "mid"), (-40, 16, -130, 21, "light"), (-43, 32, 200, 20, "dark"), (-39, 48, 170, 21, "mid"), (13, -6, 36, 22, "mid"), (30, 0, 76, 21, "dark"),
         (40, 14, 140, 20, "light"), (42, 26, 176, 22, "mid"), (-4, -24, -12, 24, "mid"), (7, -16, 20, 24, "dark"), (-1, -6, 4, 20, "light")]
    return out + [(ivy_leaf((x, y), a, s), t) for x, y, a, s, t in L]

def basil():
    out = []
    for a, L in ((-24, 56), (22, 58), (0, 70)): out.append((stem((0, 0), tip((0, 0), a, L), 2.4), "stem"))
    for a, L in ((-24, 56), (22, 58), (0, 70)):
        for i, k in enumerate((.42, .72)):
            p = tip((0, 0), a, L*k)
            for side in (-1, 1): out.append((leaf(OVATE, p, a+side*(66-14*i), 27-4*i, 1.3), ["dark", "mid"][(i+(side > 0)) % 2]))
        p = tip((0, 0), a, L*.92)
        for d, t in ((-28, "mid"), (28, "dark"), (0, "light")): out.append((leaf(OVATE, p, a+d, 21, 1.25), t))
    return out

def hydrangea():
    out = [(stem((0, 0), (0, -58), 3), "stem"), (stem((0, 0), (-24, -40), 2.6), "stem"), (stem((0, 0), (25, -44), 2.6), "stem")]
    for x, y, a, s, t in ((-6, -8, -70, 40, "dark"), (6, -8, 70, 40, "mid"), (-8, -24, -48, 36, "mid"), (8, -24, 50, 36, "dark"), (0, -14, 0, 34, "light")): out.append((leaf(OVATE, (x, y), a, s, 1.25), t))
    r = random.Random(3)
    for cx, cy, R in ((-25, -48, 17), (27, -52, 17), (0, -76, 21)):
        for i in range(17):
            a = i*2.4; d = R*.86*(i/17)**.5; out.append((disc((cx+cos(a)*d, cy+sin(a)*d), R*.27, 4, .2), ["blue", "sky", "blue"][i % 3]))
    return out

def pilea():
    out = []; L = [(-58, 50, 15), (60, 50, 14), (-34, 62, 16), (36, 64, 16), (-12, 76, 17), (14, 72, 15), (-80, 40, 11), (82, 40, 11), (0, 46, 15), (-22, 38, 12), (24, 36, 12)]
    for a, d, r in L: out.append((stem((0, 0), tip((0, 0), a, d), 1.8), "stem"))
    for i, (a, d, r) in enumerate(L):
        c = tip((0, 0), a, d); out.append((disc(c, r), ["dark", "mid", "mid", "dark", "light", "mid", "light", "dark", "dark", "light", "mid"][i])); out.append((disc((c[0], c[1]+r*.2), r*.16), "bloom2"))
    return out

def orchid():
    out = [(leaf(LONG, (0, 2), -70, 50, 1.5), "dark"), (leaf(LONG, (0, 2), 68, 48, 1.5), "mid"), (leaf(LONG, (0, 2), -30, 34, 1.5), "mid")]
    v = [(0, 0), (6, -40), (2, -74), (-14, -94), (-34, -96)]
    for a, b in zip(v, v[1:]): out.append((stem(a, b, 2), "stem"))
    for x, y, r in ((5, -58, 12), (-2, -80, 12), (-18, -94, 11), (-36, -93, 9)):
        for a in (0, 120, 240): out.append((leaf(OVATE, (x, y), a, r, 1.1), "pink"))
        for a in (62, 298): out.append((leaf(ROUND, (x, y), a, r*1.05, 1), "pink"))
        out.append((disc((x, y+1.5), r*.28), "bloom"))
    return out

PLANTS = dict(monstera=monstera, sansevieria=sansevieria, pothos=pothos, lyrata=lyrata, calathea=calathea, fern=fern, rosemary=rosemary, geranium=geranium,
              lemon=lemon, aloe=aloe, ivy=ivy, basil=basil, hydrangea=hydrangea, pilea=pilea, orchid=orchid)

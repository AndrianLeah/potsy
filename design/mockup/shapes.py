"""What the app draws as SVG shapes, as paths that can be made larger and moved."""
import math, re

def path(d):
    """The same path with every point written out, and as lists: [(letter, [(x, y), …])]."""
    out, at = [], (0, 0)
    for m, rest in re.findall(r"([MLHVCZ])([^MLHVCZ]*)", d):
        n = [float(v) for v in re.findall(r"-?\d*\.?\d+", rest)]
        if m == "H": m, pts = "L", [(v, at[1]) for v in n]
        elif m == "V": m, pts = "L", [(at[0], v) for v in n]
        else: pts = list(zip(n[::2], n[1::2]))
        if pts: at = pts[-1]
        out.append((m, pts))
    return out

def oval(cx, cy, rx, ry, turn=0):
    a, b, s, c = rx*.5523, ry*.5523, math.sin(math.radians(turn)), math.cos(math.radians(turn))
    at = lambda *p: [(cx+x*c-y*s, cy+x*s+y*c) for x, y in p]
    return [("M", at((-rx, 0))), ("C", at((-rx, -b), (-a, -ry), (0, -ry))), ("C", at((a, -ry), (rx, -b), (rx, 0))), ("C", at((rx, b), (a, ry), (0, ry))), ("C", at((-a, ry), (-rx, b), (-rx, 0))), ("Z", [])]

def written(parts, k=1, dx=0, dy=0): return " ".join(m+" ".join(f"{x*k+dx:.2f} {y*k+dy:.2f}" for x, y in pts) for m, pts in parts)

def shapes(drawn, k, dx=0, dy=0, move=None):
    """[(path, fill, stroke, width)] of a list of [tag, attributes], `k` times as large and moved."""
    if move: mx, my, by = (float(v) for v in re.fullmatch(r"translate\(([\d.-]+) ([\d.-]+)\) scale\(([\d.]+)\)", move).groups()); dx, dy, k = dx+mx*k, dy+my*k, k*by
    for tag, a in drawn:
        turn = float(re.match(r"rotate\(([\d.-]+)", a["transform"]).group(1)) if "transform" in a else 0
        yield written(path(a["d"]) if tag == "path" else oval(a["cx"], a["cy"], a["rx"], a["ry"], turn), k, dx, dy), None if a["fill"] == "none" else a["fill"], a.get("stroke"), a.get("stroke-width", 0)*k

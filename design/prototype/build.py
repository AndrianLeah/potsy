"""Puts fonts and stand-in photos into src.html. python build.py [flex|onest|bricolage] writes <font>.html next to it; the result is not committed (photos.py says why)."""
import base64, glob, io, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
sys.path.insert(0, os.path.dirname(HERE)); from photos import crop

CRAFT = os.path.expandvars("%LOCALAPPDATA%/Craft Fonts/"); USER = os.path.expandvars("%LOCALAPPDATA%/Microsoft/Windows/Fonts/")
FONTS = {"flex": (CRAFT+"googlesansflex/*.ttf", dict(slnt=0, wdth=100, opsz=(14, 36), wght=(400, 700), ROND=100), ""), "bricolage": (CRAFT+"bricolagegrotesque/*.ttf", dict(wdth=100, opsz=(12, 36), wght=(400, 700)), ""), "onest": (None, {}, "")}
CHARS = "".join(map(chr, range(32, 127)))+"àèéìòùÀÈÉÌÒÙ’‘“”…·×°–"

def face(which):
    pat, axes, _ = FONTS[which]; out = []
    files = [(f, None) for f in glob.glob(pat)] if pat else [(f, w) for w, n in ((400, "Regular"), (600, "SemiBold"), (700, "Bold")) for f in (glob.glob(USER+f"Onest-{n}.ttf")+glob.glob(f"C:/Windows/Fonts/Onest-{n}.ttf"))[:1]]
    for f, w in files:
        t = TTFont(f); o = subset.Options(layout_features=["kern", "liga", "mark", "ccmp", "tnum", "calt"], notdef_outline=True); s = subset.Subsetter(o); s.populate(text=CHARS); s.subset(t)
        if axes: t = instancer.instantiateVariableFont(t, axes)
        t.flavor = "woff2"; b = io.BytesIO(); t.save(b); out.append(f"@font-face{{font-family:App;font-weight:{w or '400 700'};src:url(data:font/woff2;base64,{base64.b64encode(b.getvalue()).decode()}) format('woff2')}}"); print(which, w or "", len(b.getvalue())//1024, "KB")
    return "".join(out)+":root{--font:App,system-ui,sans-serif}"

def main(which, tmp):
    src = open(HERE+"/src.html", encoding="utf-8").read(); names = re.findall(r"(\w+):\{p:", src); os.makedirs(tmp, exist_ok=True)
    uri = lambda p: "data:image/jpeg;base64,"+base64.b64encode(open(p, "rb").read()).decode()
    img = {n: [uri(crop(n, 60, 60, tmp)), uri(crop(n, 358, 250, tmp))] for n in names}
    open(f"{HERE}/{which}.html", "w", encoding="utf-8", newline="\n").write(src.replace("/*FONTS*/", face(which)).replace("/*IMG*/{}", json.dumps(img)))
    print(which+".html", os.path.getsize(f"{HERE}/{which}.html")//1024, "KB")
if __name__ == "__main__": main(sys.argv[1], sys.argv[2])

"""Cuts Google Sans Flex down to what the app writes: python scripts/font.py <GoogleSansFlex.ttf>. Needs fonttools and brotli."""
import os, sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

# Latin with every accent of the European languages (people and plants have names), and the signs the app uses
CHARS = [*range(0x20, 0x7F), *range(0xA0, 0x180), 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2026]
font = TTFont(sys.argv[1])
cut = subset.Subsetter(subset.Options(layout_features=["kern", "liga", "mark", "ccmp", "tnum", "calt"], notdef_outline=True))
cut.populate(unicodes=CHARS); cut.subset(font)
font = instancer.instantiateVariableFont(font, dict(slnt=0, wdth=100, opsz=(14, 36), wght=(400, 700), ROND=100))
font.flavor = "woff2"
out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "src", "font", "flex.woff2")
font.save(out); print(os.path.getsize(out)//1024, "KB")

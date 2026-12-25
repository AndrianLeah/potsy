# Draws the three directions: design file and pictures go into $1 (photos.py says why they are not committed)
set -e
S="$1"; FC="/c/Program Files/FigCraft/figcraft-cli.exe"; python build.py "$S"
echo '[{"command":"page.delete","params":{"id":1}}]' > "$S/fin.json"
"$FC" run "$S/dir0.json" --out "$S/d0.figcraft" > "$S/d0.log"
"$FC" run "$S/dir1.json" --in "$S/d0.figcraft" --out "$S/d1.figcraft" > "$S/d1.log"
"$FC" run "$S/dir2.json" --in "$S/d1.figcraft" --out "$S/d2.figcraft" > "$S/d2.log"
"$FC" run "$S/fin.json" --in "$S/d2.figcraft" --out "$S/directions.figcraft" > /dev/null
i=1; for p in "1 Lista" "2 Album" "3 Stanze"; do for n in Oggi Scheda; do "$FC" export "$S/directions.figcraft" --page "$p" --node "$i $n" --scale 2 -o "$S/$i-$n.png" > /dev/null; done; i=$((i+1)); done
python - "$S" <<'P'
import json, sys
from PIL import Image
S = sys.argv[1]
for n in ("d0", "d1", "d2"):
    for line in open(f"{S}/{n}.log", encoding="utf-8"):
        try: r = json.loads(line)
        except Exception: continue
        items = r.get("result") if isinstance(r, dict) else r; items = items if isinstance(items, list) else []
        bad = [x for x in items if not x.get("ok", True)]; print(n, len(items), "steps,", len(bad), "failed")
        for b in bad[:6]: print("  ", json.dumps(b)[:300])
for i, name in enumerate(("Lista", "Album", "Stanze"), 1):
    a, b = (Image.open(f"{S}/{i}-{n}.png").convert("RGB") for n in ("Oggi", "Scheda")); q = Image.new("RGB", (a.width*2+120, a.height+80), "#8C8F94"); q.paste(a, (40, 40)); q.paste(b, (a.width+80, 40)); q.save(f"{S}/{i}-{name}.png")
P

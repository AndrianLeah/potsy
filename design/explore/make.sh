# Draws the two photo directions; the design file and the pictures go into $1 (see photos.py for why they are not committed)
set -e
S="$1"; FC="/c/Program Files/FigCraft/figcraft-cli.exe"; python build.py "$S"
"$FC" run "$S/dir0.json" --out "$S/d0.figcraft" > "$S/d0.log"; "$FC" run "$S/dir1.json" --in "$S/d0.figcraft" --out "$S/directions.figcraft" > "$S/d1.log"
python - "$S" <<'P'
import json, sys
for n in ("d0", "d1"):
    for line in open(f"{sys.argv[1]}/{n}.log", encoding="utf-8"):
        try: r = json.loads(line)
        except Exception: continue
        res = r.get("result") if isinstance(r, dict) else r
        items = res if isinstance(res, list) else []
        bad = [x for x in items if not x.get("ok", True)]; print(n, len(items), "steps,", len(bad), "failed")
        for b in bad[:8]: print("  ", json.dumps(b)[:300])
P

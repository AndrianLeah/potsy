# Draws the waterline direction; the design file goes into $1 (see photos.py for why it is not committed). $2: colour above the water
set -e
S="$1"; FC="/c/Program Files/FigCraft/figcraft-cli.exe"; python build.py "$S" $2
"$FC" run "$S/dir0.json" --out "$S/directions.figcraft" > "$S/d0.log"
python - "$S" <<'P'
import json, sys
for line in open(f"{sys.argv[1]}/d0.log", encoding="utf-8"):
    try: r = json.loads(line)
    except Exception: continue
    items = r.get("result") if isinstance(r, dict) else r; items = items if isinstance(items, list) else []
    bad = [x for x in items if not x.get("ok", True)]; print(len(items), "steps,", len(bad), "failed")
    for b in bad[:8]: print("  ", json.dumps(b)[:300])
P

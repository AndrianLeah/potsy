import json, sys; sys.path.insert(0, "."); from plants import PLANTS
C = dict(dark="#0B6B45", mid="#2FA35A", light="#A9D046", stem="#5C9A3C", bark="#7A5236", bloom="#F2603F", bloom2="#F7C33B")
s = [{"command": "node.create", "as": "bg", "params": {"type": "frame", "name": "sheet", "width": 900, "height": 640, "props": {"fill": "#DCE7F5"}}}]
for i, (n, fn) in enumerate(PLANTS.items()):
    x, y = 90+(i % 5)*180, 130+(i//5)*210
    s.append({"command": "node.create", "params": {"type": "vector", "path": "M-26 0 L26 0 L20 46 L-20 46 Z", "x": x, "y": y, "parent": {"$ref": "bg"}, "props": {"fill": "#2348C7"}}})
    for d, t in fn(): s.append({"command": "node.create", "params": {"type": "vector", "path": d, "x": x, "y": y, "parent": {"$ref": "bg"}, "props": {"fill": C[t]}}})
json.dump([{"command": "command.batch", "params": {"onError": "continue", "commands": s}}], open(sys.argv[1], "w"))

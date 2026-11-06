# The input files of `npm run graph:seed`, for a machine without the osmium command line (the seed job in .gitlab-ci.yml makes
# the same four files with osmium): roads, barriers on them, buildings and walls, and turn restrictions.
#
#   python -m venv venv && venv/Scripts/python -m pip install osmium
#   curl -L -o vietnam-latest.osm.pbf https://download.geofabrik.de/asia/vietnam-latest.osm.pbf
#   venv/Scripts/python scripts/osm-extract.py vietnam-latest.osm.pbf outDir "$(cd server && npm run -s graph:seed -- --bbox)"
#
# Takes about 8 minutes and 3 GB of memory for Vietnam. See docs/BUILD.md for the rest of the steps.
import re
import sys
import time

import osmium

PBF, OUT, BOX = sys.argv[1], sys.argv[2], sys.argv[3]
W, S, E, N = (float(v) for v in BOX.split(","))
inside = lambda lat, lon: S <= lat <= N and W <= lon <= E

# OPL: everything but a small safe set is written %<hex codepoint>%
SAFE = re.compile(r"[^A-Za-z0-9_:.\-/]")
esc = lambda s: SAFE.sub(lambda m: "%%%x%%" % ord(m.group(0)), s)
tags = lambda o: ",".join(f"{esc(t.k)}={esc(t.v)}" for t in o.tags)
WALLS = ("wall", "fence", "hedge", "retaining_wall", "city_wall")


def out(name):
    return open(f"{OUT}/{name}", "w", encoding="ascii", newline="\n")


t0 = time.time()
counts = {"roads": 0, "barriers": 0, "obstacles": 0, "restrictions": 0}
fp = osmium.FileProcessor(PBF).with_locations().with_filter(osmium.filter.KeyFilter("highway", "barrier", "building", "type"))
with out("hw.opl") as hw, out("barriers.opl") as br, out("obstacles.opl") as ob, out("restrictions.opl") as rs:
    for o in fp:
        if o.is_node():
            if "barrier" in o.tags and o.location.valid() and inside(o.location.lat, o.location.lon):
                br.write(f"n{o.id} T{tags(o)} x{o.location.lon:.7f} y{o.location.lat:.7f}\n")
                counts["barriers"] += 1
        elif o.is_way():
            road = "highway" in o.tags
            solid = "building" in o.tags or o.tags.get("barrier", "") in WALLS
            if not road and not solid:
                continue
            pts = []
            touch = False
            for n in o.nodes:
                if not n.location.valid():
                    continue
                touch = touch or inside(n.location.lat, n.location.lon)
                pts.append(f"n{n.ref}x{n.location.lon:.7f}y{n.location.lat:.7f}")
            if not touch or len(pts) < 2:
                continue
            line = f"w{o.id} T{tags(o)} N{','.join(pts)}\n"
            if road:
                hw.write(line)
                counts["roads"] += 1
            if solid:
                ob.write(line)
                counts["obstacles"] += 1
        elif o.is_relation() and o.tags.get("type") == "restriction":
            members = ",".join(f"{m.type}{m.ref}@{esc(m.role)}" for m in o.members)
            rs.write(f"r{o.id} T{tags(o)} M{members}\n")
            counts["restrictions"] += 1
print(f"done in {time.time() - t0:.0f} s", counts)

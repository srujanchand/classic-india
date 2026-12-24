"""Builds data/farm/water.json: how deep the water stands in the wells of each district, for "What can I grow?".

Usage: python3 -I farm_water.py <wells csv> <data/farm/map.topo.json> <data/farm/index.json> <out.json>

  wells csv  India Data Portal, "CGWB - Changes in Depth to Water Level" (Central Ground Water Board, via India-WRIS), 2013 to January 2021

  * Each well is placed in a district by its position on the map, not by the name in the file.
  * A reading far outside its own well's readings is dropped.
  * The lines use only wells read in at least five of the eight years, so that a change of wells does not look like a change of water.
  * The change compares each well with itself: March-May of 2017 to 2019 against 2013 to 2015.
"""
import csv, json, statistics as S, sys
from collections import defaultdict as DD
from shapely.geometry import Point, Polygon
from shapely.ops import unary_union
from shapely.strtree import STRtree
CSV, MAP, IDX, OUT = sys.argv[1:5]
T = json.load(open(MAP)); tr = T['transform']; arcs = []
for a in T['arcs']:
    x = y = 0; o = []
    for p in a: x += p[0]; y += p[1]; o.append((x * tr['scale'][0] + tr['translate'][0], y * tr['scale'][1] + tr['translate'][1]))
    arcs.append(o)
def ring(r):
    o = []
    for i in r: a = arcs[i] if i >= 0 else arcs[~i][::-1]; o += a if not o else a[1:]
    return o
shp, ids = [], []
for g in T['objects']['d']['geometries']:
    P = [g['arcs']] if g['type'] == 'Polygon' else g.get('arcs') or []
    shp.append(unary_union([Polygon(ring(p[0]), [ring(h) for h in p[1:]]).buffer(0) for p in P if len(ring(p[0])) > 3])); ids.append(g['properties']['i'])
tree = STRtree(shp)
F = json.load(open(IDX)); ND = len(F['d'])
W = DD(lambda: DD(list)); at = {}
Q = {1: 0, 3: 1, 4: 1, 5: 1, 8: 2, 11: 3}
for r in csv.DictReader(open(CSV, encoding='utf-8-sig')):
    if r['currentlevel'] == '' or not r['longitude']: continue
    y, m = int(r['date'][:4]), int(r['date'][5:7])
    if m in Q and 0 <= float(r['currentlevel']) < 200:
        k = (r['longitude'], r['latitude'], r['station_name']); W[k][(y, Q[m])].append(float(r['currentlevel']))
for k in W:
    p = Point(float(k[0]), float(k[1])); h = tree.query(p, predicate='within')
    j = h[0] if len(h) else tree.nearest(p)
    if len(h) or shp[j].distance(p) < .03: at[k] = ids[j]
wells = DD(list)
for k, r in W.items():
    if at.get(k, -1) < 0: continue
    r = {q: S.mean(v) for q, v in r.items()}; m = S.median(r.values())
    r = {q: v for q, v in r.items() if v <= 3 * m + 6 and v >= m / 6 - 3}
    wells[at[k]].append(r)
YS = range(2013, 2021); out = {}
r1 = lambda v: None if v is None else round(v, 1)
for i, ws in wells.items():
    line = []
    for y in YS:
        for q in range(4):
            good = [w for w in ws if sum((z, q) in w for z in YS) >= 5]
            v = [w[(y, q)] for w in good if (y, q) in w]
            line.append(S.median(v) if len(v) >= 4 else None)
    may = [S.mean([w[(y, 1)] for y in range(2017, 2020) if (y, 1) in w]) for w in ws if any((y, 1) in w for y in range(2017, 2020))]
    nov = [S.mean([w[(y, 3)] for y in range(2018, 2021) if (y, 3) in w]) for w in ws if any((y, 3) in w for y in range(2018, 2021))]
    ch = [S.mean(b) - S.mean(a) for w in ws for a, b in [([w[(y, 1)] for y in range(2013, 2016) if (y, 1) in w], [w[(y, 1)] for y in range(2017, 2020) if (y, 1) in w])] if a and b]
    if len(may) < 4: continue
    s = sorted(may); n = min(36, len(s))
    out[i] = {'n': len(may), 'm': r1(S.median(may)), 'v': r1(S.median(nov)) if len(nov) >= 4 else None, 'c': round(S.median(ch), 2) if len(ch) >= 6 else None, 'l': [r1(v) for v in line], 'w': [r1(s[int((q + .5) * len(s) / n)]) for q in range(n)]}
json.dump({'y': [2013, 2020], 'd': out}, open(OUT, 'w'), separators=(',', ':'))
print('wells placed', len(at), 'of', len(W), 'districts', len(out), 'of', ND)
st = DD(list)
for i, o in out.items(): st[F['st'][F['d'][i][2]]['n']].append(o)
for s, v in sorted(st.items(), key=lambda x: -S.median(o['m'] for o in x[1])): print(f"{s[:22]:22} n={len(v):3} May {S.median(o['m'] for o in v):5.1f} m  change {S.median([o['c'] for o in v if o['c'] is not None] or [0]):+.2f}  falling {sum((o['c'] or 0) > 1 for o in v)}")

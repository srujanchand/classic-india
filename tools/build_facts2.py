# Facts that need other countries' outlines (Natural Earth 1:50m), precomputed with rasters so the page stays small.
import json, math, numpy as np
from PIL import Image, ImageDraw
from scipy.spatial import cKDTree
import os; os.makedirs('build', exist_ok=True)  # scratch files go in build/ (not committed)
C = json.load(open('build/countries.json')); T = json.load(open('build/topo_parts.json'))
LO0, LA1, S = 55.0, 42.0, 0.01; WX, HY = int(50 / S), int(47 / S)
px = lambda lo, la: ((lo - LO0) / S, (LA1 - la) / S)
def raster(geoms, vals):
    im = Image.new('I', (WX, HY), 0); d = ImageDraw.Draw(im)
    for g, v in zip(geoms, vals):
        polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
        for pg in polys:
            d.polygon([px(*p) for p in pg[0]], fill=v)
            for h in pg[1:]: d.polygon([px(*p) for p in h], fill=0)
    return np.array(im)
names = [c['n'] for c in C]
CR = raster([c['g'] for c in C], list(range(1, len(C) + 1)))
OR = raster(T['outline'], [1] * len(T['outline']))
def look(A, lo, la):
    x, y = int((lo - LO0) / S), int((LA1 - la) / S)
    return A[y, x] if 0 <= x < WX and 0 <= y < HY else 0
cname = lambda lo, la: (names[look(CR, lo, la) - 1] if look(CR, lo, la) else None)
R = 6371.0088
def hav(a, b):
    la1, la2 = math.radians(a[1]), math.radians(b[1]); dl = math.radians(b[0] - a[0]); dp = la2 - la1
    h = math.sin(dp / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin(dl / 2) ** 2; return 2 * R * math.asin(math.sqrt(h))
# ---- 1. what lies across each stretch of each state's outer edge
per, lines, coast, coastPts = {}, {}, 0.0, []
for k, us in T['users'].items():
    if len(us) != 1: continue
    st, a = us[0], T['arcs'][int(k)]; run, runC = None, None
    for p, q in zip(a, a[1:]):
        d = hav(p, q)
        if d < 1e-6: continue
        m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); nx, ny = -(q[1] - p[1]), (q[0] - p[0]) * math.cos(math.radians(m[1])); L = math.hypot(nx, ny) or 1; who = None
        for r in (.03, .08, .15):
            for sg in (1, -1):
                t = (m[0] + sg * nx / L * r, m[1] + sg * ny / L * r)
                if look(OR, *t): continue
                c = cname(*t); who = c if c and c != 'India' else ('sea' if not c else None)
                if who: break
            if who: break
        who = who or 'sea'
        if who == 'sea': coast += d; coastPts.append(p)
        else: per.setdefault(st, {}); per[st][who] = per[st].get(who, 0) + d
        if who != runC:
            if run and runC != 'sea': lines.setdefault(runC, []).append(run)
            run, runC = [p], who
        run.append(q)
    if run and runC != 'sea': lines.setdefault(runC, []).append(run)
tot = {}
for s, o in per.items():
    for c, v in o.items(): tot[c] = tot.get(c, 0) + v
r3 = lambda l: [[round(p[0], 3), round(p[1], 3)] for p in l]
neighbours = [{'n': n, 'km': round(v), 'lines': [r3(l) for l in lines[n] if len(l) > 1]} for n, v in sorted(tot.items(), key=lambda x: -x[1])]
stateCountries = {s: [[c, round(v)] for c, v in sorted(o.items(), key=lambda x: -x[1]) if v > 3] for s, o in per.items()}
# ---- 2. land inside the official outline that another country administers (as Natural Earth shows it)
st2 = .04; X0, X1, Y0, Y1 = 72, 81, 32, 37.3; nx2, ny2 = round((X1 - X0) / st2), round((Y1 - Y0) / st2)
claimG = {'Pakistan': np.zeros((ny2, nx2)), 'China': np.zeros((ny2, nx2))}; claimA = {'Pakistan': 0.0, 'China': 0.0}
for y in range(ny2):
    for x in range(nx2):
        lo, la = X0 + (x + .5) * st2, Y1 - (y + .5) * st2
        if not look(OR, lo, la): continue
        c = cname(lo, la)
        if c in claimG: claimG[c][y, x] = 1; claimA[c] += (st2 * 111.32) ** 2 * math.cos(math.radians(la))
# ---- 3. islands
AN = next(s for s in T['states'] if 'Andaman' in s['n']); g = AN['geometry'] if 'geometry' in AN else AN['g']
anP = [p for pg in (g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]) for r in pg for p in r]
def xyz(P): P = np.radians(np.array(P)); return np.c_[np.cos(P[:, 1]) * np.cos(P[:, 0]), np.cos(P[:, 1]) * np.sin(P[:, 0]), np.sin(P[:, 1])]
def ptsOf(n):
    g = next(c['g'] for c in C if c['n'] == n); return [p for pg in (g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]) for r in pg for p in r]
def nearest(A, B):
    t = cKDTree(xyz(B)); d, i = t.query(xyz(A)); j = int(np.argmin(d)); a, b = A[j], B[i[j]]; return {'km': round(hav(a, b)), 'a': r3([a])[0], 'b': r3([b])[0]}
og = T['outline']; polys = [pg for g2 in og for pg in (g2['coordinates'] if g2['type'] == 'MultiPolygon' else [g2['coordinates']])]
mainland = max(polys, key=lambda pg: len(pg[0]))[0]
islands = {n: nearest(anP, ptsOf(n)) for n in ['Myanmar', 'Indonesia', 'Thailand']}; islands['mainland'] = nearest(anP, mainland)
# ---- 4. approximate EEZ: sea within 370.4 km of India's coast and nearer India than any other country's land
others = [p for n in ['Pakistan', 'Sri Lanka', 'Maldives', 'Bangladesh', 'Myanmar', 'Indonesia', 'Thailand', 'Br. Indian Ocean Ter.'] if n in names for p in ptsOf(n)]
TI, TO = cKDTree(xyz(coastPts)), cKDTree(xyz(others))
es = .05; E0, E1, F0, F1 = 60, 100, -2, 26; ex, ey = round((E1 - E0) / es), round((F1 - F0) / es)
LO, LA = np.meshgrid(E0 + (np.arange(ex) + .5) * es, F1 - (np.arange(ey) + .5) * es)
pts = np.c_[LO.ravel(), LA.ravel()]; dI = TI.query(xyz(pts))[0] * R; dO = TO.query(xyz(pts))[0] * R
xi = ((pts[:, 0] - LO0) / S).astype(int); yi = ((LA1 - pts[:, 1]) / S).astype(int); ok = (xi >= 0) & (xi < WX) & (yi >= 0) & (yi < HY)
land = np.zeros(len(pts), bool); land[ok] = (CR[yi[ok], xi[ok]] > 0) | (OR[yi[ok], xi[ok]] > 0)
E = ((~land) & (dI <= 370.4) & (dI < dO)).reshape(ey, ex).astype(float)
eezA = float((E * (es * 111.32) ** 2 * np.cos(np.radians(LA))).sum())
json.dump({'neighbours': neighbours, 'coastKm': round(coast), 'stateCountries': stateCountries,
  'claimGrid': {c: {'x0': X0, 'y1': Y1, 's': st2, 'w': nx2, 'h': ny2, 'v': claimG[c].astype(int).ravel().tolist(), 'km2': round(claimA[c] / 1000) * 1000} for c in claimG},
  'islands': islands, 'eezGrid': {'x0': E0, 'y1': F1, 's': es, 'w': ex, 'h': ey, 'v': E.astype(int).ravel().tolist(), 'km2': round(eezA / 1000) * 1000}}, open('build/facts2.raw.json', 'w'))
print(', '.join(f"{n['n']} {n['km']}" for n in neighbours), '| coast', round(coast)); print(json.dumps(stateCountries)); print('claim', {c: round(v) for c, v in claimA.items()}); print(json.dumps(islands)); print('eez', round(eezA))
# ---- islands again with the finer Natural Earth 1:10m land the map draws (it has the small islands 1:50m lacks)
D = json.load(open('data/india.json'))
outside = [r for r in D['land'] if not look(OR, *r[len(r) // 2])]
def ringsIn(f): return [p for r in outside if f(r[0]) for p in r]
fine = {'Myanmar': ringsIn(lambda p: cname(*p) == 'Myanmar' or (93 < p[0] < 94.2 and 13.5 < p[1] < 14.6)),
        'Indonesia': ringsIn(lambda p: p[1] < 6.4 and p[0] > 94.5), 'Thailand': ringsIn(lambda p: p[0] > 97.4 and 6 < p[1] < 11)}
isl = {n: nearest(anP, P) for n, P in fine.items() if P}; isl['mainland'] = islands['mainland']
print('fine islands', json.dumps(isl))
raw = json.load(open('build/facts2.raw.json')); raw['islands'] = isl; json.dump(raw, open('build/facts2.raw.json', 'w'))

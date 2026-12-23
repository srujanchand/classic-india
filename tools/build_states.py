# Sharp state and district maps for the shader, plus towns, district names and de facto lines.
# states.png    R = state id (1..36, 0 = outside India), G = distance to the nearest state or country border,
#               B = distance to India's outer border (coast included). Distances in km x 8, capped at 255 (~32 km).
# districts.png R,G = district id (16 bit), B = distance to the nearest district border (km x 8).
# extra.json    towns, districts (name, state, lon, lat, km2), de facto lines inside India's official outline.
import json, os, numpy as np, cv2, shapefile
from scipy.spatial import cKDTree
from scipy import ndimage as ndi

SRC = 'sources'; OUT = os.environ.get('OUT', 'data')
W, R, LON0, LAT1 = 397, 12, 66.0, 38.0; SPAN = W / R
UP = 6; S = W * UP; PPD = R * UP                        # 2382 px, 72 px per degree (~1.5 km)
KX = np.cos(np.radians(22)); KM = 111.0; DMAX = 255 / 8  # km
LON = LON0 + (np.arange(S) + .5) / PPD; LAT = LAT1 - (np.arange(S) + .5) / PPD

def px(r): return np.array([[(x - LON0) * PPD * 16, (LAT1 - y) * PPD * 16] for x, y in r], np.int32)
def fill(img, rings, v): cv2.fillPoly(img, [px(r) for r in rings], int(v), lineType=cv2.LINE_8, shift=4)
def rings_of(geom):
    c = geom['coordinates']
    for p in ([c] if geom['type'] == 'Polygon' else c):
        for r in p: yield r
def shp_rings(s):
    parts = list(s.parts) + [len(s.points)]
    return [s.points[a:b] for a, b in zip(parts[:-1], parts[1:]) if b - a >= 4]

# India's official outline (Survey of India)
soi = json.load(open(f'{SRC}/india-soi.geojson')); outer = [r for f in soi['features'] for r in rings_of(f['geometry']) if len(r) >= 4]
inside = np.zeros((S, S), np.uint8)
for r in outer: m = np.zeros((S, S), np.uint8); fill(m, [r], 1); inside ^= m   # even-odd, like the app
inside = inside.astype(bool)
deep = ndi.binary_erosion(inside, iterations=1)           # ~1.5 km in from the outline

def label(rings_by_id, n):
    L = np.zeros((S, S), np.uint16)
    for k, rs in rings_by_id: fill(L, rs, k)
    L[~inside] = 0
    gap = inside & (L == 0)                                # outline areas no polygon covers: nearest label
    if gap.any(): _, (iy, ix) = ndi.distance_transform_edt(L == 0, return_indices=True); L[gap] = L[iy[gap], ix[gap]]
    return L

def internal(rings):                                       # border segments inside the outline (not the coast)
    out = []
    for r in rings:
        a = np.array(r, float); m = (a[:-1] + a[1:]) / 2
        ix = np.clip(((m[:, 0] - LON0) * PPD).astype(int), 0, S - 1); iy = np.clip(((LAT1 - m[:, 1]) * PPD).astype(int), 0, S - 1)
        keep = deep[iy, ix]
        for j in np.nonzero(keep)[0]: out.append((a[j], a[j + 1]))
    return out

def dense(segs, step=.0015):                              # points every ~170 m along the lines, in world units
    pts = []
    for p, q in segs:
        n = max(1, int(np.hypot((q[0] - p[0]) * KX, q[1] - p[1]) / step)); t = np.linspace(0, 1, n + 1)[:, None]
        pts.append(p + (q - p) * t)
    P = np.concatenate(pts); P[:, 0] *= KX; return P

def ring_segs(rings): return [(np.array(r[j], float), np.array(r[j + 1], float)) for r in rings for j in range(len(r) - 1)]

GX, GY = np.meshgrid(LON * KX, LAT)
GRID = np.column_stack([GX.ravel(), GY.ravel()])
def distance(P):
    d, _ = cKDTree(P).query(GRID, distance_upper_bound=DMAX / KM * 1.02, workers=-1)
    d = np.where(np.isfinite(d), d * KM, DMAX); return np.minimum(d, DMAX).reshape(S, S)
q = lambda d: np.clip(np.round(d * 8), 0, 255).astype(np.uint8)

# ---- states
sr = shapefile.Reader(f'{SRC}/Admin2'); names = [r[0] for r in sr.records()]; srings = [shp_rings(s) for s in sr.shapes()]
ST = label([(k + 1, rs) for k, rs in enumerate(srings)], len(names))
P_out = dense(ring_segs(outer)); P_int = dense(internal([r for rs in srings for r in rs]))
d_out = distance(P_out); d_int = distance(P_int); d_any = np.minimum(d_out, d_int)
img = np.dstack([q(d_out), q(d_any), ST.astype(np.uint8), np.full((S, S), 255, np.uint8)])   # BGRA for cv2
cv2.imwrite(f'{OUT}/states.png', img, [cv2.IMWRITE_PNG_COMPRESSION, 9])
print('states.png', os.path.getsize(f'{OUT}/states.png') // 1024, 'KB', 'ids', np.unique(ST).size - 1)

# ---- districts (Census 2011 boundaries, DataMeet)
dr = shapefile.Reader(f'{SRC}/dm/2011_Dist'); drec = dr.records(); drings = [shp_rings(s) for s in dr.shapes()]
DT = label([(k + 1, rs) for k, rs in enumerate(drings)], len(drec))
P_d = np.concatenate([dense(internal([r for rs in drings for r in rs])), P_out, P_int])
d_d = distance(P_d)
dimg = np.dstack([q(d_d), (DT >> 8).astype(np.uint8), (DT & 255).astype(np.uint8), np.full((S, S), 255, np.uint8)])
cv2.imwrite(f'{OUT}/districts.png', dimg, [cv2.IMWRITE_PNG_COMPRESSION, 9])
print('districts.png', os.path.getsize(f'{OUT}/districts.png') // 1024, 'KB')
cellkm2 = (KM / PPD) ** 2 * np.cos(np.radians(LAT))[:, None]
dists = []
idx = ndi.find_objects(DT.astype(np.int32))
for k, rec in enumerate(drec):
    sl = idx[k] if k < len(idx) else None
    if sl is None: dists.append([rec[0], 0, 0, 0, 0]); continue
    m = DT[sl] == k + 1; ys, xs = np.nonzero(m); st = np.bincount(ST[sl][m]).argmax()
    area = float((cellkm2[sl[0]] * m).sum())
    # label point: the inside pixel furthest from the edge
    dd = ndi.distance_transform_edt(np.pad(m, 1))[1:-1, 1:-1]; y, x = np.unravel_index(dd.argmax(), dd.shape)
    dists.append([rec[0].strip(), int(st), round(float(LON[sl[1].start + x]), 3), round(float(LAT[sl[0].start + y]), 3), int(area)])
print('districts', len(dists), 'empty', sum(1 for d in dists if not d[1]))

# ---- label points for states (furthest-inside pixel) and towns
spts = []
for k in range(len(names)):
    m = ST == k + 1
    if not m.any(): spts.append(None); continue
    dd = ndi.distance_transform_edt(np.pad(m, 1))[1:-1, 1:-1]; y, x = np.unravel_index(dd.argmax(), dd.shape)
    spts.append([round(float(LON[x]), 3), round(float(LAT[y]), 3)])
g = json.load(open(f'{SRC}/ne/ne_10m_populated_places_simple.geojson')); towns = []
for f in g['features']:
    p = f['properties']
    if p.get('adm0name') != 'India': continue
    lo, la = p['longitude'], p['latitude']; x, y = int((lo - LON0) * PPD), int((LAT1 - la) * PPD)
    if not (0 <= x < S and 0 <= y < S) or not ST[y, x]: continue
    cap = 2 if p['featurecla'] == 'Admin-0 capital' else 1 if p['featurecla'] == 'Admin-1 capital' else 0
    towns.append([p['name'], round(lo, 3), round(la, 3), int(p['pop_max']), cap, int(ST[y, x])])
REN = {'Simla': 'Shimla', 'Jullundur': 'Jalandhar', 'Dehra Dun': 'Dehradun', 'Allahabad': 'Prayagraj', 'Gurgaon': 'Gurugram', 'Sholapur': 'Solapur', 'Raurkela': 'Rourkela', 'Vishakhapatnam': 'Visakhapatnam', 'Nasik': 'Nashik', 'Haora': 'Howrah', 'Baramula': 'Baramulla', 'Faizabad': 'Ayodhya', 'Barddhaman': 'Bardhaman', 'Alipur Duar': 'Alipurduar', 'Rajapalaiyam': 'Rajapalayam'}
for t in towns: t[0] = REN.get(t[0], t[0])
towns.sort(key=lambda t: -t[3]); print('towns', len(towns))

# ---- de facto lines that run inside India's official outline (Natural Earth, "please verify" in the source)
lines = []
for fn in ['ne_10m_admin_0_boundary_lines_land']:
    for f in json.load(open(f'{SRC}/ne/{fn}.geojson'))['features']:
        p = f['properties']; side = {p.get('ADM0_LEFT') or p.get('adm0_left'), p.get('ADM0_RIGHT') or p.get('adm0_right')}
        if not ({'India', 'Siachen Glacier'} & side): continue
        nm = 'Line of Actual Control' if 'China' in side else 'Line of Control' if ('Pakistan' in side or 'Siachen Glacier' in side) else None
        if not nm: continue
        gm = f['geometry']; parts = [gm['coordinates']] if gm['type'] == 'LineString' else gm['coordinates']
        for part in parts:
            run = []
            for lo, la in part:
                x, y = int((lo - LON0) * PPD), int((LAT1 - la) * PPD)
                ok = 0 <= x < S and 0 <= y < S and inside[y, x] and d_out[y, x] > 4
                if ok: run.append([round(lo, 4), round(la, 4)])
                elif len(run) > 1: lines.append([nm, run]); run = []
                else: run = []
            if len(run) > 1: lines.append([nm, run])
print('de facto lines', len(lines), sum(len(l[1]) for l in lines), 'points')
json.dump(dict(towns=towns, districts=dists, statePts=spts, rasterUp=UP), open(f'{OUT}/extra.json', 'w'), separators=(',', ':'))
print('extra.json', os.path.getsize(f'{OUT}/extra.json') // 1024, 'KB')
# de facto lines for the vector file (tools/build_vectors.sh turns these and the shapes into TopoJSON)
json.dump({'type': 'FeatureCollection', 'features': [{'type': 'Feature', 'properties': {'n': n}, 'geometry': {'type': 'LineString', 'coordinates': p}} for n, p in lines]}, open('build/vec/defacto.json', 'w'))
# shapes for the vector file, with ids that match the sharp maps (record order)
def shp2gj(path, props):
    r = shapefile.Reader(path)
    return {'type': 'FeatureCollection', 'features': [{'type': 'Feature', 'properties': props(k, rec), 'geometry': s.__geo_interface__} for k, (s, rec) in enumerate(zip(r.shapes(), r.records()))]}
os.makedirs('build/vec', exist_ok=True)
json.dump(shp2gj(f'{SRC}/Admin2', lambda k, rec: {'id': k + 1, 'n': rec[0]}), open('build/vec/states.json', 'w'))
json.dump(shp2gj(f'{SRC}/dm/2011_Dist', lambda k, rec: {'id': k + 1, 'n': dists[k][0], 'st': dists[k][1]}), open('build/vec/districts.json', 'w'))
json.dump({'type': 'FeatureCollection', 'features': [{'type': 'Feature', 'properties': {'n': 'India'}, 'geometry': f['geometry']} for f in soi['features']]}, open('build/vec/outline.json', 'w'))

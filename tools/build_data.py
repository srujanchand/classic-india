"""Builds data/india.json for India in 3D.

Default source: pvlib's packaged 1/12-degree altitude grid (Mapzen terrain tiles), which stores heights in 28 m steps up to ~6,550 m.
Optional sharper source: set DEM_TIF=/path/to/srtm_or_copernicus.tif (any CRS) and optionally RES=cells-per-degree (default 12);
the grid is then resampled from that GeoTIFF with full precision and no ceiling.

Run:  python3 -I tools/build_data.py                      (default data)
      DEM_TIF=india_srtm90.tif RES=24 python3 -I tools/build_data.py
"""
import math, json, os, heapq, base64, numpy as np, h5py, cv2, shapefile
OUT = os.environ.get('OUT', 'data/india.json'); SRC = 'sources'
LON0, LON1, LAT0, LAT1 = 66.0, 99.0, 5.0, 38.0
R = int(os.environ.get('RES', 12))
lons = LON0 + np.arange(int((LON1 - LON0) * R) + 1) / R; lats = LAT1 - np.arange(int((LAT1 - LAT0) * R) + 1) / R
W, H = len(lons), len(lats); N = W * H

# ---------------- second, independent grid: ETOPO1 smoothed to 10' (has real seafloor, no ceiling)
f = h5py.File('sources/etopo10.nc'); elon = f['longitude'][:]; elat = f['latitude'][:]; etopo = f['topography'][:].astype(np.float32)
def etopo_at(la, lo):  # bilinear, la/lo 2-D arrays
    fx = (lo - elon[0]) / (elon[1] - elon[0]); fy = (la - elat[0]) / (elat[1] - elat[0])
    x0 = np.floor(fx).astype(int); y0 = np.floor(fy).astype(int); tx = fx - x0; ty = fy - y0
    g = lambda y, x: etopo[y, x]
    return (g(y0, x0) * (1 - tx) + g(y0, x0 + 1) * tx) * (1 - ty) + (g(y0 + 1, x0) * (1 - tx) + g(y0 + 1, x0 + 1) * tx) * ty
LA, LO = np.meshgrid(lats, lons, indexing='ij'); ET = etopo_at(LA, LO)

# ---------------- primary heights
STEP, CAP = None, None
if os.environ.get('DEM_TIF'):
    import rasterio
    from rasterio.warp import reproject, Resampling
    dst = np.full((H, W), np.nan, np.float32)
    with rasterio.open(os.environ['DEM_TIF']) as s:
        tr = rasterio.transform.from_origin(LON0 - .5 / R, LAT1 + .5 / R, 1 / R, 1 / R)
        reproject(rasterio.band(s, 1), dst, dst_transform=tr, dst_crs='EPSG:4326', resampling=Resampling.average, dst_nodata=np.nan)
    ocean = np.isnan(dst) | ((dst <= 0) & (ET < 0)); elev = np.nan_to_num(dst, nan=0).astype(np.float32); capped = np.zeros((H, W), bool)
    source = f'GeoTIFF {os.path.basename(os.environ["DEM_TIF"])} averaged to 1/{R}°'
else:
    import pvlib
    from pvlib.location import _degrees_to_index as di
    assert R == 12, 'pvlib grid is fixed at 1/12 degree'
    A = h5py.File(os.path.join(os.path.dirname(pvlib.__file__), 'data', 'Altitude.h5'))['Altitude'][:]
    raw = A[np.ix_([di(a, 'latitude') for a in lats], [di(o, 'longitude') for o in lons])]
    ocean = raw == 255; elev = raw.astype(np.float32) * 28 - 450; STEP = 28
    capped = (raw >= 250) & ~ocean; CAP = 250 * 28 - 450  # highest value the source format can hold
    source = 'pvlib altitude grid (Mapzen terrain tiles), 1/12°'
elev[ocean] = 0
depth = np.where(ocean, np.clip(-ET, 5, 6500), 0).astype(np.float32)

# ---------------- India + states (all rings kept: islands included)
def rings(geom):
    c = geom['coordinates']
    for p in ([c] if geom['type'] == 'Polygon' else c):
        for r in p: yield r
g = json.load(open(f'{SRC}/india-soi.geojson')); SS = 8
big = np.zeros((H * SS, W * SS), np.uint8)
cv2.fillPoly(big, [np.array([[(x - LON0) * R * SS, (LAT1 - y) * R * SS] for x, y in r], np.int32) for f in g['features'] for r in rings(f['geometry'])], 1)
india = cv2.resize(big.astype(np.float32), (W, H), interpolation=cv2.INTER_AREA) > .4
sr = shapefile.Reader(f'{SRC}/Admin2'); names = []; st = np.zeros((H * 4, W * 4), np.uint8)
for i, (s, rec) in enumerate(zip(sr.shapes(), sr.records())):
    names.append(rec[0]); parts = list(s.parts) + [len(s.points)]
    for a, b in zip(parts[:-1], parts[1:]): cv2.fillPoly(st, [np.array([[(x - LON0) * R * 4, (LAT1 - y) * R * 4] for x, y in s.points[a:b]], np.int32)], i + 1)
state = cv2.resize(st, (W, H), interpolation=cv2.INTER_NEAREST); state[~india] = 0
def simp(r, eps):
    a = np.array(r, np.float32).reshape(-1, 1, 2)
    if len(r) > 12: a = cv2.approxPolyDP(a, eps, True)
    return [[round(float(x), 4), round(float(y), 4)] for x, y in a.reshape(-1, 2)]
border = [simp(r, .005) for f in g['features'] for r in rings(f['geometry']) if len(r) >= 4]
slines = []
for s in sr.shapes():
    parts = list(s.parts) + [len(s.points)]
    for a, b in zip(parts[:-1], parts[1:]):
        if b - a > 30: slines.append(simp(s.points[a:b], .01))


# ---------------- Natural Earth (via GitHub): mapped rivers, lakes, glaciers, cities
NE = 'sources/ne/'
def ne_feats(n): return json.load(open(NE + n + '.geojson'))['features']
def lines_of(g): return [g['coordinates']] if g['type'] == 'LineString' else g['coordinates']
def polys_of(g): return [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
inbox = lambda c: LON0 <= c[0] <= LON1 and LAT0 <= c[1] <= LAT1
FIX = {'Ganges': 'Ganga', 'Godävari': 'Godavari', 'Mahäna Nadï': 'Mahanadi', 'Ghäghara': 'Ghaghara', 'Penner': 'Pennar', 'Cauvery': 'Kaveri', 'Kolidam': 'Kollidam', 'Amu  Darya': 'Amu Darya', 'Yarlung': 'Yarlung Tsangpo', 'Dihang': 'Siang'}
ne_rivers = []
for f in ne_feats('ne_10m_rivers_lake_centerlines'):
    nm = f['properties'].get('name') or ''; nm = FIX.get(nm, nm); rk = int(f['properties']['scalerank'])
    for ln in lines_of(f['geometry']):
        pts = [c for c in ln if inbox(c)]
        if len(pts) >= 2: ne_rivers.append((nm, rk, pts))
ne_lakes = [r for f in ne_feats('ne_10m_lakes') for poly in polys_of(f['geometry']) for r in poly[:1] if any(inbox(c) for c in r)]
# land outline for the whole region (keeps low deltas such as the Sundarbans and Khulna above water in the display)
def clipbox(r): return any(LON0 - 1 <= c[0] <= LON1 + 1 and LAT0 - 1 <= c[1] <= LAT1 + 1 for c in r)
ne_land = [r for f in ne_feats('ne_10m_land') for poly in polys_of(f['geometry']) for r in poly[:1] if clipbox(r)]
ne_glac = [r for f in ne_feats('ne_10m_glaciated_areas') for poly in polys_of(f['geometry']) for r in poly[:1] if any(inbox(c) for c in r)]
SKIP = {'Amaravati', 'Haora'}
ne_cities = sorted([(f['properties']['name'], round(f['properties']['longitude'], 3), round(f['properties']['latitude'], 3), int(f['properties']['pop_max']))
    for f in ne_feats('ne_10m_populated_places_simple') if f['properties'].get('adm0_a3') == 'IND' and f['properties']['pop_max'] >= 1_000_000 and f['properties']['name'] not in SKIP], key=lambda t: -t[3])
print('NE rivers', len(ne_rivers), 'lakes', len(ne_lakes), 'glaciers', len(ne_glac), 'cities', len(ne_cities))

N8 = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]
def priority_flood(z, seeds, rng=None):
    """Fill depressions from seed cells. Returns fill level, receiver index, pop order."""
    fill = np.full((H, W), np.inf, np.float32); seen = np.zeros((H, W), bool); rec = np.full(N, -1, np.int64); pq = []; order = []
    ys, xs = np.nonzero(seeds)
    for y, x in zip(ys, xs): fill[y, x] = z[y, x]; seen[y, x] = True; heapq.heappush(pq, (z[y, x], rng.random() if rng else 0, y, x))
    while pq:
        lv, _, y, x = heapq.heappop(pq); order.append(y * W + x)
        for dy, dx in N8:
            yy, xx = y + dy, x + dx
            if 0 <= yy < H and 0 <= xx < W and not seen[yy, xx]:
                seen[yy, xx] = True; fill[yy, xx] = max(z[yy, xx], lv); rec[yy * W + xx] = y * W + x
                heapq.heappush(pq, (fill[yy, xx], rng.random() if rng else 0, yy, xx))
    return fill, rec, order

edges = np.zeros((H, W), bool); edges[0, :] = edges[-1, :] = edges[:, 0] = edges[:, -1] = True
# ---- sea flooding from the RAW heights (no smoothing, no carved channels): honest spill levels
zf = elev.copy(); zf[ocean] = -1e3
flood, _, _ = priority_flood(zf, ocean | edges); flood[ocean] = -1e3

# ---- closed basins (land that drains to no sea): depressions at least one data step deep and > ~2,500 km²
zraw = elev.copy(); zraw[ocean] = -1e3
fraw, _, _ = priority_flood(zraw, ocean | edges)
DEPMIN = float(os.environ.get('DEPMIN', 3)) * (STEP or 28); dep = ((fraw - zraw) >= DEPMIN - 1) & ~ocean
nlab, lab, stats_, _ = cv2.connectedComponentsWithStats(dep.astype(np.uint8), connectivity=8)
sink = np.zeros((H, W), bool)
for k in range(1, nlab):
    m = lab == k; dmax = (fraw - zraw)[m].max()
    if stats_[k, cv2.CC_STAT_AREA] >= int(os.environ.get('MINA', 12)) and dmax <= float(os.environ.get('DEPMAX', 400)) and zraw[m].mean() > 3000:
        sink |= m; yy, xx = np.nonzero(m); print(f'  closed basin at {lats[yy].mean():.1f}N {lons[xx].mean():.1f}E cells {m.sum()} max depth {(fraw - zraw)[m].max():.0f}')
print('closed-basin cells', int(sink.sum()), 'in India', int((sink & india).sum()))

# ---- drainage routing on a lightly smoothed surface with known gorges carved in
rng = np.random.default_rng(7); ez = cv2.GaussianBlur(elev, (0, 0), 1.2); ez[ocean] = -30
BURN = {'Godavari': [(19.0, 79.2), (18.8, 79.9), (17.95, 80.95), (17.25, 81.65), (17.0, 81.8), (16.75, 82.1), (16.55, 82.35)], 'Tungabhadra': [(14.2, 75.7), (15.35, 76.4), (15.6, 77.3), (15.95, 78.2)],
        'Pennar': [(13.9, 77.6), (14.6, 77.9), (14.9, 78.3), (14.5, 78.8), (14.45, 79.5), (14.44, 79.98), (14.58, 80.18)],
        'Krishna': [(17.0, 74.6), (16.33, 75.88), (16.2, 77.4), (15.95, 78.2), (16.08, 78.87), (16.57, 79.31), (16.70, 80.1), (16.52, 80.62), (16.0, 81.0), (15.75, 81.15)]}
for pts in BURN.values():
    for (a1, o1), (a2, o2) in zip(pts[:-1], pts[1:]):
        for t in np.linspace(0, 1, int(max(abs(a2 - a1), abs(o2 - o1)) * R * 3) + 2):
            yy = int(round((LAT1 - (a1 + (a2 - a1) * t)) * R)); xx = int(round((o1 + (o2 - o1) * t - LON0) * R))
            if not ocean[yy, xx]: ez[yy, xx] = min(ez[yy, xx], -5)
rv = np.zeros((H, W), np.uint8)
for nm, rk, pts in ne_rivers:
    if rk <= int(os.environ.get('RIVRANK', 9)):
        cv2.polylines(rv, [np.array([[(x - LON0) * R, (LAT1 - y) * R] for x, y in pts], np.int32)], False, 1, 1)
rv = (rv > 0) & ~ocean & ~sink; ez[rv] -= float(os.environ.get('BURN', 40)); print('burned river cells', int(rv.sum()))
ez[sink] = np.minimum(ez[sink], cv2.GaussianBlur(elev, (0, 0), 1.2)[sink])
fill, rec, order = priority_flood(ez, ocean | edges | sink, rng)
acc = np.ones(N, np.float32)
for i in reversed(order):
    if rec[i] >= 0: acc[rec[i]] += acc[i]
acc = acc.reshape(H, W); acc[ocean] = 0
dy = 111320 / R; dx = dy * np.cos(np.radians(lats))[:, None]
gy, gx = np.gradient(elev, axis=(0, 1)); slope = np.degrees(np.arctan(np.hypot(gx / dx, gy / dy)))
dcode = np.full(N, 255, np.uint8)
for i in range(N):
    r = rec[i]
    if r >= 0: dcode[i] = N8.index((r // W - i // W, r % W - i % W))
outlet = np.arange(N)
for i in order:
    if rec[i] >= 0: outlet[i] = outlet[rec[i]]
sinkf = sink.ravel()
RIV = [('Ganga–Brahmaputra–Meghna', 25.3, 83.0), ('Indus', 31.5, 76.0), ('Godavari', 17.6, 81.0), ('Krishna', 16.3, 75.8), ('Mahanadi', 21.0, 83.6), ('Narmada', 22.7, 77.7),
       ('Kaveri', 11.2, 77.9), ('Tapi', 21.1, 75.6), ('Pennar', 14.5, 78.8), ('Brahmani', 21.6, 85.0), ('Mahi', 23.0, 73.9), ('Sabarmati', 23.4, 72.7), ('Subarnarekha', 22.8, 86.2),
       ('Luni', 25.9, 72.6), ('Vaigai', 9.9, 78.1), ('Barak', 24.8, 92.8)]
cm2 = (111.32 / R) ** 2 * .9
names_b = []; bid = np.zeros(N, np.uint8); taken = {}
for n, la, lo in RIV:
    c = int(round((LAT1 - la) * R)) * W + int(round((lo - LON0) * R)); o = outlet[c]
    if sinkf[o]: print('!! sample point drains inland:', n); continue
    if os.environ.get('DIAG'): print('  outlet', n, round(float(lats[o // W]), 2), round(float(lons[o % W]), 2))
    if o in taken: print('merged', n, 'into', names_b[taken[o] - 1]); names_b[taken[o] - 1] += '–' + n if n == 'Brahmani' else ''; continue
    names_b.append(n); taken[o] = len(names_b); bid[outlet == o] = len(names_b)
INLAND = len(names_b) + 1; names_b.append('No outlet to the sea'); bid[sinkf[outlet]] = INLAND
ia = india.ravel() & ~ocean.ravel()
if os.environ.get('DIAG'):
    for k in (1, 2):
        m = (bid == k) & ia; c = np.bincount(state.ravel()[m], minlength=40)
        print(names_b[k-1], 'by state:', sorted([(names[i-1], int(c[i]*cm2)) for i in range(1, 40) if c[i] > 0], key=lambda t: -t[1])[:8])
for k, n in enumerate(names_b): print(f'basin {n:28s} {(bid[ia] == k + 1).sum() / ia.sum() * 100:5.1f}%')
print('other', round(float((bid[ia] == 0).sum()) / ia.sum() * 100, 1), '%')

# ---- named seas for every ocean cell
oreg = np.zeros((H, W), np.uint8)
for y in range(H):
    for x in range(W):
        if not ocean[y, x]: continue
        la, lo = lats[y], lons[x]
        if la < 5.6: r = 5
        elif 78.0 <= lo <= 80.3 and 8.3 <= la <= 10.4: r = 4
        elif lo > 93.1 and 6 < la < 17: r = 3
        elif (la >= 21.5 and lo < 80) or (la < 21.5 and lo < 77.6): r = 1
        else: r = 2
        oreg[y, x] = r
SEAS = ['', 'Arabian Sea', 'Bay of Bengal', 'Andaman Sea', 'Gulf of Mannar & Palk Strait', 'Indian Ocean']

# ---- which sea each cell's rain finally reaches (6 = no outlet, 7 = leaves the map), and distance to the nearest sea
of = oreg.ravel(); dsea = np.where(ocean.ravel()[outlet], of[outlet], 7).astype(np.uint8); dsea[sinkf[outlet]] = 6; dsea[ocean.ravel()] = 0
kmx = 111.32 / R * np.cos(np.radians(22)); kmy = 111.32 / R
dist_km = cv2.distanceTransform((~ocean).astype(np.uint8), cv2.DIST_L2, 5) * (kmx + kmy) / 2
far = np.where(india & ~ocean, dist_km, 0); fy_, fx_ = np.unravel_index(np.argmax(far), far.shape)
print('farthest point from the sea in India', round(float(far.max())), 'km at', round(float(lats[fy_]), 2), round(float(lons[fx_]), 2))

# ---- hidden valleys: low, gentle land walled in on all sides by much higher ground
rays = []
for a_ in np.linspace(0, 2 * np.pi, 16, endpoint=False):
    m_ = np.full((H, W), -1e9, np.float32)
    for s_ in range(1, 9):
        oy, ox = int(round(-np.sin(a_) * s_)), int(round(np.cos(a_) * s_)); m_ = np.maximum(m_, np.roll(np.roll(elev, oy, 0), ox, 1))
    rays.append(m_)
walls = np.sort(np.stack(rays), axis=0)[2]   # walled in except for up to two gaps (the river's way out)
vdepth = walls - elev
vm = india & ~ocean & (vdepth > 900) & (elev > 250) & (slope < 6) & ~sink
nl, lab_, st_, _ = cv2.connectedComponentsWithStats(vm.astype(np.uint8), connectivity=8)
places = [(f['properties']['name'], f['properties']['longitude'], f['properties']['latitude']) for f in ne_feats('ne_10m_populated_places_simple') if f['properties'].get('adm0_a3') == 'IND']
valleys = []
for k in range(1, nl):
    if st_[k, cv2.CC_STAT_AREA] < 3: continue
    yy, xx = np.nonzero(lab_ == k); lo_c, la_c = float(lons[xx].mean()), float(lats[yy].mean())
    near = min(places, key=lambda p_: (p_[1] - lo_c) ** 2 + (p_[2] - la_c) ** 2); dkm = math.hypot((near[1] - lo_c) * 103, (near[2] - la_c) * 111)
    valleys.append(dict(lon=round(lo_c, 3), lat=round(la_c, 3), e=int(elev[yy, xx].mean()), wall=int(walls[yy, xx].mean()), km2=int(len(yy) * cm2), near=near[0] if dkm < 60 else None, state=names[int(np.bincount(state[yy, xx]).argmax()) - 1] if np.bincount(state[yy, xx]).argmax() > 0 else None))
valleys.sort(key=lambda v: -v['km2']); keep = []
for v in valleys:
    if all(math.hypot(v['lon'] - u['lon'], v['lat'] - u['lat']) > 1.2 for u in keep): keep.append(v)
valleys = keep[:8]
for v in valleys: print('  valley', v)


# ---- baked ambient occlusion (at 15x stretch)
ez15 = elev * 15; cm = 111320 / R; ao_acc = np.zeros((H, W), np.float32)
for a in np.linspace(0, 2 * np.pi, 16, endpoint=False):
    mx = np.zeros((H, W), np.float32)
    for s_ in range(1, 25):
        oy, ox = int(round(-np.sin(a) * s_)), int(round(np.cos(a) * s_))
        mx = np.maximum(mx, (np.roll(np.roll(ez15, oy, 0), ox, 1) - ez15) / (cm * np.hypot(oy, ox)))
    ao_acc += np.sin(np.arctan(np.maximum(mx, 0)))
ao = np.clip((1 - ao_acc / 16) * 255, 0, 255).astype(np.uint8)
coast = np.clip(cv2.distanceTransform(ocean.astype(np.uint8), cv2.DIST_L2, 5) * 4, 0, 255).astype(np.uint8)

# ---- display heights: remove the 28 m staircase without inventing relief. Smooth, then keep every value inside its own step (±14 m).
# The source often repeats one value over 2x2 cells (true detail ~18 km), which shows as square patches. In flat and rolling land
# (local relief under ~600 m) smooth those blocks away; in mountains keep the data almost as is so peaks and ridges keep their height.
disp = elev.copy()
if STEP:
    lo_, hi_ = elev - STEP / 2, elev + STEP / 2
    for _ in range(12):
        disp = np.clip(cv2.GaussianBlur(disp, (0, 0), 1.0), lo_, hi_); disp[ocean] = 0
    k5 = np.ones((5, 5), np.uint8); relief = cv2.dilate(elev, k5) - cv2.erode(elev, k5)
    soft = cv2.GaussianBlur(np.where(ocean, 0, elev).astype(np.float32), (0, 0), 1.25)
    wgt = np.clip(1 - relief / 600, 0, 1); disp = np.where(ocean, 0, wgt * soft + (1 - wgt) * disp).astype(np.float32)
    print('display smoothing: mean change', float(np.abs(disp - elev)[~ocean].mean()), 'max', float(np.abs(disp - elev)[~ocean].max()))
b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
u16 = lambda a: np.clip(np.round(a + 500), 0, 65535).astype(np.uint16)
flags = ocean.astype(np.uint8) | (india.astype(np.uint8) << 1) | (capped.astype(np.uint8) << 2) | (sink.astype(np.uint8) << 3)
meta = dict(source=source, step=STEP, cap=CAP, cell_km=round(111.32 / R, 2), seafloor='ETOPO1 (ice surface) smoothed to 10 arc-minutes, via fatiando-data', built='2026-12-14')
def sl(pts, eps=.01):
    a = cv2.approxPolyDP(np.array(pts, np.float32).reshape(-1, 1, 2), eps, False).reshape(-1, 2) if len(pts) > 3 else np.array(pts, np.float32)
    return [[round(float(x), 3), round(float(y), 3)] for x, y in a]
rivers_out = [dict(n=nm, r=rk, p=sl(pts)) for nm, rk, pts in ne_rivers]
lakes_out = [sl(r, .008) for r in ne_lakes if len(r) >= 4]; glac_out = [sl(r, .01) for r in ne_glac if len(r) >= 4]
land_out = [sl([[min(max(c[0], LON0 - .5), LON1 + .5), min(max(c[1], LAT0 - .5), LAT1 + .5)] for c in r], .006) for r in ne_land if len(r) >= 4]; print('land rings', len(land_out), sum(len(r) for r in land_out))
json.dump(dict(version=3, name='India', meta=meta, W=W, H=H, lon0=LON0, lat1=LAT1, res=R, names=names, seas=SEAS,
               elev=b64(u16(elev)), elevd=b64(u16(disp)), flood=b64(u16(np.clip(flood, -500, 6000))), depth=b64(np.clip(depth, 0, 65535).astype(np.uint16)),
               acc=b64(np.clip(np.log2(np.maximum(acc, 1)) * 12, 0, 255).astype(np.uint8)), slope=b64(np.clip(slope * 10, 0, 255).astype(np.uint8)),
               state=b64(state), flags=b64(flags), dir=b64(dcode), basin=b64(bid), basins=names_b, ao=b64(ao), coast=b64(coast), oreg=b64(oreg),
               rivers=rivers_out, lakes=lakes_out, glaciers=glac_out, land=land_out, cities=ne_cities, dsea=b64(dsea), dist=b64(np.clip(np.round(dist_km), 0, 65535).astype(np.uint16)), valleys=valleys), open(OUT, 'w'), separators=(',', ':'))
print(W, H, 'max land', elev[~ocean].max(), 'cap', CAP, 'capped cells in India', int((capped & india).sum()), 'border rings', len(border), 'state rings', len(slines),
      'MB', round(os.path.getsize(OUT) / 1e6, 2), 'max depth', depth.max())


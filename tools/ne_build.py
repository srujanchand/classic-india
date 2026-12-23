# Natural Earth 10m (public domain) -> one compact file of roads, railways, built-up areas, lakes and airports around India
import json, sys
B = (66.0, 99.5, 5.0, 38.5)
inb = lambda c: B[0] <= c[0] <= B[1] and B[2] <= c[1] <= B[3]
def rdp(pts, eps):
    if len(pts) < 3: return pts
    a, b = pts[0], pts[-1]
    dx, dy = b[0]-a[0], b[1]-a[1]; L = (dx*dx+dy*dy) ** .5 or 1e-12
    dmax, idx = 0, 0
    for i in range(1, len(pts)-1):
        p = pts[i]; d = abs(dy*p[0] - dx*p[1] + b[0]*a[1] - b[1]*a[0]) / L
        if d > dmax: dmax, idx = d, i
    if dmax > eps: return rdp(pts[:idx+1], eps)[:-1] + rdp(pts[idx:], eps)
    return [a, b]
R = lambda pts, eps: [[round(x, 3), round(y, 3)] for x, y in rdp([tuple(p[:2]) for p in pts], eps)]
def RR(ring, eps):
    # a closed ring: split at the point farthest from the start, simplify both halves
    pts = [tuple(p[:2]) for p in ring]
    k = max(range(len(pts)), key=lambda i: (pts[i][0]-pts[0][0])**2 + (pts[i][1]-pts[0][1])**2)
    out = rdp(pts[:k+1], eps)[:-1] + rdp(pts[k:], eps)
    return [[round(x, 3), round(y, 3)] for x, y in out]
def lines(g):
    return [g['coordinates']] if g['type'] == 'LineString' else g['coordinates'] if g['type'] == 'MultiLineString' else []
def polys(g):
    return [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'] if g['type'] == 'MultiPolygon' else []
src = sys.argv[1]; out = {}
d = json.load(open(src + '/ne_10m_roads.geojson'))
out['roads'] = []
for f in d['features']:
    p = f['properties']
    for l in lines(f['geometry']):
        if any(inb(c) for c in l):
            s = R(l, 0.004)
            if len(s) >= 2: out['roads'].append([p['scalerank'], p.get('expressway') or 0, s])
d = json.load(open(src + '/ne_10m_railroads.geojson'))
out['rail'] = []
for f in d['features']:
    for l in lines(f['geometry']):
        if any(inb(c) for c in l):
            s = R(l, 0.004)
            if len(s) >= 2: out['rail'].append([f['properties']['scalerank'], s])
d = json.load(open(src + '/ne_10m_urban_areas.geojson'))
out['urban'] = []
for f in d['features']:
    for pg in polys(f['geometry']):
        if any(inb(c) for c in pg[0]):
            rings = [RR(r, 0.002) for r in pg]
            rings = [r for r in rings if len(r) >= 4]
            if rings: out['urban'].append([f['properties']['scalerank'], round(f['properties'].get('area_sqkm') or 0), rings])
d = json.load(open(src + '/ne_10m_lakes.geojson'))
out['lakes'] = []
for f in d['features']:
    p = f['properties']
    for pg in polys(f['geometry']):
        if any(inb(c) for c in pg[0]):
            rings = [RR(r, 0.002) for r in pg]
            rings = [r for r in rings if len(r) >= 4]
            if rings: out['lakes'].append([p.get('name_en') or p.get('name') or '', p['scalerank'], p['featurecla'], rings])
d = json.load(open(src + '/ne_10m_airports.geojson'))
out['airports'] = []
for f in d['features']:
    c = f['geometry']['coordinates']
    if inb(c):
        p = f['properties']
        out['airports'].append([p.get('name_en') or p['name'], p.get('iata_code') or '', round(c[0], 3), round(c[1], 3), p['type'], p['scalerank']])
out['source'] = 'Natural Earth 10m (public domain): roads, railroads, urban areas, lakes, airports; clipped to 66-99.5E 5-38.5N, simplified'
json.dump(out, open(sys.argv[2], 'w'), separators=(',', ':'))
print({k: len(v) for k, v in out.items() if isinstance(v, list)})

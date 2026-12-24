"""Builds everything in data/farm/ for the "My farm" page: every district of India.

Usage: python3 -I farm_build.py <crop csv> <rain csv> <map.topo.json> <data/districts.topo.json> <out dir>

  crop csv       India Data Portal, "Crop Wise Area Production Yield" (Directorate of Economics and Statistics), 1997-98 to 2022-23
  rain csv       India Data Portal, "Daily Rainfall Data - District Level" (India-WRIS), 2009 to 2024
  map.topo.json  districts from datta07/INDIAN-SHAPEFILES (MIT), joined by farm_shapes.py and simplified with mapshaper (see tools/README.md)

What it takes care of
  * "Total" rows are often part sums, so seasons are added up here instead.
  * Rice is milled rice: turned into paddy at 67%.
  * Cotton is lint in bales of 170 kg, and jute is in bales of 180 kg, although the file says tonnes. Cotton becomes seed cotton at 34%.
  * Districts made in 2021 and 2022 have a year or two of figures, so they are added back into the district they came from (MERGE).
  * Districts split since the map of 2011 keep a long record together: the whole old district is added up (its "group").
  * Whole-state slips are listed in SLIPS. A single district's figure far outside its own series is dropped too.
"""
import csv, json, os, statistics as S, sys
from collections import Counter, defaultdict as DD
from shapely.geometry import Polygon
from shapely.ops import unary_union

CROP, RAIN, MAP, OLD, OUT = sys.argv[1:6]
os.makedirs(OUT, exist_ok=True)
ACRE = 2.47105; Y0, Y1 = 1997, 2022; YS = range(Y0, Y1 + 1)
MON, DRY = ['Kharif', 'Autumn', 'Winter'], ['Rabi', 'Summer']
# id: name in the file, seasons to add up, tonnes in the file -> quintals a farmer sells
CROPS = {
    'paddyK': ('Rice', MON + ['Whole Year'], 10 / .67), 'paddyR': ('Rice', DRY, 10 / .67), 'wheat': ('Wheat', None, 10),
    'maizeK': ('Maize', ['Kharif', 'Autumn', 'Whole Year'], 10), 'maizeR': ('Maize', DRY + ['Winter'], 10),
    'bajra': ('Bajra', None, 10), 'jowar': ('Jowar', None, 10), 'ragi': ('Ragi', None, 10), 'barley': ('Barley', None, 10),
    'tur': ('Arhar/Tur', None, 10), 'gram': ('Gram', None, 10), 'moong': ('Moong(Green Gram)', None, 10), 'urad': ('Urad', None, 10), 'masoor': ('Masoor', None, 10),
    'soy': ('Soyabean', None, 10), 'groundnut': ('Groundnut', None, 10), 'mustard': ('Rapeseed &Mustard', None, 10), 'sesame': ('Sesamum', None, 10),
    'castor': ('Castor Seed', None, 10), 'sunflower': ('Sunflower', None, 10), 'guar': ('Guar Seed', None, 10),
    'cotton': ('Cotton(Lint)', None, 1.7 / .34), 'jute': ('Jute', None, 1.8), 'cane': ('Sugarcane', None, 10),
    'potato': ('Potato', None, 10), 'onion': ('Onion', None, 10), 'chilli': ('Dry Chillies', None, 10), 'turmeric': ('Turmeric', None, 10), 'banana': ('Banana', None, 10), 'tapioca': ('Tapioca', None, 10),
}
IDS = list(CROPS)
MERGE = {743: 521, 744: 520, 745: 520, 746: 505, 747: 505, 748: 523, 749: 510, 750: 506, 751: 506, 752: 503, 753: 504, 754: 502, 755: 511,  # Andhra Pradesh, April 2022
         759: 388, 760: 384, 761: 388, 762: 379, 763: 386, 738: 528, 758: 244, 764: 244, 736: 249, 765: 249, 757: 246, 737: 42, 741: 225, 742: 228}
SLIPS = {('Gujarat', 'cotton', 2021), ('Andhra Pradesh', 'cotton', 2019), ('Madhya Pradesh', 'moong', 2021), ('Odisha', 'paddyR', 2012), ('Uttarakhand', 'potato', 2014), ('Andhra Pradesh', 'banana', 2017),
         ('Jammu and Kashmir', 'wheat', 1998), ('Gujarat', 'cane', 2012), ('Haryana', 'cane', 2010), ('Haryana', 'cane', 2011)} | {('Madhya Pradesh', 'cotton', y) for y in (1997, 1998, 2007, 2008, 2009)}
MIXED = {('Madhya Pradesh', 'cane'), ('Chhattisgarh', 'cane')}  # the unit changes from year to year, so the whole record is left out
JUTE = {'West Bengal', 'Assam', 'Bihar'}  # elsewhere bales and tonnes are mixed
STATE = {'The Dadra And Nagar Haveli And Daman And Diu': 'Dadra and Nagar Haveli and Daman and Diu', 'Jammu And Kashmir': 'Jammu and Kashmir', 'Andaman And Nicobar Islands': 'Andaman and Nicobar'}
NAME = {'Ntr': 'NTR', 'Y.S.R. Kadapa': 'YSR Kadapa', 'Jagitial': 'Jagtial', 'Jangoan': 'Jangaon', 'Jayashankar Bhupalapally': 'Jayashankar Bhupalpally', 'Ranga Reddy': 'Rangareddy', 'Kheri': 'Lakhimpur Kheri', 'Manendragarh-Chirmiri-Bharatpur(M C B)': 'Manendragarh-Chirmiri-Bharatpur', 'Mohla-Manpur-Ambagarh Chouki': 'Mohla-Manpur-Ambagarh Chowki'}
num = lambda s: int(float(s))
tidy = lambda n: NAME.get(n, n.replace(' And ', ' and ').strip())

# ---- figures
name, state = {}, {}
ha, qt = DD(float), DD(float)          # (district, crop, year)
sea = DD(Counter)                      # (state, crop) -> hectares by part of the year
field = DD(float)                      # (state, group, year) -> hectares
look = DD(list)
for c, (n, s, q) in CROPS.items(): look[n].append((c, s, q))
GROUP = lambda r: 'paddy' if r['crop_name'] == 'Rice' else 'wheat' if r['crop_name'] == 'Wheat' else 'coarse' if r['crop_type'] == 'Cereals' else 'pulses' if r['crop_type'] == 'Pulses' or r['crop_name'] == 'Khesari' else 'fibre' if r['crop_name'] in ('Cotton(Lint)', 'Jute', 'Mesta') else 'oil' if r['crop_type'] == 'Oilseeds' and r['crop_name'] != 'Coconut' else 'other'
GR = ['paddy', 'wheat', 'coarse', 'pulses', 'oil', 'fibre', 'other']
for r in csv.DictReader(open(CROP, encoding='utf-8-sig')):
    c0, y, st = num(r['district_code']), int(r['year'][:4]), STATE.get(r['state_name'], r['state_name'])
    name[c0], state[c0] = tidy(r['district_name']), st
    if r['season'] == 'Total': continue
    c1, a, p = MERGE.get(c0, c0), float(r['area'] or 0), float(r['production'] or 0)
    field[(st, GROUP(r), y)] += a
    for c, seas, q in look.get(r['crop_name'], []):
        if seas and r['season'] not in seas or (st, c, y) in SLIPS or (st, c) in MIXED or c == 'potato' and y < 1999 or c == 'jute' and st not in JUTE: continue
        ha[(c1, c, y)] += a; qt[(c1, c, y)] += p * q
        if y >= 2018: sea[(st, c)]['y' if r['season'] == 'Whole Year' else 'k' if r['season'] in ('Kharif', 'Autumn') or c == 'paddyK' else 'r'] += a
# land by kind of crop, for the fields chart: a jump or a hole that lasts one year is a slip, so it takes the average of the years beside it
mended = []
for s in {k[0] for k in field}:
    for g in GR:
        F = {y: field[(s, g, y)] for y in range(1998, Y1 + 1)}
        for y in F:
            near = [F[z] for z in (y - 2, y - 1, y + 1, y + 2) if z in F]; side = [F[z] for z in (y - 1, y + 1) if z in F]
            all_ = S.median([sum(field[(s, h, z)] for h in GR) for z in F])
            if abs(F[y] - S.mean(side)) > .035 * all_ and (F[y] > 1.35 * max(near) or F[y] < .6 * min(near)):
                field[(s, g, y)] = S.mean(side); mended.append((s, g, y, round(F[y] / 1e3), round(S.mean(side) / 1e3)))
print('mended', len(mended), [m for m in mended if max(m[3:]) > 100])
codes = sorted({c for c, *_ in ha}, key=lambda c: (state[c], name.get(c, '')))
assert not [c for c in codes if c in MERGE]

# ---- shapes: who touches whom, and which old district each one came from
def polys(T):
    tr, arcs = T['transform'], []
    for a in T['arcs']:
        x = y = 0; o = []
        for p in a: x += p[0]; y += p[1]; o.append((x * tr['scale'][0] + tr['translate'][0], y * tr['scale'][1] + tr['translate'][1]))
        arcs.append(o)
    def ring(r):
        o = []
        for i in r: a = arcs[i] if i >= 0 else arcs[~i][::-1]; o += a if not o else a[1:]
        return o
    for g in next(iter(T['objects'].values()))['geometries']:
        P = [g['arcs']] if g['type'] == 'Polygon' else g.get('arcs') or []
        yield g['properties'], unary_union([Polygon(ring(p[0]), [ring(h) for h in p[1:]]).buffer(0) for p in P if len(ring(p[0])) > 3]), {i if i >= 0 else ~i for p in P for r in p for i in r}
M = {p['c']: (g, a) for p, g, a in polys(json.load(open(MAP)))}
print('no shape:', [(c, name[c]) for c in codes if c not in M])
own = DD(set)
for c, (_, a) in M.items():
    for i in a: own[i].add(c)
near = DD(Counter)
for i, cs in own.items():
    for a in cs:
        for b in cs:
            if a != b: near[a][b] += 1
from shapely.strtree import STRtree
olds = [(p['n'], g) for p, g, _ in polys(json.load(open(OLD)))]
tree = STRtree([g for _, g in olds])
par = {}
for c in codes:
    g = M[c][0]; par[c] = max(tree.query(g), key=lambda i: g.intersection(olds[i][1]).area, default=-1)
members = DD(list)
for c in codes: members[par[c]].append(c)

# ---- series, with slips taken out
med = lambda v: S.median(v) if v else 0
dropped = []
for c in codes:
    for k in IDS:
        Y = {y: qt[(c, k, y)] / ha[(c, k, y)] / ACRE for y in YS if ha.get((c, k, y), 0) >= 40 and qt[(c, k, y)] > 0}
        m = med(list(Y.values()))
        for y, v in Y.items():
            w = [Y[z] for z in range(y - 4, y + 5) if z != y and z in Y]
            if len(w) >= 3 and (v > 2.8 * max(w) or v < .1 * med(w)): dropped.append((name[c], k, y, round(v, 1), round(m, 1))); ha.pop((c, k, y)); qt.pop((c, k, y))
def ser(cs, k):
    A = [sum(ha.get((c, k, y), 0) for c in cs) for y in YS]; Q = [sum(qt.get((c, k, y), 0) for c in cs) for y in YS]
    return A, [q / a / ACRE if a >= 40 and q > 0 else None for a, q in zip(A, Q)]
r1 = lambda v: None if v is None else round(v, 1) if v < 100 else round(v)
ix = {c: i for i, c in enumerate(codes)}
sts = sorted({state[c] for c in codes})
def summary(cs, floor):
    out = []
    for j, k in enumerate(IDS):
        A, Y = ser(cs, k); L = [v for v in Y[-5:] if v]
        now, was = S.mean(A[-3:]) * ACRE, S.mean(A[-6:-3]) * ACRE
        if len(L) >= 3 and now >= floor: out += [j, r1(med(L)), r1(min(L)), r1(max(L)), max(1, round(now / 100)), 1 if now > 1.15 * was else -1 if now < .85 * was else 0]
    return out
sums = [summary([c], 1000) for c in codes]
sst = [summary([c for c in codes if state[c] == s], 3000) for s in sts]
for k in IDS:
    o = {}
    for c in codes:
        A, Y = ser([c], k)
        if sum(v is not None for v in Y) >= 3: o[ix[c]] = [[round(a * ACRE / 100) for a in A], [r1(v) for v in Y]]
    json.dump(o, open(f'{OUT}/crop-{k}.json', 'w'), separators=(',', ':'))

# ---- rain by month, 2009 to 2023
mm, days, rs = DD(float), Counter(), {}
for r in csv.DictReader(open(RAIN, encoding='utf-8-sig')):
    y = int(r['date'][:4])
    if y < 2024 and r['actual'] != '': c = num(r['district_code']); mm[(c, y, int(r['date'][5:7]))] += float(r['actual']); days[(c, y)] += 1
wet = {c for c in {k[0] for k in days} if all(days[(c, y)] >= 330 for y in range(2009, 2024))}
src = {}
for c in codes:
    if c in wet: src[c] = c
    else:
        m = [d for d in members[par[c]] if d in wet]
        if m: src[c] = max(m, key=lambda d: M[d][0].area)
print('no rain:', [name[c] for c in codes if c not in src])
for i, s in enumerate(sts):
    o = {ix[c]: [round(mm[(c, y, m)]) for y in range(2009, 2024) for m in range(1, 13)] for c in {src[d] for d in codes if state[d] == s and d in src}}
    json.dump(o, open(f'{OUT}/rain-{i}.json', 'w'), separators=(',', ':'))

groups = [p for p in members if len(members[p]) > 1]; gi = {p: i for i, p in enumerate(groups)}
def season(s, k):
    q = sea[(s, k)]; t = sum(q.values())
    return 'y' if k in ('cane', 'banana', 'tapioca', 'turmeric') else 'k' if k == 'paddyK' else 'r' if k == 'paddyR' else next((x for x in 'kr' if t and q[x] / t >= .6), 'y')
json.dump({
    'y': [Y0, Y1], 'ry': [2009, 2023], 'crops': IDS,
    'st': [{'n': s, 'k': ''.join(season(s, k) for k in IDS), 's': v} for s, v in zip(sts, sst)], 'all': summary(codes, 0),
    # code, name, state, old district (-1: never split), district whose rain is used (-1: none), neighbours
    'd': [[c, name[c], sts.index(state[c]), gi.get(par[c], -1), ix[src[c]] if c in src else -1, [ix[b] for b, _ in near[c].most_common() if b in ix]] for c in codes],
    's': sums, 'g': [olds[p][0] for p in groups], 'new': sorted([name[a], ix[b]] for a, b in MERGE.items() if a in name),
    'gr': GR, 'f': [[[round(field[(s, g, y)] * ACRE / 1e4) for y in YS] for g in GR] for s in sts],  # ten thousand acres
}, open(f'{OUT}/index.json', 'w'), separators=(',', ':'), ensure_ascii=False)
T = json.load(open(MAP))
for g in T['objects']['d']['geometries']: c = g['properties']['c']; g['properties'] = {'i': ix.get(c, -1), 's': g['properties']['s']}
json.dump(T, open(f'{OUT}/map.topo.json', 'w'), separators=(',', ':'))

# ---- a look at what came out
print(len(codes), 'districts', len(groups), 'groups', 'dropped', len(dropped), Counter(k for _, k, *_ in dropped).most_common(8))
print('fields, all India, crore acres by year', [round(sum(field[(s, g, y)] for s in sts for g in GR) * ACRE / 1e7, 1) for y in YS])
for s in sts:
    cs = [c for c in codes if state[c] == s]
    for k in IDS:
        A, Y = ser(cs, k)
        for i, v in enumerate(Y):
            w = [Y[j] for j in range(max(0, i - 3), min(len(Y), i + 4)) if j != i and Y[j]]
            if v and len(w) >= 3 and A[i] > 20000 and (v > 2.2 * med(w) or v < .42 * med(w)): print('  look', s, k, Y0 + i, round(v, 2), 'usual', round(med(w), 2), round(A[i]))

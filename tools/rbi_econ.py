# Pull the state-wise tables (5, 6, 9, 10, 7, 8) out of the RBI Handbook 2025-26 text.
# Usage: python3 -I rbi_econ.py pages.json out.json
import json, re, sys

P = json.load(open(sys.argv[1]))
COLS = [
    ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu & Kashmir', 'Jharkhand'],
    ['Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan'],
    ['Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman & Nicobar', 'Chandigarh', 'Delhi', 'Puducherry'],
]
UP = {n.upper(): n for g in COLS for n in g}
YR = re.compile(r'^(\d{4})-(\d{2})\s+(.*)$')


def num(s):
    s = s.strip()
    if s in ('-', '.', '..', '–', '—', 'NA'):
        return None
    return float(s.replace(',', ''))


def wide(title_no):
    """state x year table on three pages; keep the base 2011-12 block only"""
    out = {}
    pages = [i for i, t in enumerate(P) if re.search(rf'TABLE\s*{title_no}\s*:', t)]
    assert len(pages) == 3, (title_no, pages)
    for k, i in enumerate(pages):
        t = P[i]
        ms = list(re.finditer(r'\(Base(?: Year)?\s*:\s*2011-12\)', t))
        assert ms, (title_no, i)
        blk = t[ms[-1].start():]
        for line in blk.split('\n')[1:]:
            m = YR.match(line.strip())
            if not m:
                continue
            vals = m.group(3).split()
            cols = COLS[k] + (['India'] if k == 2 and len(vals) == 12 else [])  # per-person tables end with all-India NNI per person
            assert len(vals) == len(cols), (title_no, i + 1, line)
            y = int(m.group(1)) + 1  # financial year ending, e.g. 2024-25 -> 2025
            for st, v in zip(cols, vals):
                out.setdefault(st, {})[y] = num(v)
    return out


SECT = ['agri', 'mining', 'manuf', 'power', 'constr', 'trade', 'transport', 'finance', 'realty', 'public', 'other', 'total']


def sectors(title_no):
    out = {}
    pages = [i for i, t in enumerate(P) if re.search(rf'TABLE\s*{title_no}\s*:', t)]
    assert len(pages) == 8, (title_no, pages)
    for k, i in enumerate(pages):
        part = SECT[:6] if k % 2 == 0 else SECT[6:]
        st = None
        for line in P[i].split('\n'):
            s = line.strip()
            if s in UP:
                st = UP[s]
                continue
            m = YR.match(s)
            if m and st:
                vals = m.group(3).split()
                assert len(vals) == 6, (title_no, i + 1, s)
                y = int(m.group(1)) + 1
                row = out.setdefault(st, {}).setdefault(y, {})
                for key, v in zip(part, vals):
                    row[key] = num(v)
    return out


data = {
    'source': 'RBI Handbook of Statistics on the Indian Economy 2025-26, Tables 5-10 (source: National Statistics Office). Net State Domestic Product, base 2011-12; years are financial years, keyed by the year they end.',
    'nsdp': wide(5),        # Rs crore, current prices
    'nsdpReal': wide(6),    # Rs crore, constant 2011-12 prices
    'pc': wide(9),          # Rs per person, current
    'pcReal': wide(10),     # Rs per person, constant
    'mix': sectors(7),      # Rs crore by activity, current prices
}

# checks: every state present, sector parts add up to the total
for k in ('nsdp', 'nsdpReal', 'pc', 'pcReal'):
    assert len(data[k]) == (34 if k.startswith('pc') else 33), (k, len(data[k]))
bad = 0
for st, ys in data['mix'].items():
    for y, r in ys.items():
        if r.get('total') is None or any(r.get(s) is None for s in SECT[:-1]):
            continue
        s = sum(r[x] for x in SECT[:-1])
        if abs(s - r['total']) > max(5, r['total'] * 0.002):
            bad += 1
            print('sum mismatch', st, y, s, r['total'])
print('mix states', len(data['mix']), 'mismatches', bad)
json.dump(data, open(sys.argv[2], 'w'), separators=(',', ':'))

# Adds Indian sea ports to data/infra.json: Natural Earth 10m ports (public domain) inside India,
# renamed to current names, plus a few major ports Natural Earth lacks (locations approximate).
import json, sys
src, dst = sys.argv[1], sys.argv[2]
d = json.load(open(src)); inf = json.load(open(dst))
skip = {'Galle','Mongla','Lhokseumawe','Bassein','Phuket','Trincomalee','Colombo','Chittagong','Yangon','Karachi'}
ren = {'Bombay':'Mumbai','Madras':'Chennai','Calcutta':'Kolkata','Cochin':'Kochi','Alleppey':'Alappuzha','Tuticorin':'Thoothukudi','Mangalore':'Mangaluru','Pondicherry':'Puducherry','Jawaharlal Nehru Port':'JNPT (Nhava Sheva)','Kandla':'Kandla (Deendayal)'}
major = {'Mumbai','JNPT (Nhava Sheva)','Chennai','Kolkata','Kochi','Thoothukudi','Mangaluru','Kandla (Deendayal)','Visakhapatnam','Port Blair'}
out = []
for f in d['features']:
    lo, la = f['geometry']['coordinates'][:2]; n = f['properties'].get('name')
    if not (66 <= lo <= 99.5 and 5 <= la <= 38.5) or n in skip: continue
    n = ren.get(n, n)
    out.append([n, round(lo, 3), round(la, 3), 1 if n in major else 0])
for n, lo, la in [('Paradip', 86.68, 20.26), ('Haldia', 88.06, 22.03), ('Kamarajar (Ennore)', 80.33, 13.26), ('Mormugao', 73.80, 15.41), ('Mundra', 69.70, 22.74), ('Hazira', 72.65, 21.10)]:
    out.append([n, lo, la, 1])
inf['ports'] = out
inf['source'] += '; ports from Natural Earth 10m plus six major ports placed by hand (approximate)'
json.dump(inf, open(dst, 'w'), separators=(',', ':'))
print(len(out), [p[0] for p in out])

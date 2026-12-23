"""Replace the Indian airports in data/infra.json with OurAirports (public domain): airports in India with scheduled
flights and an airport code. Airports outside India stay as drawn by Natural Earth.
usage: python3 -I airports.py airports.csv infra.json   (airports.csv from github.com/davidmegginson/ourairports-data)"""
import csv, json, sys
KIND = {'large_airport': ('major', 4), 'medium_airport': ('mid', 7), 'small_airport': ('small', 9)}
src, dst = sys.argv[1:3]
new = []
for r in csv.DictReader(open(src, encoding='utf-8')):
    if r['iso_country'] == 'IN' and r['scheduled_service'] == 'yes' and r['type'] in KIND and r['iata_code'].isalpha():
        k, rank = KIND[r['type']]
        new.append([' '.join(r['name'].split(' / ')[0].split()), r['iata_code'], round(float(r['longitude_deg']), 3), round(float(r['latitude_deg']), 3), k, rank])
j = json.load(open(dst, encoding='utf-8'))
ABROAD = {'LHE','PEW','CMB','ISB','CNX','LYP','KBL','HTN','KHI','LXA','MDL','MUX','HKT','UET','CGP','RJH','DAC','KTM','RGN'}
old = [a[:6] + [1] for a in j['airports'] if a[1] in ABROAD]  # 7th field: abroad, so it never counts as the nearest airport
j['airports'] = sorted(new, key=lambda a: a[5]) + old
j['source'] = j['source'].split('; Indian airports')[0] + '; Indian airports with scheduled flights from OurAirports (public domain)'
json.dump(j, open(dst, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(new), 'in India,', len(old), 'abroad')

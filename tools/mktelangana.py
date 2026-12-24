# builds data/telangana.json: the Godavari, the Krishna and the Nagarjuna Sagar reservoir (Natural Earth 1:10m, public domain) for the
# paper model; the Manjira and the Musi are drawn through the towns on their banks, because the 1:10m file does not have them
import json
b=(77.0,15.6,81.6,20.1); D='/home/claude/dl/nev/'
inb=lambda p:b[0]<=p[0]<=b[2] and b[1]<=p[1]<=b[3]
r3=lambda l:[[round(p[0],3),round(p[1],3)] for p in l]
out=[]
for x in json.load(open(D+'ne_10m_rivers_lake_centerlines.geojson'))['features']:
    g=x['geometry']; n=x['properties']['name']
    if not g or n not in('Godävari','Krishna'): continue
    for l in ([g['coordinates']] if g['type']=='LineString' else g['coordinates']):
        run=[]
        for p in l+[[0,0]]:
            if inb(p): run.append(p)
            else:
                if len(run)>1: out.append({'n':{'Godävari':'Godavari'}.get(n,n),'w':1.5,'p':r3(run)})
                run=[]
out+=[{'n':'Manjira','w':.9,'p':[[77.55,17.72],[77.93,17.75],[78.12,17.86],[78.25,17.98],[78.12,18.1],[77.94,18.18],[77.83,18.42],[77.8,18.62],[77.87,18.8]]},
      {'n':'Musi','w':.8,'p':[[77.92,17.32],[78.2,17.36],[78.47,17.37],[78.8,17.4],[79.1,17.36],[79.42,17.22],[79.62,17.02],[79.68,16.72]]}]
lk=[]
for l in json.load(open('data/infra.json'))['lakes']:
    if 'Nagarjuna' in l[0]: lk=[r3(r) for r in l[3]]
json.dump({'rivers':out,'glaciers':[],'lakes':lk},open('data/telangana.json','w'),separators=(',',':')); print(len(out),len(lk))

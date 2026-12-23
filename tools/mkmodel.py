# builds data/uttarakhand.json: glaciers and main rivers (Natural Earth 1:10m, public domain) for the paper model, plus three
# headstreams drawn through the towns on their banks, because the 1:10m file has only one of the Ganga's headstreams
import json
b=(77.45,28.6,81.15,31.6); D='/home/claude/dl/nev/'
inb=lambda p:b[0]<=p[0]<=b[2] and b[1]<=p[1]<=b[3]
r3=lambda l:[[round(p[0],3),round(p[1],3)] for p in l]
riv=[]
for x in json.load(open(D+'ne_10m_rivers_lake_centerlines.geojson'))['features']:
    g=x['geometry']; n=x['properties']['name']
    if not g or n not in('Yamuna','Ganges','Ghäghara'): continue
    for l in ([g['coordinates']] if g['type']=='LineString' else g['coordinates']):
        run=[]
        for p in l:
            if inb(p): run.append(p)
            elif run: riv.append([n,run]);run=[]
        if run: riv.append([n,run])
out=[{'n':{'Ganges':'Ganga','Yamuna':'Yamuna','Ghäghara':'Kali'}[n],'w':{'Ganges':1.5}.get(n,1.1),'p':r3(l)} for n,l in riv if len(l)>1]
out+=[
 {'n':'Bhagirathi','w':1.15,'p':[[79.08,30.926],[79.0,30.965],[78.94,30.995],[78.85,31.02],[78.74,31.038],[78.68,30.98],[78.62,30.87],[78.55,30.79],[78.44,30.727],[78.37,30.66],[78.33,30.575],[78.38,30.48],[78.48,30.378],[78.5,30.29],[78.57,30.21],[78.598,30.146]]},
 {'n':'Alaknanda','w':1.0,'p':[[79.44,30.8],[79.494,30.743],[79.52,30.67],[79.565,30.565]]},
 {'n':'Mandakini','w':.8,'p':[[79.067,30.735],[79.03,30.65],[79.06,30.56],[79.08,30.5],[79.03,30.4],[78.98,30.285]]}]
gl=[]
def polys(g):
    return [g['coordinates']] if g['type']=='Polygon' else g['coordinates']
for x in json.load(open(D+'ne_10m_glaciated_areas.geojson'))['features']:
    if not x['geometry']: continue
    for p in polys(x['geometry']):
        if p and p[0] and any(map(inb,p[0])): gl.append(r3(p[0]))
json.dump({'rivers':out,'glaciers':gl},open('data/uttarakhand.json','w'),separators=(',',':'))
print(len(out),len(gl))

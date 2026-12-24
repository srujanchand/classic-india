# one file of all districts, with code, name and state, for mapshaper
import json,glob,sys,os
SK={'GANGTOK':225,'EAST':225,'PAKYONG':225,'MANGAN':226,'NORTH':226,'NAMCHI':227,'SOUTH':227,'GYALSHING':228,'WEST':228,'SORENG':228}
out=[]
def rnd(c): return [rnd(x) for x in c] if isinstance(c[0],list) else [round(c[0],4),round(c[1],4)]
for f in sorted(glob.glob(sys.argv[1]+'/*.geojson')):
  if 'NEW' in f: continue
  st=os.path.basename(f).replace('_DISTRICTS.geojson','').replace('___',' & ').replace('_',' ')
  for x in json.load(open(f))['features']:
    p=x['properties']; n=p.get('dtname') or p.get('district'); c=p.get('Dist_LGD') or p.get('dist_lgd') or SK.get(str(n).upper())
    if c is None: c={'Muzaffarabad':9001,'Mirpur':9002}[n]
    out.append({'type':'Feature','properties':{'c':int(c),'n':n,'s':st},'geometry':{'type':x['geometry']['type'],'coordinates':rnd(x['geometry']['coordinates'])}})
json.dump({'type':'FeatureCollection','features':out},open(sys.argv[2],'w')); print(len(out),len({o['properties']['c'] for o in out}))

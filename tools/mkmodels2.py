# builds the rivers, lakes and ice of five paper models from Natural Earth 1:10m (public domain); rivers the file does not have are
# drawn by hand through the towns on their banks. Run from the project folder: python3 -I tools/mkmodels2.py <natural-earth-folder>/
import json,sys,math
D=sys.argv[1]
R=json.load(open(D+'ne_10m_rivers_lake_centerlines_scale_rank.geojson'))['features']
G=json.load(open(D+'ne_10m_glaciated_areas.geojson'))['features']
LK=json.load(open('data/infra.json'))['lakes']
r3=lambda l:[[round(p[0],3),round(p[1],3)] for p in l]
def thin(l,d=.012):
    o=[l[0]]
    for p in l[1:-1]:
        if math.hypot(p[0]-o[-1][0],p[1]-o[-1][1])>d: o.append(p)
    return o+[l[-1]]
M={
 'ladakh':dict(b=(72.4,32.2,80.4,37.2),w={'Indus':1.25},hand=[
  ['Zanskar',.8,[[76.86,33.46],[76.93,33.62],[77.08,33.8],[77.2,33.95],[77.27,34.08],[77.33,34.17]]],
  ['Shyok',1,[[77.75,35.3],[77.95,35.05],[78.12,34.75],[78.2,34.42],[78.1,34.15],[77.88,34.3],[77.62,34.55],[77.25,34.73],[76.9,34.83],[76.5,35.05],[76.15,35.2],[75.92,35.23]]],
  ['Nubra',.8,[[77.1,35.2],[77.32,35.02],[77.47,34.83],[77.58,34.66],[77.6,34.57]]],
  ['Suru',.75,[[76.35,33.88],[76.05,34.05],[75.97,34.3],[76.12,34.55],[76.2,34.7]]],
  ['Hanle',.6,[[78.97,32.72],[78.93,32.95],[78.82,33.15],[78.63,33.3]]]],glac=True,lakes=['Pangong Tso','Aksai Chin'],keepUnnamed=True),
 'jammukashmir':dict(b=(73.2,32.2,77.0,35.2),w={'Jhelum':1.15,'Chenab':1.15,'Ravi':.9},hand=[
  ['Lidder',.7,[[75.33,34.1],[75.32,34.01],[75.25,33.86],[75.15,33.75]]],
  ['Sind',.7,[[75.3,34.3],[75.05,34.27],[74.85,34.24],[74.68,34.2]]],
  ['Kishanganga',.75,[[75.1,34.62],[74.75,34.65],[74.4,34.72],[74.1,34.63],[73.85,34.5],[73.5,34.37]]],
  ['Tawi',.7,[[75.6,32.95],[75.3,32.98],[75.13,32.92],[74.95,32.78],[74.86,32.73],[74.7,32.6]]]]),
 'uttarpradesh':dict(b=(77,23.8,84.8,30.6),w={'Ganges':1.4,'Yamuna':1.15,'Ghäghara':1.1,'Son':.95,'Gandak':.8,'Chambal':.85,'Betwa':.75},hand=[
  ['Gomti',.8,[[79.95,28.6],[80.15,28.1],[80.45,27.6],[80.75,27.2],[80.95,26.86],[81.55,26.5],[82.1,26.22],[82.68,25.75],[83.17,25.5]]],
  ['Rapti',.75,[[81.95,27.85],[82.4,27.45],[82.95,27.05],[83.36,26.75],[83.68,26.28]]],
  ['Ramganga',.75,[[78.85,29.3],[78.78,28.84],[79.25,28.4],[79.65,27.75],[79.95,27.2]]]]),
 'westbengal':dict(b=(85.7,21.3,90,27.4),w={'Ganges':1.5,'Tista':1,'Brahmaputra':1.4},hand=[
  ['Hooghly',1.5,[[87.93,24.79],[88.05,24.45],[88.24,24.1],[88.17,23.75],[88.36,23.4],[88.4,22.95],[88.36,22.6],[88.2,22.38],[88.17,22.1],[88.08,21.9],[88.05,21.6]]],
  ['Damodar',.8,[[86.85,23.66],[87.3,23.5],[87.85,23.22],[87.98,22.85],[87.96,22.5],[88.09,22.3]]],
  ['Rupnarayan',.7,[[87.3,23.1],[87.7,22.7],[87.9,22.4],[88.05,22.21]]],
  ['Mahananda',.7,[[88.42,26.75],[88.15,26.3],[88.05,25.7],[88.14,25.02],[88.2,24.6]]],
  ['Jaldhaka',.7,[[88.95,26.98],[89.12,26.55],[89.4,26.1]]],['Torsa',.7,[[89.35,26.85],[89.42,26.35],[89.55,26.05]]],
  ['Matla',1.3,[[88.67,22.3],[88.68,22.0],[88.66,21.6]]],['Raimangal',1.2,[[88.95,22.4],[88.98,22.0],[89.02,21.65]]],['Saptamukhi',1,[[88.4,22.05],[88.36,21.6]]]]),
 'sevensisters':dict(b=(89.6,21.8,97.6,29.6),w={'Brahmaputra':2.1,'Dihang':1.35,'Yarlung':1.1,'Luhit':1.1,'Balak':.9,'Manas':.75},hand=[
  ['Subansiri',.9,[[93.6,28.4],[94.0,28.05],[94.25,27.55],[94.15,27.1],[93.95,26.9]]],
  ['Kameng',.8,[[92.6,27.75],[92.75,27.35],[92.95,27.05],[92.87,26.65]]],
  ['Dibang',.9,[[95.95,28.75],[95.75,28.3],[95.65,27.85]]],
  ['Dhansiri',.7,[[93.75,25.75],[93.85,26.2],[93.75,26.65]]],['Kopili',.7,[[92.75,25.6],[92.65,26.05],[92.35,26.25]]],
  ['Imphal',.65,[[93.95,25.05],[93.95,24.75],[93.9,24.45],[93.97,24.2]]],['Tlawng',.6,[[92.75,23.2],[92.68,23.75],[92.65,24.4],[92.75,24.78]]],
  ['Gumti',.6,[[91.85,23.6],[91.6,23.52],[91.3,23.5]]]]),
}
for k,m in M.items():
    b=m['b']; inb=lambda p:b[0]<=p[0]<=b[2] and b[1]<=p[1]<=b[3]
    riv=[]
    for x in R:
        g=x['geometry']; n=x['properties']['name']
        if not g or n not in m['w']: continue
        for l in ([g['coordinates']] if g['type']=='LineString' else g['coordinates']):
            run=[]
            for p in l+[[0,0]]:
                if inb(p): run.append(p)
                else:
                    if len(run)>1: riv.append({'n':n,'w':m['w'][n],'p':r3(thin(run))})
                    run=[]
    riv+=[{'n':n,'w':w,'p':p} for n,w,p in m['hand']]
    lakes=[r3(thin(r)) for l in LK if any(l[0].startswith(q) for q in m.get('lakes',[])) or (m.get('keepUnnamed') and l[0]=='' ) for r in l[3] if any(map(inb,r))]
    gl=[]
    if m.get('glac'):
        for x in G:
            if not x['geometry']: continue
            for p in ([x['geometry']['coordinates']] if x['geometry']['type']=='Polygon' else x['geometry']['coordinates']):
                if p and p[0] and sum(map(inb,p[0]))>len(p[0])*.6:
                    q=p[0]; a=abs(sum(q[i][0]*q[i+1][1]-q[i+1][0]*q[i][1] for i in range(len(q)-1)))/2
                    if a>.0025: gl.append(r3(thin(q,.02)))
    f=f'data/{k}.json'; json.dump({'rivers':riv,'glaciers':gl,'lakes':lakes},open(f,'w'),separators=(',',':'))
    print(k,len(riv),'lakes',len(lakes),'ice',len(gl),len(open(f).read())//1024,'KB')

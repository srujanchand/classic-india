# Census 2011 for this map: people and literacy from the Primary Census Abstract table, and homes (lighting, toilets, cooking
# fuel, tap water, phones) from the Houselisting table (district percentages). Matched to this map's 2011 districts and summed to
# today's states (percentages weighted by households). Writes data/census2011.json.
import csv, json
rows=list(csv.DictReader(open('sources/census/districts2011.csv'))); match=json.load(open('build/cmatch.json'))['match']
H={str(int(x['District Code'])):x for x in csv.DictReader(open('sources/census/hlpca2011.csv')) if x['Rural/Urban']=='Total'}
X=json.load(open('data/extra.json')); names=json.load(open('data/india.json'))['names']; d=X['districts']
P=['Population','Male','Female','Literate','Male_Literate','Female_Literate','Households']
f=lambda h,c: float(h[c] or 0)
PCT=[lambda h: f(h,'MSL_Electricty'), lambda h: f(h,'Latrine_premise'), lambda h: f(h,'Cooking_LPG_PNG'), lambda h: f(h,'DW_TFTS'), lambda h: f(h,'assets_TM_LO')+f(h,'assets_TM_MO')+f(h,'assets_TM_Both')]
dist={}; st={}; miss=0
for r in rows:
    k=match.get(r['District code']); h=H.get(r['District code']); base=[int(r[c]) for c in P]
    if h is None: miss+=1; pct=[None]*len(PCT)
    else: pct=[round(g(h),1) for g in PCT]
    sid=d[k][1] if k is not None and d[k][1] else (names.index('Delhi')+1 if 'DELHI' in r['State name'] else None)
    if k is not None and d[k][1]: dist[k+1]=base+pct
    s=st.setdefault(sid,{'n':[0]*len(P),'w':[0.0]*len(PCT),'ww':0})
    s['n']=[a+b for a,b in zip(s['n'],base)]
    if h is not None: s['w']=[a+b*base[6] for a,b in zip(s['w'],pct)]; s['ww']+=base[6]
states={k:v['n']+[round(x/v['ww'],1) for x in v['w']] for k,v in st.items()}
alln=[sum(v['n'][i] for v in st.values()) for i in range(len(P))]; ww=sum(v['ww'] for v in st.values()); allp=[round(sum(v['w'][i] for v in st.values())/ww,1) for i in range(len(PCT))]
out={'source':'Census of India 2011: Primary Census Abstract (people, literacy) and Houselisting tables (homes), district level, from the open india-districts-census-2011 and HLPCA tables',
     'fields':['pop','male','female','literate','litM','litF','hh','elec','toilet','lpg','tap','phone'],'districts':dist,'states':states,'india':alln+allp}
json.dump(out,open('data/census2011.json','w'),separators=(',',':'))
print('districts',len(dist),'missing housing',miss,'india',alln[0],allp)

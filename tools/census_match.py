import csv, json, re, unicodedata, sys
import os; os.makedirs('build', exist_ok=True)  # scratch files go in build/ (not committed)
rows=list(csv.DictReader(open('sources/census/districts2011.csv')))
P=sum(int(r['Population']) for r in rows); M=sum(int(r['Male']) for r in rows); F=sum(int(r['Female']) for r in rows); L=sum(int(r['Literate']) for r in rows)
print('rows',len(rows),'pop',P,'sex ratio',round(F/M*1000),'literate share',round(L/P*100,2))
X=json.load(open('data/extra.json')); names=json.load(open('data/india.json'))['names']
d=X['districts']
norm=lambda s: re.sub(r'[^a-z]','',unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower())
STATE={'ANDHRA PRADESH':['Andhra Pradesh','Telangana'],'JAMMU AND KASHMIR':['Jammu & Kashmir','Ladakh'],'NCT OF DELHI':['Delhi'],'ANDAMAN AND NICOBAR ISLANDS':['Andaman & Nicobar'],'DADRA AND NAGAR HAVELI':['Dadra and Nagar Haveli and Daman and Diu'],'DAMAN AND DIU':['Dadra and Nagar Haveli and Daman and Diu'],'ORISSA':['Odisha'],'PONDICHERRY':['Puducherry'],'UTTARANCHAL':['Uttarakhand']}
def states_of(s):
    if s.upper() in STATE: return STATE[s.upper()]
    t=s.title().replace(' And ',' & ').replace('Nct Of ','')
    for n in names:
        if norm(n)==norm(s) or norm(n)==norm(t): return [n]
    return [s]
by={}
for k,e in enumerate(d): by.setdefault(norm(e[0]),[]).append(k)
match={}; miss=[]
for r in rows:
    nm=norm(r['District name']); sts=states_of(r['State name'])
    cands=[k for k in by.get(nm,[]) if names[d[k][1]-1] in sts] if d else []
    if len(cands)==1: match[r['District code']]=cands[0]
    else: miss.append((r['District code'],r['District name'],r['State name'],[ (d[k][0],names[d[k][1]-1]) for k in by.get(nm,[])]))
print('matched',len(match),'missed',len(miss))
for m in miss[:80]: print(m)
json.dump({'match':match},open('build/cmatch.json','w'))
import difflib
def close(r):
    sts=states_of(r[2]); pool=[(k,e[0]) for k,e in enumerate(d) if names[e[1]-1] in sts and k not in match.values()]
    best=difflib.get_close_matches(norm(r[1]), [norm(n) for _,n in pool], n=1, cutoff=.5)
    return [p for p in pool if best and norm(p[1])==best[0]]
fix={'Saran':'Saran','North  District':'North','West District':'West','South District':'South','East District':'East','Central':'Central'}
for r in miss:
    c=close(r)
    if r[1]=='Central' and r[2]=='NCT OF DELHI': c=[(k,e[0]) for k,e in enumerate(d) if names[e[1]-1]=='Delhi' and norm(e[0])=='central']
    print(r[1],'|',r[2],'->',c)
    if len(c)==1: match[r[0]]=c[0][0]
print('now matched',len(match),'unmatched ours',[ (e[0],names[e[1]-1]) for k,e in enumerate(d) if k not in match.values()])
json.dump({'match':match},open('build/cmatch.json','w'))

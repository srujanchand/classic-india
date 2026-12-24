# Builds data/people.json: the figures about people and homes.
#   districts and states: National Family Health Survey, NFHS-5, 2019-21 (Ministry of Health and Family Welfare; IIPS), fact sheets as
#     tables from github.com/SaiSiddhardhaKalla/NFHS (districts) and github.com/pratapvardhan/NFHS-5 (states; districts as a check)
#   state populations: projected for 1 July 2026, Technical Group on Population Projections, National Commission on Population
# A district that has been split since these outlines were drawn takes the figure of the part that kept its name.
import csv, json, re, unicodedata, difflib, sys
S=sys.argv[1]; X=json.load(open('data/extra.json')); names=json.load(open('data/india.json'))['names']; D=X['districts']
FIELDS=['pop','elec','toilet','fuel','water','cover','lit','litM','school','sex','net']
IND={'elec':'households with electricity','toilet':'improved sanitation facility','fuel':'clean fuel for cooking','water':'improved drinking','cover':'health insurance','lit':'women who are literate','litM':'men who are literate','school':'women with 10 or more years','sex':'sex ratio of the total population','net':'women who have ever used the internet'}
norm=lambda s:re.sub(r'[^a-z]','',unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower())
def num(v):
    m=re.search(r'-?\d[\d,]*\.?\d*',str(v)); return float(m.group().replace(',','')) if m else None
def field(t):
    t=re.sub(r'\s+',' ',t.lower())
    for k,w in IND.items():
        if w in t and not (k=='litM' and 'women' in t): return k
SN={'andamannicobarislands':'Andaman & Nicobar','andamanandnicobar':'Andaman & Nicobar','andamannicobar':'Andaman & Nicobar','dadraandnagarhavelidamananddiu':'Dadra and Nagar Haveli and Daman and Diu','dadranagarhavelidamandiu':'Dadra and Nagar Haveli and Daman and Diu','dadranagarhaveli':'Dadra and Nagar Haveli and Daman and Diu','damandiu':'Dadra and Nagar Haveli and Daman and Diu','andamannicobarisland':'Andaman & Nicobar','andamanandnicobarisland':'Andaman & Nicobar','andamanandnicobarislands':'Andaman & Nicobar','nctofdelhi':'Delhi','nctdelhi':'Delhi','jammukashmir':'Jammu & Kashmir','jammuandkashmir':'Jammu & Kashmir','dadranagarhavelianddamandiu':'Dadra and Nagar Haveli and Daman and Diu','dadraandnagarhavelianddamananddiu':'Dadra and Nagar Haveli and Daman and Diu','maharastra':'Maharashtra','uttrakhand':'Uttarakhand','orissa':'Odisha','lakshdweep':'Lakshadweep'}
def sid(s):
    n=norm(s)
    for i,q in enumerate(names):
        if norm(q)==n or norm(q)==norm(s.replace('and','&')): return i+1
    return names.index(SN[n])+1 if n in SN else None
# ---- districts
A={}
for r in csv.DictReader(open(S+'/SaiSiddhardhaKalla_NFHS/India.csv',encoding='utf-8-sig')):
    k=field(r['Indicator'])
    if k and k!='litM' and k!='net': A.setdefault((r['State'],r['District']),{})[k]=num(r['NFHS 5'])
B={}
for r in csv.DictReader(open(S+'/pratapvardhan_NFHS-5/NFHS-5-Districts.csv',encoding='utf-8-sig')):
    k=field(r['Indicator'])
    if k and k!='litM' and k!='net': B.setdefault((sid(r['State']),norm(r['District'])),{})[k]=num(r['NFHS-5'])
bad={s for s,_ in A if not sid(s)}; print('districts read',len(A),'states not known',bad)
ok=diff=0
for (s,d),v in A.items():
    b=B.get((sid(s),norm(d)))
    if b:
        for k in v:
            if v[k] is not None and b.get(k) is not None:
                if abs(v[k]-b[k])<.11: ok+=1
                else: diff+=1; print('  differs',s,d,k,v[k],b[k])
print('checked against the second copy: same',ok,'different',diff)
by={}
for (s,d),v in A.items(): by.setdefault(sid(s),{})[norm(d)]=(d,v)
FIX=json.load(open(S+'/fix.json')) if len(sys.argv)>2 else {}
out={}; miss=[]
for i,e in enumerate(D):
    if not e or not e[1]: continue
    pool=by.get(e[1],{}); n=norm(e[0]); t=FIX.get(f'{names[e[1]-1]}|{e[0]}')
    if t and '+' in t:
        two=[pool[norm(q)][1] for q in t.split('+')]; hit=(t,{k:round(sum(q[k] for q in two)/len(two),1) for k in two[0]})
    else: hit=pool.get(norm(t)) if t else pool.get(n)
    if not hit:
        c=difflib.get_close_matches(n,list(pool),n=1,cutoff=.8)
        if c and not t: hit=pool[c[0]]; print('  close',names[e[1]-1],e[0],'->',hit[0])
    if hit: out[i+1]=hit[1]
    else: miss.append((names[e[1]-1],e[0],sorted(v[0] for k,v in pool.items())))
print('matched',len(out),'of',sum(1 for e in D if e and e[1]))
used={}
for m in miss: print('MISS',m[0],'|',m[1],'|',m[2] if m[0] not in used else ''); used[m[0]]=1
# ---- states and India (these carry men's figures and the internet too)
ST={}
for r in csv.DictReader(open(S+'/pratapvardhan_NFHS-5/NFHS-5-States.csv',encoding='utf-8-sig')):
    k=field(r['indicator'])
    if k: ST.setdefault('India' if r['state']=='India' else sid(r['state']),{})[k]=num(r['nfhs5_total'])
print('states not known',{r['state'] for r in csv.DictReader(open(S+'/pratapvardhan_NFHS-5/NFHS-5-States.csv',encoding='utf-8-sig')) if r['state']!='India' and not sid(r['state'])});print('states',len(ST),'unknown',[k for k in ST if not k])
POP={'Delhi':22674,'Haryana':31409,'Kerala':36239,'Himachal Pradesh':7588,'Punjab':31370,'Telangana':38665,'Goa':1601,'Uttarakhand':12028,'Chandigarh':1270,'Gujarat':74343,'Lakshadweep':70,'Tamil Nadu':77582,'Dadra and Nagar Haveli and Daman and Diu':1593,'Chhattisgarh':31311,'Andaman & Nicobar':406,'Maharashtra':129584,'Karnataka':69074,'West Bengal':100631,'Odisha':47221,'Puducherry':1771,'Andhra Pradesh':53740,'Jharkhand':41108,'Mizoram':1275,'Tripura':4268,'Madhya Pradesh':89965,'Uttar Pradesh':243466,'Rajasthan':83879,'Sikkim':709,'Bihar':132850,'Manipur':3318,'Arunachal Pradesh':1608,'Jammu & Kashmir':13927,'Ladakh':306,'Nagaland':2299,'Meghalaya':3447,'Assam':36815}
ALL=1429404 # the report's own India total; the states add up to 1,429,410 because each is rounded
assert set(POP)==set(names) and abs(sum(POP.values())-ALL)<20
g=lambda v:[v.get(k) for k in FIELDS]
for n,p in POP.items(): ST[names.index(n)+1]['pop']=p*1000
ST['India']['pop']=ALL*1000
for k,v in ST.items():
    q=[f for f in FIELDS if v.get(f) is None]
    if q: print('  no figure',k if k=='India' else names[k-1],q)
json.dump({'source':'Homes, reading and health cover: National Family Health Survey, NFHS-5, 2019-21. People: official projection for 1 July 2026, National Commission on Population','fields':FIELDS,
  'districts':{k:g(v) for k,v in out.items()},'states':{k:g(v) for k,v in ST.items() if k!='India'},'india':g(ST['India'])},open('data/people.json','w'),separators=(',',':'))
print('India',dict(zip(FIELDS,g(ST['India']))))
for f in FIELDS[1:9]+['sex']:
    v=sorted((q[f],D[k-1][0]) for k,q in out.items() if q.get(f) is not None); print(f,len(v),v[:2],v[-2:])

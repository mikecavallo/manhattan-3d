"""Per-building records for the card: owner, last sale, value, tax, zoning, rents and upkeep. Writes ../data/f/<group>.json, one per 3 x 3 tiles.
Usage: python3 facts.py get   (download, about 1.5 GB)   then   python3 facts.py
Both use $MANHATTAN_WORK/facts. Needs pdftotext. Independent of the 3D build: run it on its own to refresh the records."""
import csv,glob,json,collections,re,os,sys,io,zipfile,datetime,subprocess,time,urllib.request,urllib.parse,concurrent.futures as cf
from multiprocessing import Pool
import numpy as np
HERE=os.path.dirname(os.path.abspath(__file__));F=os.environ.get('MANHATTAN_WORK',os.getcwd()).rstrip('/')+'/facts/';OUT=HERE+'/../data/'
TODAY=datetime.date.today();ago=lambda d:(TODAY-datetime.timedelta(days=d)).isoformat()
B='https://data.cityofnewyork.us/resource/';TAXYEAR=str(TODAY.year+(TODAY.month>=6))
J={'deeds':('bnx9-e6tj','document_id,doc_type,document_date,document_amt,recorded_datetime,percent_trans',"recorded_borough=1 and doc_type in('DEED','DEED, TS','DEEDO','DEED, LE','DEED, RC','CORRD')"),
'legals':('8h5j-fqxa','document_id,block,lot,easement,partial_lot,air_rights,subterranean_rights,property_type,unit','borough=1'),
'annual':('w2pb-icbu','block,lot,bbl,bin,building_class_category,building_class_at_time_of,address,apartment_number,sale_price,sale_date,gross_square_feet',"borough='1'"),
'rolling':('usep-8jbt','block,lot,building_class_category,building_class_at_time_of,address,apartment_number,sale_price,sale_date,gross_square_feet',"borough='1'"),
'pluto':('64uk-42ks','*',"borough='MN'"),
'bins':('5zhs-2jue','bin,base_bbl,mappluto_bbl','bin between 1000000 and 1999999'),
'hpd':('wvxf-dwi5','block,lot,bin,class,inspectiondate',"boroid='1' and violationstatus='Open'"),
'permits':('rbx6-tga4','bin,work_type,issued_date,expired_date,permit_status',f"borough='Manhattan' and issued_date>='{ago(400)}'"),
'fisp':('xubg-57si','bin,cycle,current_status,filing_status,submitted_on,filing_date',"borough='Manhattan' and cycle in('9','10')"),
'll84':('5zyy-y8am','report_year,nyc_building_identification,energy_star_score',f"report_year in('{TODAY.year-2}','{TODAY.year-1}')"),
'values':('8y4t-faws','parid,block,lot,condo_number,curmkttot,curtxbtot,curtaxclass,finmkttot,fintxbtot',f"boro='1' and year='{TAXYEAR}'"),
'bedbug':('wz6d-d3jb','bin,infested_dwelling_unit_count,filing_date,filling_period_end_date',f"borough='MANHATTAN' and filing_date>='{ago(800)}'"),
'litig':('59kj-x8nc','bin,casetype,caseopendate',f"boroid='1' and caseopendate>='{TODAY.year-4}-01-01'"),
'comps':('myei-c3fa','*',"boro_block_lot like '1-%'"),
'nta':('9nt8-h7nd','nta2020,ntaname,the_geom',"nta2020 like 'MN%' or ntaname like '%Marble%'")}
C311={'heat':"complaint_type='HEAT/HOT WATER'",'noise':"complaint_type='Noise - Residential'",'pest':"complaint_type='UNSANITARY CONDITION' and descriptor='PESTS'"}
SE='https://streeteasy-market-data-download.s3.amazonaws.com/rentals/';BEDS=('Studio','OneBd','TwoBd','ThreePlusBd')
DHCR='https://rentguidelinesboard.cityofnewyork.us/wp-content/uploads/2025/12/2024-DHCR-Bldg-File-Manhattan.pdf'  # yearly: check the board's site for a newer one
def api(ds,ext,**q):return urllib.request.urlopen(B+ds+ext+'?'+urllib.parse.urlencode({'$'+k:v for k,v in q.items()}),timeout=280)
def get(name,n=250000):
    ds,sel,wh=J[name];out=F+name;os.makedirs(out,exist_ok=True);[os.remove(f) for f in glob.glob(out+'/*')];c=int(json.load(api(ds,'.json',select='count(*) as n',where=wh))[0]['n'])
    def pg(i):
        for t in range(4):
            try:
                with api(ds,'.csv',select=sel,where=wh,order=':id',limit=n,offset=i*n) as r,open(f'{out}/{i}.csv','wb') as f:
                    while (b:=r.read(1<<20)):f.write(b)
                return
            except Exception as e:x=e;time.sleep(3)
        raise x
    with cf.ThreadPoolExecutor(3) as ex:list(ex.map(pg,range((c+n-1)//n)))
    g=sum(1 for _ in R(name));print(name,c,g,flush=True)
    if c!=g:raise SystemExit(name+': the download is incomplete')
def fetch():
    os.makedirs(F+'dhcr',exist_ok=True)
    def c311(k):json.dump(json.load(api('erm2-nwe9','.json',select='bbl,count(*) as n',where=f"borough='MANHATTAN' and created_date>='{ago(365)}' and bbl is not null and {C311[k]}",group='bbl',limit=90000)),open(F+f'311_{k}.json','w'))
    with cf.ThreadPoolExecutor(5) as ex:
        for x in [ex.submit(get,k) for k in J]+[ex.submit(c311,k) for k in C311]+[ex.submit(urllib.request.urlretrieve,SE+f'{b}/medianAskingRent_{b}.zip',F+f'se_{b}.zip') for b in BEDS]+[ex.submit(urllib.request.urlretrieve,DHCR,F+'dhcr/m.pdf')]:x.result()
csv.field_size_limit(1<<30)
def R(n):return (x for f in sorted(glob.glob(F+n+'/*.csv')) for x in csv.DictReader(open(f,encoding='utf8')))
def N(v):
    try:return float(str(v).replace(',','')) if v not in(None,'') else 0.
    except ValueError:return 0.
bbl=lambda b,l:10**9+int(b)*10**4+int(l)

# ---------- names ----------
KEEP={'LLC','LP','LLP','II','III','IV','NYC','NYS','NY','USA','US','HDFC','MTA','YMCA','YWCA','HPD','PLLC','NYU','CUNY','DE','UN','BPP','SL','RFR','AVB','UDR','NA','JV','GP','WFP','TF','BLDG','PACT'}
ORG=re.compile(r"\b(L\.?L\.?C|L\.?L\.?P|L\.?P|INC|CORP\w*|CO|COMPANY|ASSOC\w*|PARTNERS\w*|REALTY|REAL ESTATE|HOLDINGS?|PROPERTIES|PROPERTY|MANAGEMENT|MGMT|HOUSING|HDFC|FUND|BANK|CHURCH|CONGREGATION|SYNAGOGUE|TEMPLE|SCHOOL|UNIVERSITY|COLLEGE|INSTITUTE|SOCIETY|FOUNDATION|MISSION|CONSUL\w*|REPUBLIC|GOVERNMENT|EMBASSY|NYC|NYS|CITY|STATE|DEPARTMENT|AUTHORITY|OWNERS?|TENANTS|EQUITIES|ENTERPRISES|DEVELOPMENT|GROUP|VENTURES?|LTD|LIMITED|CLUB|CENTER|MUSEUM|HOSPITAL|CONDOMINIUM|COOPERATIVE|STREET|AVENUE)\b\.?",re.I)
def nice(s):
    s=re.sub(r'\s+',' ',s.replace('F UND','FUND').replace('FUN D','FUND')).strip(' ,.');w=[]
    for a in s.split(' '):
        c=re.sub(r'\W','',a).upper()
        if c in KEEP:w.append(a.upper().replace('.',''))
        elif a=='(THE)':w.insert(0,'The')
        elif re.match(r'\d',a):w.append(a.lower() if re.match(r'\d+(ST|ND|RD|TH)\b',a,re.I) else a)
        else:w.append(re.sub(r"[A-Za-z]+(?:'S\b)?",lambda m:m[0].capitalize(),a) if c not in('OF','AND','THE','FOR','AT','IN') or not w else a.lower())
    return ' '.join(w)
def owner(p):
    o=(p['ownername'] or '').strip();c=p['bldgclass']
    if N(p['condono']) or c[:1]=='R':return 'Many owners (condominium)'
    if o in('','UNAVAILABLE OWNER','NAME NOT ON FILE'):return None
    # one to three family homes: a company or an institution is named, a person who may live there is not
    if (c[:1] in 'AB' or c in('C0','S0','S1','S2','S3')) and (not ORG.search(o) or re.search(r'\bTRUST|TRUSTEE',o) and not re.search(r'LLC|CORP|INC',o)):return 'A private individual'
    return nice(o)

# ---------- sales ----------
WANT=set()
def legal_file(f):
    want=WANT;o=[]
    for x in csv.DictReader(open(f,encoding='utf8')):
        d=x['document_id']
        if d in want:o.append((d,int(N(x['block'])),int(N(x['lot'])),x['partial_lot']!='P' and x['easement']!='Y' and x['air_rights']!='Y' and x['subterranean_rights']!='Y'))
    return o
def sales(val):
    """Last sale of the whole property. A price far below the city's valuation is a partial stake or a family transfer, so it is left out."""
    fair=lambda k,t,a:t<'2000' or a>=val.get(k,(0,))[0]*(.25 if t>='2010' else .1);D={}
    for x in R('deeds'):
        a=N(x['document_amt']);t=(x['document_date'] or x['recorded_datetime'])[:10];r=x['recorded_datetime'][:10]
        if t<'1960' or t>r:t=r
        if x['doc_type'] not in('DEED','DEED, TS','DEEDO') or N(x['percent_trans']) not in(0.,100.) or a<(10000 if t<'1985' else 50000 if t<'2000' else 200000):continue
        D[x['document_id']]=(t,int(a))
    L=collections.defaultdict(set);bad=set();WANT.update(D)
    with Pool(4) as p:
        for o in p.imap_unordered(legal_file,glob.glob(F+'legals/*.csv')):
            for d,b,l,ok in o:
                L[d].add((b,l))
                if not ok:bad.add((d,b,l))
    S={}
    for d,s in L.items():
        for b,l in s:
            if 1000<l<7501 or (d,b,l) in bad:continue
            k=bbl(b,l);v=(*D[d],len(s))
            if (k not in S or v[0]>S[k][0]) and (v[2]>1 or fair(k,*v[:2])):S[k]=v
    # the finance department's list also has whole-building deals that never got a priced deed
    Q=collections.defaultdict(set)
    for n in('annual','rolling'):
        for x in R(n):
            a=int(N(x['sale_price']));l=int(x['lot'])
            if a>=200000 and not 1000<l<7501 and x['building_class_category'][:2] not in('09','10','12','13','15','17'):Q[x['sale_date'][:10],a].add(bbl(x['block'],l))
    for (t,a),ks in Q.items():
        for k in ks:
            if not(len(ks)>1 or fair(k,t,a)):continue
            if k not in S or (datetime.date.fromisoformat(t)-datetime.date.fromisoformat(S[k][0])).days>45:S[k]=(t,a,len(ks))
    return S
APT=re.compile(r',\s*#?([\w\-/ ]+)$')
def units(pl,cond):
    """Apartment sales: condo units by their condo number, co-op units by the lot they share."""
    byc={int(N(p['condono'])):k for k,p in pl.items() if N(p['condono'])};U=collections.defaultdict(dict)
    for n in('annual','rolling'):
        for x in R(n):
            a=N(x['sale_price']);c=(x['building_class_at_time_of'] or '')[:2];cat=x['building_class_category'][:2]
            if a<100000 or cat not in('09','10','12','13','15','17'):continue
            k=bbl(x['block'],x['lot']);k=byc.get(cond.get(k)) if cat in('12','13','15') else k
            if k not in pl:continue
            m=APT.search(x['address'] or '');u=(x['apartment_number'] or (m and m[1]) or '').strip();U[k][x['sale_date'][:10],u,int(a)]=1
    return U

# ---------- rents ----------
def feat(mv,sq,un,p):
    yb=N(p['yearbuilt']);lat=N(p['latitude']);return [1,np.log(mv/un),np.log(sq/un),np.log(un),N(p['comarea'])/max(1,N(p['bldgarea'])),p['bldgclass'][:1]=='D',yb<1947,yb>=1974,yb>=2000,max(0,lat-40.785)*10,max(0,40.74-lat)*10]
RGB={False:2989,True:1549}  # average monthly rent collected in 2024: Rent Guidelines Board, 2026 Income and Expense Study
UP=re.compile('Harlem|Morningside|Hamilton|Washington Heights|Inwood|Marble')
def rentmodel(pl,val,stab):
    """Average rent collected per apartment. Learned from rental buildings whose income the city published (2018 to 2022 tax years)
    and applied to every rental's current income-based valuation. Returns {bbl: monthly rent} and the held-out error."""
    C={}
    for r in R('comps'):
        for s in('_1','_2','_3'):
            b=r.get('boro_block_lot'+s)
            if b and b[0]=='1':a=b.split('-');C[bbl(a[1],a[2][:4]),int(r['report_year'])]=[N(r[c+s]) for c in('total_units','gross_sqft','estimated_gross_income','full_market_value')]
    X=[];Y=[];G=[]
    for (k,y),(u,s,g,m) in C.items():
        p=pl.get(k)
        if y>=2018 and p and min(s,g,m)>0 and u>=6 and p['bldgclass'][:1] in 'CD':X.append(feat(m,s,u,p));Y.append(np.log(g/u/12));G.append(k)
    X=np.array(X,float);Y=np.array(Y);G=np.array(G);fit=lambda X,Y:np.linalg.solve(X.T@X+1e-3*np.eye(X.shape[1]),X.T@Y)
    e=np.zeros(len(Y))
    for part in np.array_split(np.random.RandomState(1).permutation(np.unique(G)),8):t=np.isin(G,part);e[t]=np.abs(np.expm1(X[t]@fit(X[~t],Y[~t])-Y[t]))
    print('rent model:',len(Y),'records, held-out error at 50/80/90%:',np.percentile(e,[50,80,90]).round(3));w=fit(X,Y);o={};lo,hi=np.percentile(X[:,1:3],[.5,99.5],0)
    for k,p in pl.items():
        u=N(p['unitsres']);s=N(p['bldgarea']);m=val.get(k,(0,))[0];tot=max(N(p['unitstotal']),u)
        if kind(p)=='rental' and u>=6 and s>0 and m>0 and N(p['comarea'])<=.25*s and 'HOUSING AUTHORITY' not in p['ownername']:
            q=np.array(feat(m,s,tot,p),float)
            if (q[1:3]>=lo).all() and (q[1:3]<=hi).all():o[k]=float(np.exp(q@w))
    # bring the level in line with the rents owners really collected, by area (stabilized buildings with 11 or more homes)
    for up,real in RGB.items():
        q=[k for k in o if bool(UP.search(pl[k]['_nta']))==up];c=[k for k in q if k in stab and N(pl[k]['unitsres'])>=11];u=[N(pl[k]['unitsres']) for k in c];m=np.average([o[k] for k in c],weights=u);print('uptown' if up else 'core','model',round(m),'collected',real)
        for k in q:o[k]*=real/m
    return o,float(np.percentile(e,80))
def kind(p):
    c=p['bldgclass']
    if N(p['condono']) or c[:1]=='R':return 'condo'
    if c in('C6','C8','D0','D4','CC','DC','A8','H7'):return 'coop'
    if c[:1] in 'CD' or c[:1]=='S' and N(p['unitsres'])>2:return 'rental'
    return 'house' if c[:1] in 'AB' else ''
def area(p):
    """The StreetEasy neighborhood a lot falls in, from the city's own neighborhood lines plus a few street splits."""
    n=p['_nta'];z=p['zipcode'];lo,la=N(p['longitude']),N(p['latitude']);has=lambda *a:any(x in n for x in a)
    if has('Battery Park'):return 'Battery Park City' if z in('10280','10282') else 'Financial District'
    if has('Tribeca'):return 'Civic Center' if lo>-74.0058+(la-40.7145)*.75 else 'Tribeca'
    if has('SoHo'):return 'Soho' if lo<-73.9992+(la-40.7195)*.45 else 'Nolita' if la>40.7203 else 'Little Italy'
    if has('Chinatown'):return 'Chinatown'
    if has('Flatiron'):return 'Flatiron' if la<40.7452 else 'Midtown South'
    if has('Midtown-Times'):return 'Central Park South' if la>40.7643 and lo>-73.9815 else 'Midtown'
    for a,b in (('Chelsea','Chelsea'),("Hell's Kitchen",'Midtown West'),('Greenwich','Greenwich Village'),('West Village','West Village'),('Lower East','Lower East Side'),('East Village','East Village'),('Stuyvesant','Stuyvesant Town/PCV'),('Gramercy','Gramercy Park'),('Murray Hill','Midtown East'),('East Midtown','Midtown East'),('United Nations','Midtown East'),('Upper West','Upper West Side'),('Morningside','Morningside Heights'),('Manhattanville','West Harlem'),('Hamilton','Hamilton Heights'),('East Harlem','East Harlem'),('Harlem','Central Harlem'),('Washington Heights','Washington Heights'),('Inwood','Inwood'),('Marble','Marble Hill')):
        if a in n:return b
    if has('Upper East'):return 'Roosevelt Island' if z=='10044' else 'Upper East Side'
def asking():
    A={};mon=''
    for i,b in enumerate(BEDS):
        z=zipfile.ZipFile(F+f'se_{b}.zip')
        for x in csv.DictReader(io.TextIOWrapper(z.open(z.namelist()[0]),'utf8')):
            if x['Borough']!='Manhattan':continue
            m=[k for k in x if re.match(r'\d{4}-\d\d$',k)][-6:];mon=max(mon,m[-1])
            A.setdefault(x['areaName'],[0]*4)[i]=next((int(float(x[k])) for k in reversed(m) if x[k]),0)
    return A,mon

def main():
    pl={int(float(x['bbl'])):x for x in R('pluto')};from shapely import wkt,STRtree,points
    nt=[(wkt.loads(x['the_geom']),x['ntaname']) for x in R('nta')];tr=STRtree([g for g,_ in nt]);ks=list(pl);i=tr.query_nearest(points([(N(pl[k]['longitude']) or -73.97,N(pl[k]['latitude']) or 40.78) for k in ks]),all_matches=False)
    for a,b in zip(*i):pl[ks[a]]['_nta']=nt[b][1]
    val={};cond={};cs=collections.defaultdict(lambda:[0,0]);RATE={'1':.19972,'2':.12423,'3':.11119,'4':.10859}  # city tax rates for 2026-27
    for x in R('values'):
        k=int(x['parid'][:10]);l=int(x['lot']);m=N(x['curmkttot']) or N(x['finmkttot']);t=(N(x['curtxbtot']) or N(x['fintxbtot']))*RATE.get(x['curtaxclass'][:1],0)
        if 1000<l<7501:
            c=int(N(x['condo_number'][1:]));cond[k]=c;cs[c][0]+=m;cs[c][1]+=t
        elif k not in val or m>val[k][0]:val[k]=(m,t)
    for k,p in pl.items():
        c=int(N(p['condono']))
        if c and c in cs:val[k]=tuple(cs[c])
    if not os.path.exists(F+'dhcr/m.txt'):subprocess.run(['pdftotext','-layout',F+'dhcr/m.pdf',F+'dhcr/m.txt'],check=True)
    stab={bbl(m[1],m[2]) for l in open(F+'dhcr/m.txt') if (m:=re.search(r'\s(\d{1,5})\s+(\d{1,4})\s*$',l)) and re.match(r'\s*1\d{4}\s',l)}
    S=sales(val);U=units(pl,cond);rent,err=rentmodel(pl,val,stab);A,mon=asking();print('sales',len(S),'unit sales',len(U),'rents',len(rent),'asking',mon)
    c3={k:{int(x['bbl']):int(x['n']) for x in json.load(open(F+f'311_{k}.json'))} for k in C311}
    H=collections.defaultdict(collections.Counter);since=f'{TODAY.year-4}-01-01'
    for x in R('hpd'):
        if x['inspectiondate']>=since and x['class'] in 'BC':H[int(x['bin'] or 0)][x['class']]+=1
    P=collections.defaultdict(set);now=TODAY.isoformat()
    for x in R('permits'):
        if x['expired_date'][:10]>=now and 'igned' not in x['permit_status']:P[int(N(x['bin']))].add(x['work_type'])
    FS={}
    for x in R('fisp'):
        s=x['current_status'].upper();k=int(N(x['bin']));t=x['submitted_on'] or x['filing_date']
        if s in('SAFE','SWARMP','UNSAFE') and (k not in FS or t>FS[k][0]):FS[k]=(t,s)
    ES={}
    for x in sorted(R('ll84'),key=lambda x:x['report_year']):
        for b in re.findall(r'1\d{6}',x['nyc_building_identification']):
            if N(x['energy_star_score']):ES[int(b)]=int(N(x['energy_star_score']))
    BB={}
    for x in sorted(R('bedbug'),key=lambda x:x['filing_date']):BB[int(N(x['bin']))]=(int(N(x['infested_dwelling_unit_count'])),x['filling_period_end_date'][:4])
    LT=collections.Counter()
    for x in R('litig'):
        LT[int(N(x['bin']))]+=1
    bl={}
    for x in R('bins'):
        for c in('mappluto_bbl','base_bbl'):
            k=int(N(x[c]))
            if k in pl:bl[int(x['bin'])]=k;break
    nb=collections.Counter(bl.values())
    # how a building's open hazardous violations per home compare with other rentals and co-ops
    dens=np.sort([sum(H[b].values())/N(pl[k]['unitsres']) for b,k in bl.items() if N(pl[k]['unitsres'])>=3 and nb[k]==1])
    def lot(k):
        p=pl[k];o={'k':kind(p),'l':k};v=owner(p);ur=int(N(p['unitsres']));la=N(p['lotarea'])
        if v:o['o']=v
        if k in S:o['s']=S[k]
        if k in U and o['k'] in('condo','coop'):
            q=sorted(U[k]);r=[x[2] for x in q if x[0]>=ago(730)];d,u,a=q[-1];o['u']=[d,a,u.lower().replace('apt','').strip().upper()]+([int(np.median(r)),len(r)] if len(r)>=3 else [])
        m=val.get(k)
        if m and m[0]>0:o['v']=[int(m[0]),int(round(m[1]))]
        if la>0 and p['zonedist1'] and not p['zonedist1'].startswith('PARK'):
            far=max(N(p['residfar']),N(p['commfar']),N(p['facilfar']) if o['k']=='' else 0);o['z']=[p['zonedist1'],int(la),int(N(p['bldgarea'])),far]+([1] if p['landmark'] else [])
        if ur:o['n']=ur
        if nb[k]>1:o['nb']=nb[k]
        if p['pfirm15_flag']=='1' or p['firm07_flag']=='1':o['w']=1
        if ur>=1:
            a=area(p)
            if a in A:o['a']=a
            if k in stab:o['r']=1
            if k in rent:o['e']=int(rent[k])
            c=[c3[q].get(k,0) for q in('heat','noise','pest')]
            if any(c):o['c']=c
        return o
    T=collections.defaultdict(dict);n=0;lots={}
    for f in glob.glob(OUT+'b/*.json'):
        for t,q in json.load(open(f)).items():
            for r in q.get('b',[]):
                b=r[0]
                if b not in bl:continue
                k=bl[b];o=dict(lots.setdefault(k,lot(k)))
                if o.get('n'):
                    h=H[b];o['h']=[h['B'],h['C']]
                    if o['n']>=3 and nb[k]==1:o['h'].append(int(round(np.searchsorted(dens,sum(h.values())/o['n'],'left')/len(dens)*100)))
                    if b in BB:o['bb']=BB[b]
                    if LT[b]:o['lt']=LT[b]
                if P.get(b):o['p']=[len(P[b]),1] if 'Sidewalk Shed' in P[b] else [len(P[b])]
                if b in FS:o['fs']='SWARMP UNSAFE'.find(FS[b][1])//7+1 if FS[b][1]!='SAFE' else 0
                if b in ES:o['es']=ES[b]
                T[t][b]=o;n+=1
    os.makedirs(OUT+'f',exist_ok=True);[os.remove(f) for f in glob.glob(OUT+'f/*.json')]
    grp=collections.defaultdict(dict)
    for t,o in T.items():i,j=map(int,t.split('_'));grp[f'{i//3}_{j//3}'].update(o)
    for f,o in grp.items():json.dump(o,open(OUT+f'f/{f}.json','w'),separators=(',',':'),ensure_ascii=False)
    json.dump({'ask':A,'month':mon,'err':round(err,2),'files':sorted(grp),'made':now,'since':since[:4],'tax':TAXYEAR},open(OUT+'facts.json','w'),separators=(',',':'))
    print('buildings with records',n,'files',len(grp),'MB',round(sum(os.path.getsize(f) for f in glob.glob(OUT+'f/*'))/1e6,1))
    V=[o for t in T.values() for o in t.values()];print({k:sum(k in o for o in V) for k in 'o s u v z n nb w a r e c h bb lt p fs es'.split()})
if __name__=='__main__':fetch() if sys.argv[1:]==['get'] else main()

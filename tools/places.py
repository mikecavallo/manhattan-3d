import sys;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from common import *
import collections,re,duckdb,math,unicodedata
from rapidfuzz import fuzz
fs=load('buildings');bg=geoms(fs);bt=shapely.STRtree(bg);binx={}
for i,f in enumerate(fs):
    b=f['properties']['bin']
    if b not in binx or bg[i].area>bg[binx[b]].area:binx[b]=i
W=pickle.load(open(D+'work/ground.pkl','rb'))
G=['food','cafe','bar','grocery','clothing','beauty','pharmacy','bank','laundry','electronics','home','culture','hotel','fitness','gallery','shop','school','worship','health','civic','sweets']
def g(n):return G.index(n)
P=[] # (prio,name,group,x,y,bidx or None,street or None)
def clean(s):
    s=re.sub(r'\s+',' ',s or '').strip()
    if s.isupper() and len(s)>4:s=re.sub(r"[A-Za-z]+('[A-Za-z]+)?",lambda m:m.group(0).capitalize(),s)
    return s[:42]
def nst(a):
    if not a:return None
    a=unicodedata.normalize('NFKD',a.upper()).encode('ascii','ignore').decode();a=re.sub(r'[.,#].*$','',a)
    m=re.match(r'^\s*[\d\-]+[A-Z]?\s+(.*)$',a)
    if not m:return None
    a=' '+m.group(1)+' '
    for x,y in((' WEST ',' W '),(' EAST ',' E '),(' STREET',' ST'),(' AVENUE OF THE AMERICAS',' 6 AVE'),(' AVENUE ',' AVE '),(' PLACE',' PL'),(' SQUARE',' SQ'),(' FIRST ',' 1 '),(' SECOND ',' 2 '),(' THIRD ',' 3 '),(' FIFTH ',' 5 '),(' SIXTH ',' 6 '),(' SEVENTH ',' 7 '),(' EIGHTH ',' 8 '),(' NINTH ',' 9 '),(' TENTH ',' 10 ')):a=a.replace(x,y)
    a=re.sub(r'(\d+)(ST|ND|RD|TH)\b',r'\1',a);a=re.sub(r'\s+',' ',a).strip()
    m=re.match(r'^((W|E) )?(\d+) (ST|AVE)|^[A-Z ]+? (ST|AVE|PL|SQ|BLVD)\b|^AVE [A-D]\b|^(LEXINGTON|MADISON|PARK|AMSTERDAM|COLUMBUS|LENOX) AVE|^BROADWAY|^BOWERY',a)
    return m.group(0) if m else None
R=pickle.load(open(D+'osm/r.pkl','rb'))
sh=dict(convenience='grocery',supermarket='grocery',deli='grocery',greengrocer='grocery',butcher='grocery',seafood='grocery',alcohol='grocery',wine='grocery',cheese='grocery',bakery='sweets',pastry='sweets',confectionery='sweets',chocolate='sweets',clothes='clothing',shoes='clothing',jewelry='clothing',bag='clothing',fashion_accessories='clothing',watches='clothing',tailor='clothing',boutique='clothing',department_store='clothing',hairdresser='beauty',beauty='beauty',cosmetics='beauty',massage='beauty',tattoo='beauty',perfumery='beauty',chemist='pharmacy',optician='health',medical_supply='health',laundry='laundry',dry_cleaning='laundry',mobile_phone='electronics',electronics='electronics',computer='electronics',furniture='home',hardware='home',houseware='home',kitchen='home',interior_decoration='home',doityourself='home',florist='home',carpet='home',lighting='home',art='gallery',coffee='cafe',tea='cafe')
am=dict(restaurant='food',fast_food='food',cafe='cafe',bar='bar',pub='bar',nightclub='bar',ice_cream='sweets',bank='bank',pharmacy='pharmacy',cinema='culture',theatre='culture',library='civic',post_office='civic',police='civic',fire_station='civic',townhall='civic',courthouse='civic',place_of_worship='worship',school='school',university='school',college='school',kindergarten='school',clinic='health',doctors='health',dentist='health',hospital='health',veterinary='health',arts_centre='culture',community_centre='civic',biergarten='bar',events_venue='culture')
to=dict(hotel='hotel',hostel='hotel',museum='culture',gallery='gallery');le=dict(fitness_centre='fitness',sports_centre='fitness',dance='fitness',bowling_alley='culture')
def ogrp(t):
    s=t.get('shop')
    if s and s not in('vacant','no'):return sh.get(s,'shop')
    for k,m in(('amenity',am),('tourism',to),('leisure',le)):
        if t.get(k) in m:return m[t[k]]
def oadd(xy,t,big):
    n=t.get('name') or t.get('brand')
    gr=ogrp(t)
    if not n or not gr or t.get('level','0') not in('0','1','G','0;1') and t.get('level','0').lstrip('-').isdigit() and int(t.get('level'))>1:return
    if t.get('level','0').startswith('-') and gr not in('bar','food'):return
    a=(t.get('addr:housenumber','')+' '+t.get('addr:street','')) if t.get('addr:street') else None
    P.append((0,clean(t.get('name:en') or n),g(gr),xy[0],xy[1],None,nst(a)))
nd=[(l,t) for l,t in R['node'] if ogrp(t)];xy=ll(np.array([l for l,t in nd]))
for q,(l,t) in zip(xy,nd):oadd(q,t,0)
ar=[(a[0],a[1]) for k in('bld','area','part') for a in R[k] if ogrp(a[1]) and a[1].get('name')]
c=shapely.point_on_surface(shapely.make_valid(g_ll(shapely.from_wkb([a[0] for a in ar]))))
for q,(l,t) in zip(c,ar):oadd((q.x,q.y),t,1)
print('osm',len(P))
# DOHMH restaurants, latest inspection per permit
rs={}
for r in load('restaurants'):
    k=r['camis']
    if k not in rs or r.get('inspection_date','')>rs[k].get('inspection_date',''):rs[k]=r
n0=len(P);cof=('Coffee/Tea',);bk=('Bakery Products/Desserts','Donuts','Frozen Desserts','Bottled Beverages')
rl=[r for r in rs.values() if float(r.get('latitude') or 0)>1 and r.get('dba') and 'closed' not in (r.get('action') or '').lower().replace('re-closed','closed')]
xy=ll(np.array([[float(r['longitude']),float(r['latitude'])] for r in rl]))
for q,r in zip(xy,rl):
    cu=r.get('cuisine_description') or ''
    P.append((1,clean(r['dba']),g('cafe' if cu in cof else 'sweets' if any(cu.startswith(b[:5]) for b in bk) else 'food'),q[0],q[1],binx.get(r.get('bin')),nst(r.get('building','')+' '+r.get('street',''))))
print('dohmh',len(P)-n0,'active permits',len(rs))
ov={'fashion_and_apparel_store':'clothing','personal_or_beauty_service':'beauty','food_and_beverage_store':'grocery','hardware_home_and_garden_store':'home','art_gallery':'gallery','electronics_store':'electronics','bank_or_credit_union':'bank','laundry_service':'laundry','gym':'fitness','fitness_studio':'fitness','flowers_and_gifts_store':'shop','sport_or_fitness_facility':'fitness','hotel':'hotel','pharmacy_and_drug_store':'pharmacy','personal_care_and_beauty_store':'beauty','second_hand_store':'clothing','specialty_store':'shop','books_music_and_video_store':'shop','arts_crafts_and_hobby_store':'shop','convenience_store':'grocery','sporting_goods_store':'shop','office_supply_store':'shop','discount_store':'shop','department_store':'clothing','toys_and_games_store':'shop','musical_instrument_and_pro_audio_store':'shop','animal_and_pet_store':'shop','museum':'culture','theatre_venue':'culture','music_venue':'culture','movie_theater':'culture','library':'civic','vision_or_eye_care_clinic':'health','smoothie_juice_bar':'cafe','bar':'bar','shipping_or_delivery_service':'shop'}
ot=duckdb.sql(f"select name,bcat,confidence,addr,x,y from '{D}overture/places.parquet' where operating_status='open' and confidence>=.85 and name is not null and x between -74.03 and -73.905 and y between 40.68 and 40.882").fetchall()
ot=[r for r in ot if r[1] in ov and re.match(r'^\s*\d',r[3] or '')];n0=len(P)
xy=ll(np.array([[r[4],r[5]] for r in ot]))
for q,r in sorted(zip(xy,ot),key=lambda a:-a[1][2]):
    P.append((2,clean(r[0]),g(ov[r[1]]),q[0],q[1],None,nst(r[3])))
print('overture',len(P)-n0)
# --- assign building
pts=shapely.points([[p[3],p[4]] for p in P])
near=np.full(len(P),-1);qi,bi=bt.query_nearest(pts,max_distance=16,all_matches=False);near[qi]=bi
P=[(*p[:5],p[5] if p[5] is not None else (int(n) if n>=0 else None),p[6]) for p,n in zip(P,near)]
P=[p for p in P if p[5] is not None]
# --- dedupe within 45 m by name
gx=collections.defaultdict(list);keep=[]
def key(s):
    s=unicodedata.normalize('NFKD',s.lower()).encode('ascii','ignore').decode() or s.lower()
    return re.sub(r"\b(the|inc|llc|nyc|new york|corp|restaurant|cafe|store)\b|[^a-z0-9 ]",'',s).strip() or s.lower()
P.sort(key=lambda p:p[0])
for p in P:
    k=key(p[1]);cx,cy=int(p[3]//45),int(p[4]//45);dup=False
    for i in(-1,0,1):
        for j in(-1,0,1):
            for q,kq in gx[(cx+i,cy+j)]:
                if math.hypot(q[3]-p[3],q[4]-p[4])<45 and (k==kq or fuzz.token_set_ratio(k,kq)>86):dup=True;break
            if dup:break
        if dup:break
    if dup:continue
    gx[(cx,cy)].append((p,k));keep.append(p)
print('deduped',len(keep),collections.Counter(p[0] for p in keep))
# --- frontage edges
cl=[f for f in load('centerline') if str(f['properties'].get('boroughcode') or f['properties'].get('borocode') or '1')=='1' and f['properties'].get('rw_type') in('1','2','3','10','6','5',None)]
cg=geoms(cl);ct=shapely.STRtree(cg);cn=[(f['properties'].get('full_street_name') or '').upper() for f in cl]
need=sorted(set(p[5] for p in keep));others=bt
pub=shapely.STRtree(np.array([*getattr(W['road'],'geoms',[]),*getattr(W['walk'],'geoms',[]),*getattr(W['plaza'],'geoms',[])],dtype=object))
E={};mx=[];ow=[]
for b in need:
    gg=bg[b].simplify(.4);es=[]
    for pp in getattr(gg,'geoms',[gg]):
        if pp.geom_type!='Polygon':continue
        a=np.array(shapely.geometry.polygon.orient(pp).exterior.coords)[:,:2]
        for u,v in zip(a,a[1:]):
            L=math.hypot(*(v-u))
            if L<2.4:continue
            n=np.array([(v-u)[1],-(v-u)[0]])/L;es.append([b,u,v,L,n,None])
    E[b]=es;ow+=es
m1=shapely.points([(e[1]+e[2])/2+e[4]*1.6 for e in ow]);m2=shapely.points([(e[1]+e[2])/2+e[4]*7 for e in ow])
inb=np.zeros(len(ow),bool);inb[bt.query(m1,'within')[0]]=True
inp=np.zeros(len(ow),bool)
for m in(m1,shapely.points([(e[1]+e[2])/2+e[4]*3.2 for e in ow])):inp[pub.query(m,'within')[0]]=True
q=ct.query_nearest(m2,max_distance=45,all_matches=False);sn=[None]*len(ow)
for a,c in q.T:sn[a]=cn[c]
for i,e in enumerate(ow):e[5]=(inp[i] and not inb[i],sn[i])
OUT=[];over=[];slots={}
byb=collections.defaultdict(list)
for p in keep:byb[p[5]].append(p)
for b,ps in byb.items():
    es=[e for e in E[b] if e[5][0]] or sorted([e for e in E[b]],key=lambda e:-e[3])[:1]
    if not es:over+=ps;continue
    occ=[[] for _ in es]
    ps.sort(key=lambda p:p[0]);SW=5.2
    tot=sum(e[3] for e in es);SW=max(3.2,min(6.5,tot/max(len(ps),1)))
    for p in ps:
        c=[]
        for i,e in enumerate(es):
            t=np.clip(((p[3]-e[1][0])*(e[2]-e[1])[0]+(p[4]-e[1][1])*(e[2]-e[1])[1])/e[3],0,e[3])
            q=e[1]+(e[2]-e[1])/e[3]*t;d=math.hypot(q[0]-p[3],q[1]-p[4])
            if p[6] and e[5][1]:
                same=e[5][1]==p[6] or e[5][1].endswith(' '+p[6]) or p[6].endswith(' '+e[5][1])
                d+=0 if same else 60
            c.append((d,i,t))
        c.sort(key=lambda a:a[0]);done=False
        for d,i,t in c:
            e=es[i];w=min(SW,e[3]-.3)
            if w<2.2:continue
            step=.5;cand=np.arange(w/2+.1,e[3]-w/2,step)
            if not len(cand):cand=np.array([e[3]/2])
            for x in cand[np.argsort(abs(cand-t))]:
                if all(abs(x-o)>=(w+ow_)/2-.01 for o,ow_ in occ[i]):
                    occ[i].append((x,w));q=e[1]+(e[2]-e[1])/e[3]*x
                    OUT.append((p[1],p[2],q[0],q[1],math.atan2(e[4][1],e[4][0]),w,b,p[0]));done=True;break
            if done:break
        if not done:over.append(p)
print('storefronts',len(OUT),'overflow (listed only)',len(over))
print(collections.Counter(G[o[1]] for o in OUT))
pickle.dump(dict(G=G,out=OUT,over=[(p[1],p[2],p[3],p[4],p[5]) for p in over],src=['osm','dohmh','overture']),open(D+'work/places.pkl','wb'))

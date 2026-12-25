"""Shops. Which business is really open at each storefront, judged from several lists at once.

  python3 places.py get    download the license, inspection and storefront lists into the work folder
  python3 places.py        weigh them and write work/places.pkl (restock.py or pack.py puts the result on the map)

A shop needs evidence. Current licenses and permits count most, then map entries by how often their source turned out to be right,
measured against shops the city inspected. Closures, dead chains and missing permits (a restaurant cannot open without one) count against it.
Storefronts the city has on file but nobody names are kept without a name; vacant ones are marked vacant."""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
import collections,csv,re,math,unicodedata,zlib
SH=D+'shops/'
if sys.argv[1:]==['get']:
    import requests
    os.makedirs(SH,exist_ok=True);N='data.ny.gov';C='data.cityofnewyork.us';z=lambda f:' or '.join(f"{f} like '{q}%'" for q in(100,101,102))
    for n,h,i,w in(('food',N,'9a8c-vfzj',"upper(county)='NEW YORK'"),('liquor',N,'9s3h-dpkz',"upper(premisescounty)='NEW YORK'"),('liquor_off',N,'6dg3-2z7i',"upper(premises_county)='NEW YORK' and expiration_date>='2021-01-01'"),('salon',N,'y3u4-jbgh',z('business_zip')),
        ('lottery',N,'2vvn-pdyi',z('zip')),('tobacco',N,'55xf-9jat',z('phys_zip_5_adr')),('ocm',N,'jskf-tt3q',"upper(county)='NEW YORK'"),('dcwp',C,'w7w3-xahh',"address_borough='Manhattan'"),
        ('insp',C,'jzhd-m6uv',"borough='Manhattan' and date_of_occurrence>='2025-01-01'"),('addr',C,'uf93-f8nk',"boroughcode='1'"),('front',C,'92iy-9c3n',"borough='MANHATTAN' and reporting_year>='2023'")):
        r=requests.get(f'https://{h}/resource/{i}.csv',params={'$where':w,'$limit':300000,**({'$select':'house_number,house_number_suffix,full_street_name,bin,the_geom'} if n=='addr' else {})},timeout=300);r.raise_for_status();open(SH+n+'.csv','wb').write(r.content);print(n,r.content.count(b'\n'),flush=True)
    r=requests.get('https://api.fdic.gov/banks/locations',params=dict(filters='STALP:NY AND COUNTY:"New York"',fields='NAME,OFFNAME,ADDRESS,LATITUDE,LONGITUDE,SERVTYPE',limit=5000),timeout=120);r.raise_for_status();open(SH+'fdic.json','wb').write(r.content);sys.exit()
import duckdb,osmium
from rapidfuzz import fuzz
rd=lambda n:list(csv.DictReader(open(SH+n+'.csv',encoding='utf-8')))
fs=load('buildings');bg=geoms(fs);bt=shapely.STRtree(bg);binx={}
for i,f in enumerate(fs):
    b=f['properties']['bin']
    if b not in binx or bg[i].area>bg[binx[b]].area:binx[b]=i
W=pickle.load(open(D+'work/ground.pkl','rb'))
G=['food','cafe','bar','grocery','clothing','beauty','pharmacy','bank','laundry','electronics','home','culture','hotel','fitness','gallery','shop','school','worship','health','civic','sweets','unnamed','vacant']
g=G.index
# --- addresses
ORD=dict(FIRST=1,SECOND=2,THIRD=3,FOURTH=4,FIFTH=5,SIXTH=6,SEVENTH=7,EIGHTH=8,NINTH=9,TENTH=10,ELEVENTH=11,TWELFTH=12)
AB=dict(WEST='W',EAST='E',NORTH='N',SOUTH='S',STREET='ST',STR='ST',AVENUE='AVE',AV='AVE',PLACE='PL',SQUARE='SQ',BOULEVARD='BLVD',ROAD='RD',DRIVE='DR',LANE='LN',SAINT='ST',PLAZA='PLZ',TERRACE='TER',CIRCLE='CIR',ALLEY='ALY',JUNIOR='JR',**{k:str(v) for k,v in ORD.items()})
def st(a):
    a=unicodedata.normalize('NFKD',(a or '').upper()).encode('ascii','ignore').decode();a=re.sub(r"[.']",'',a);a=re.split(r',|#|\(|\b(?:SUITE|STE|FLOOR|FL|UNIT|APT|ROOM|RM|STORE|GROUND|LOBBY|BSMT|BASEMENT|LEVEL|SPACE|SHOP|BET|BTWN|AKA)\b',a)[0]
    t=[AB.get(w,re.sub(r'^(\d+)(ST|ND|RD|TH)$',r'\1',w)) for w in re.sub(r'[^A-Z0-9 ]',' ',a).split()];a=' '.join(t)
    a=re.sub(r'^(6 AVE|AVE OF (THE )?AMER\w*).*','AVE OF THE AMERICAS',a);a=re.sub(r'^(MALCOLM X BLVD|LENOX).*','LENOX AVE',a);a=re.sub(r'^(FREDERICK|FRED) DOUG\w*.*','FREDERICK DOUGLASS BLVD',a);a=re.sub(r'^(ADAM|A) C\w* POWELL.*|^ACP .*','ADAM CLAYTON POWELL JR BLVD',a)
    a=re.sub(r'^PARK AVE (S|SOUTH)\b.*','PARK AVE S',a);return re.sub(r'(?<= (ST|PL)) .*$','',a) if not a.startswith('ST ') else a
def ad(num,s=None):
    if s is None:
        m=re.match(r'^\s*(\d+)(?:\s*[-/&]\s*\d+)*\s*([A-Z]\b(?!\s*\d))?\s*(.+)$',(num or '').upper())
        if not m:return None
        num,s=m[1],m[3] if not(m[2] and m[2] in 'EWNS') else m[2]+' '+m[3]
    m=re.match(r'\s*(\d+)',num or '');s=st(s);return (int(m[1]),s) if m and s else None
pt=lambda q:[float(v) for v in re.findall(r'-?[\d.]+',q)] if q else None
A={};L=rd('addr');xy=ll(np.array([pt(r['the_geom']) for r in L]))
for r,q in zip(L,xy):
    k=ad(r['house_number'],r['full_street_name'])
    if k and k not in A and r['bin'] in binx:A[k]=(binx[r['bin']],*q)
def near(k):   # a number between two known doors on the same side
    for d in(0,2,-2,4,-4):
        if k and (k[0]+d,k[1]) in A:return A[k[0]+d,k[1]]
# --- names
LEGAL=r"(?<!&)(?<!\band)[\s,]+(INC|INCORPORATED|LLC|L\.L\.C|LTD|CORP|CORPORATION|CO|COMPANY|LP|LLP|PLLC|PC|P\.C)\.?$"
def clean(s):
    s=re.sub(r'\s+',' ',s or '').strip(' ,.-');n=None
    while n!=s:n=s;s=re.sub(LEGAL,'',s,flags=re.I).strip(' ,.-')
    s=re.sub(r'\s*#\s*\d+\w*$|\s+(STORE|NO\.?)\s*#?\s*\d+$|\s+\d{4,}$','',s,flags=re.I)
    if s.isupper() and len(s)>4:s=re.sub(r'\b(\d+)(ST|ND|RD|TH)\b',lambda m:m[1]+m[2].lower(),s);s=re.sub(r"[A-Za-z]+(['’][A-Za-z]+)?",lambda m:m.group(0) if len(m.group(0))<4 and not re.search('[AEIOUY]',m.group(0)) else m.group(0).capitalize(),s);s=re.sub(r'\b(Nyc|Ny|Usa|Llc|Bbq|Cvs|Atm)\b',lambda m:m.group(0).upper(),s);s=re.sub(r"(['’])S\b",r'\1s',s)
    return s[:42].strip()
def key(s):
    s=unicodedata.normalize('NFKD',s.lower().replace("'",'').replace('’','')).encode('ascii','ignore').decode() or s.lower();k=re.sub(r"\b(the|inc|llc|nyc|new york|ny|corp|co|ltd|restaurant|cafe|store|shop|and|of)\b|[^a-z0-9 ]",' ',s);k=re.sub(r'\s+',' ',k).strip();return k or s.strip()
KIND=set('deli grocery market food foods mart convenience gourmet mini express wine wines liquor liquors spirits salon nail nails hair spa barber barbershop beauty laundromat laundry cleaners cleaner smoke vape pharmacy pizza bar grill kitchen coffee bakery studio'.split())
def same(a,b):
    if a==b:return True
    p,q=set(a.split())-KIND,set(b.split())-KIND;c=lambda w:sum(map(len,w))
    if not p or not q:return False
    return fuzz.ratio(a,b)>88 or fuzz.token_sort_ratio(' '.join(sorted(p)),' '.join(sorted(q)))>88 or c(p&q)>=.6*max(c(p),c(q)) and c(p&q)>3 or min(len(p),len(q))>1 and (p<=q or q<=p)
BR=[]
if os.path.exists(REPO+'/data/logos.json'):
    for b in json.load(open(REPO+'/data/logos.json'))['brands']:
        for a in b[0]:BR.append((' '.join(re.sub(r"[^a-z0-9& ]",' ',a.lower().replace("'",'').replace('’','')).split()),b[0][0],set(b[0])))
BX=collections.defaultdict(list)
for a in BR:BX[a[0].split()[0] if a[0] else ''].append(a)
TAIL=set('store stores coffee company co pharmacy bank restaurant restaurants nyc ny new york usa us inc llc corp retail shop shops outlet boutique location louisiana kitchen cantina supermarket supermarkets mobility national baskin robbins fifth avenue broadway express soho reserve financial center flagship na atm branch hamburgers donuts wireless by dealer authorized retailer cafe sandwiches pizza'.split())
def brand(n):   # "STARBUCKS COFFEE #7826" is a Starbucks, and gets its sign
    t=re.sub(r"[^a-z0-9& ]",' ',re.sub(r'#\s*\w+','',n.lower().replace("'",'').replace('’',''))).split()
    while t and (t[-1].isdigit() or t[-1] in('inc','llc','corp','the')):t.pop()
    for a,m,al in sorted(BX.get(t[0] if t else '-',()),key=lambda q:-len(q[0])):
        k=a.split()
        if n in al:return n
        if t[:len(k)]==k and all(w in TAIL or w.isdigit() for w in t[len(k):]) and (len(a)>3 or len(t)==len(k)):return m
    return n
DEAD=re.compile(r"^(radio ?shack|payless|sprint\b|td ameritrade|barneys|party city|forever 21|rite aid|topshop|henri bendel|papyrus|modell'?s sporting|bed bath|buy ?buy ?baby|kmart|pier 1( |$)|joann( |$)|dean & deluca|gymboree|flywheel|maison kayser|lord & taylor|opening ceremony|charming charlie|toys r us|babies r us|harmon face|harmon health|new york & company|aeropostale|crumbs bake|cosi$|rue ?21|century 21 department|soulcycle to go|virgin megastore|borders$|blockbuster|circuit city|american apparel|filene|daffy|coldwater|bebe$|wet seal|nine west$|kidville|citarella to go|metropcs|ny sports club express|loehmann|bank of new york$|washington mutual|wachovia|commerce bank$|sovereign bank|banco popular$|first republic|signature bank|north fork)",re.I)
# drop boxes, machines and counters inside other stores are not shops
JUNK=re.compile(r"^(store|shop|atm|restaurant|vacant|n/?a|none|unknown|tbd|counter service|sushi &?)$|vinted|ecoatm|access point|jcdecaux|coinstar|bitcoin|amazon (hub|locker)|parcel|drop ?box|luxottica retail|fedex (staffed|onsite|drop)|vending|citi ?bike|charging station|\\blocker|western union|moneygram|propane|redbox|online only|delivery only|corporate office|headquarters|self.?storage unit",re.I)
# --- candidates: name, group, position, building, address, evidence
P=[]
def add(n,gr,x,y,b,a,e,off=0,weak=0,src=''):
    n=brand(clean(n))
    if len(n)<2 or JUNK.search(n) or re.fullmatch(r'[\d\W]+|.*\b\d+ (EAST|WEST|E|W)? ?\d*(ST|ND|RD|TH)?.*(LLC|REALTY|OWNER).*',n,re.I) or b is None:return
    P.append(dict(n=n,g=g(gr),x=x,y=y,b=b,a=a,e={src:e},off=off,weak=weak,k=key(n)))
def official(R,name,adr,gr,src,e=3,xy_=None,bin_=None):
    # locate by address; fall back on the point the list gives
    Q=[(r,adr(r)) for r in R];c=[xy_(r) if xy_ else None for r,_ in Q];q=ll(np.array([v if v else (-74.1,40.6) for v in c]));hit=lost=0
    ni=dict(zip(*bt.query_nearest(shapely.points(q),max_distance=25,all_matches=False)))
    for i,(r,a) in enumerate(Q):
        n,w=name(r);z=near(a) if a else None;b=binx.get(bin_(r)) if bin_ else None
        if not n:continue
        if z and (b is None or z[0]==b):b,x,y=z
        elif b is not None:c_=bg[b].representative_point();x,y=(q[i] if c[i] else (c_.x,c_.y))
        elif c[i] and i in ni:b=int(ni[i]);x,y=q[i]
        else:lost+=1;continue
        k=gr(r) if callable(gr) else gr
        if k:hit+=1;add(n,k,x,y,b,a,e(r) if callable(e) else e,1,w,src)
    print(f'{src}: {hit} placed, {lost} without a building',flush=True)
LG=re.compile(LEGAL,re.I);nmw=lambda dba,legal:(dba,0) if (dba or '').strip() else (legal,1 if LG.search((legal or '').strip()) else 0) if not re.search(r'HOLDING|REALTY|HOSPITALITY|MANAGEMENT|VENTURES|ENTERPRISE|ASSOCIATES|OPERATING|PARTNERS|GROUP',legal or '',re.I) else ('',1)
ownnm=lambda n:(n,1 if LG.search(n or '') else 0)
wkt=lambda f:lambda r:pt(r.get(f));lal=lambda r:[float(r['longitude']),float(r['latitude'])] if r.get('latitude') and float(r['latitude'])>1 else None
# restaurants: the permit list is complete, so it decides every restaurant, cafe and bar
rs={}
for r in load('restaurants'):
    k=r['camis']
    if k not in rs or r.get('inspection_date','')>rs[k].get('inspection_date',''):rs[k]=r
rl=[r for r in rs.values() if r.get('dba') and 'closed' not in (r.get('action') or '').lower().replace('re-closed','closed')]
bk=('Bakery Products/Desserts','Donuts','Frozen Desserts','Bottled Beverages')
official(rl,lambda r:(r['dba'],0),lambda r:ad(r.get('building'),r.get('street')),lambda r:'cafe' if (r.get('cuisine_description') or '')=='Coffee/Tea' else 'sweets' if any((r.get('cuisine_description') or '').startswith(b[:5]) for b in bk) else 'food','permit',lambda r:.9 if r.get('inspection_date','').startswith('1900') else 3,lal,lambda r:r.get('bin'))
official(rd('food'),lambda r:nmw(r['dba_name'],r['entity_name']) if not LG.search(r['dba_name'] or '') else (r['dba_name'],1),lambda r:ad(r['street_number'],r['street_name']),lambda r:'pharmacy' if re.search(r'\bCVS|DUANE|WALGREEN|PHARM|DRUG',r['dba_name'] or r['entity_name']) else 'sweets' if re.search('BAKER|PASTR|CHOCOL|CAND|CAKE|ICE CREAM',r['dba_name'] or '') else 'grocery','food store',2.5,wkt('georeference'))
LQ={'Grocery Store':'grocery','Liquor Store':'grocery','Wine Store':'grocery','Drug Store':'pharmacy','Hotel':'hotel','Restaurant':'food','Food & Beverage Business':'bar','Cabaret':'bar','Night Club':'bar','Legitimate theatre':'culture','Legitimate Theatre':'culture','Restaurant Brewer':'bar'}
official([r for r in rd('liquor') if r['description'] in LQ],lambda r:nmw(r['dba'],r['legalname'] if LQ[r['description']] in('grocery','pharmacy') else ''),lambda r:ad(r['actualaddressofpremises']),lambda r:LQ[r['description']],'liquor',lambda r:3 if LQ[r['description']] in('grocery','pharmacy') else 1.5,wkt('georeference'))
official([r for r in rd('salon') if r['license_type'] in('DOSAEBUSINESS','DOSBARSHOPOWNER')],lambda r:ownnm(r['business_name']),lambda r:ad(r['business_address_1']),'beauty','salon',2,wkt('georeference'))
official(rd('tobacco'),lambda r:ownnm(r['last_or_bus_name']),lambda r:ad(r['phys_ln_2_adr']),lambda r:'pharmacy' if re.search('PHARM|DRUG|DUANE|CVS',r['last_or_bus_name']) else 'shop' if re.search('SMOKE|VAPE|TOBAC|CIGAR',r['last_or_bus_name']) else 'grocery','tobacco',2.5,wkt('georeference'))
official(rd('lottery'),lambda r:ownnm(r['name']),lambda r:ad(r['street']),'grocery','lottery',2.5,lal)
official([r for r in rd('ocm') if 'Retail' in r['license_type']+r['license_type_code'] and r['operational_status']=='Active'],lambda r:nmw(r['dba'],r['entity_name']),lambda r:ad(r['address_line_1']),'shop','cannabis',3)
DC={'Tobacco Retail Dealer':'grocery','Electronic Cigarette Dealer':'shop','Electronics':'electronics','Electronics Store':'electronics','Electronic & Home Appliance Service Dealer':'electronics','Laundries':'laundry','Pawnbroker':'shop','Secondhand Dealer - General':'shop','Hotel':'hotel','Stoop Line Stand':'grocery'}
dc=rd('dcwp');official([r for r in dc if r['business_category'] in DC and r['license_status'] in('Active','Ready for Renewal') and r['license_type']=='Premises'],lambda r:nmw(r['dba_trade_name'],r['business_name']),lambda r:ad(r['address_building'],r['address_street_name']),lambda r:DC[r['business_category']],'city license',2.5,lal,lambda r:r['bin'])
fd=[r['data'] for r in json.load(open(SH+'fdic.json'))['data']];official([r for r in fd if r['SERVTYPE'] in(11,12,23)],lambda r:({'JPMorgan Chase Bank':'Chase','Citibank':'Citibank','Bank of America':'Bank of America','TD Bank':'TD Bank','Capital One':'Capital One','Wells Fargo Bank':'Wells Fargo','HSBC Bank USA':'HSBC','Manufacturers and Traders Trust Company':'M&T Bank','Santander Bank':'Santander','PNC Bank':'PNC Bank'}.get(re.sub(', National Association|, N\\.A\\.','',r['NAME']),re.sub(', National Association|, N\\.A\\.','',r['NAME'])),0),lambda r:ad(r['ADDRESS']),'bank','bank branch',3,lambda r:[r['LONGITUDE'],r['LATITUDE']] if r.get('LATITUDE') else None)
# city inspections: someone stood in the shop, or found it gone
IC=(('Grocery|Supermarket|Stoop','grocery'),('Tobacco','grocery'),('Cigarette|Misc|Secondhand|Jewelry|Pawn|Megastore|Retail Store|Micromob','shop'),('Salon','beauty'),('Apparel','clothing'),('Laundry|Dry Clean|Laundries','laundry'),('Restaurant|Cafe','food'),('Electronic','electronics'),('Drug','pharmacy'),('Hardware|Furniture|Floor','home'),('^Hotel','hotel'))
icat=lambda c:next((v for k,v in IC if re.search(k,c)),None);ins={}
for r in rd('insp'):
    k=r['business_unique_id'] or r['business_name']+r['bin']
    if os.environ.get('HOLDOUT') and zlib.crc32((r['business_unique_id'] or r['business_name']).encode())%2:continue   # leave half out, to grade the result
    if k not in ins or r['date_of_occurrence']>ins[k]['date_of_occurrence']:ins[k]=r
UP=('No Violation Issued','Violation Issued','Pass','Warning','No Warning Issued','Fail','Re-inspection')
official([r for r in ins.values() if r['inspection_status'] in UP and icat(r['business_category'])],lambda r:nmw(r['dba_trade_name'],r['business_name']),lambda r:ad(r['building_no'],r['street_1']),lambda r:icat(r['business_category']),'inspection',lambda r:3 if r['date_of_occurrence']>='2026' else 1.6,lal,lambda r:r['bin'])
GONE=collections.defaultdict(list)   # building -> names known to have closed
for r in ins.values():
    if r['inspection_status']=='Out of Business' and r['bin'] in binx:GONE[binx[r['bin']]]+=[(key(clean(n)),4) for n in(r['business_name'],r['dba_trade_name']) if n]
for r in dc:
    if r['license_status'] in('Surrendered','Close','Revoked','Out of Business') and r['bin'] in binx:GONE[binx[r['bin']]]+=[(key(clean(n)),2) for n in(r['business_name'],r['dba_trade_name']) if n]
for r in rd('liquor_off'):
    z=near(ad(r['actual_address_of_premises']))
    if z:GONE[z[0]]+=[(key(clean(n)),1.5) for n in(r['dba'],) if n]
# OpenStreetMap, weighted by how recently someone touched the entry
sh=dict(convenience='grocery',supermarket='grocery',deli='grocery',greengrocer='grocery',butcher='grocery',seafood='grocery',alcohol='grocery',wine='grocery',cheese='grocery',bakery='sweets',pastry='sweets',confectionery='sweets',chocolate='sweets',clothes='clothing',shoes='clothing',jewelry='clothing',bag='clothing',fashion_accessories='clothing',watches='clothing',tailor='clothing',boutique='clothing',department_store='clothing',hairdresser='beauty',beauty='beauty',cosmetics='beauty',massage='beauty',tattoo='beauty',perfumery='beauty',chemist='pharmacy',optician='health',medical_supply='health',laundry='laundry',dry_cleaning='laundry',mobile_phone='electronics',electronics='electronics',computer='electronics',furniture='home',hardware='home',houseware='home',kitchen='home',interior_decoration='home',doityourself='home',florist='home',carpet='home',lighting='home',art='gallery',coffee='cafe',tea='cafe')
am=dict(restaurant='food',fast_food='food',cafe='cafe',bar='bar',pub='bar',nightclub='bar',ice_cream='sweets',bank='bank',pharmacy='pharmacy',cinema='culture',theatre='culture',library='civic',post_office='civic',police='civic',fire_station='civic',townhall='civic',courthouse='civic',place_of_worship='worship',school='school',university='school',college='school',kindergarten='school',clinic='health',doctors='health',dentist='health',hospital='health',veterinary='health',arts_centre='culture',community_centre='civic',biergarten='bar',events_venue='culture')
to=dict(hotel='hotel',hostel='hotel',museum='culture',gallery='gallery');le=dict(fitness_centre='fitness',sports_centre='fitness',dance='fitness',bowling_alley='culture')
def ogrp(t):
    s=t.get('shop')
    if s and s not in('vacant','no'):return sh.get(s,'shop')
    for k,m in(('amenity',am),('tourism',to),('leisure',le)):
        if t.get(k) in m:return m[t[k]]
YR={}
class Y(osmium.SimpleHandler):
    def f(s,o):
        n=o.tags.get('name')
        if n and any(k in o.tags for k in('shop','amenity','tourism','leisure')):YR[n]=max(YR.get(n,0),max(o.timestamp.year,int((re.match(r'\d{4}',o.tags.get('check_date','')) or [0])[0])))
    def node(s,o):
        n=o.tags.get('name')
        if n and any(k in o.tags for k in('shop','amenity','tourism','leisure')):YR[n,round(o.location.lon,5),round(o.location.lat,5)]=max(o.timestamp.year,int((re.match(r'\d{4}',o.tags.get('check_date','')) or [0])[0]))
    way=f;relation=f
Y().apply_file(D+'osm/ny.osm.pbf')
R=pickle.load(open(D+'osm/r.pkl','rb'));oe=lambda y:1.0 if y>=2025 else .8 if y==2024 else .5 if y>=2021 else 0
BLT=('school','worship','civic','culture','hotel')   # places in their own buildings, not shops
def oadd(xy,t,yr):
    n=t.get('name') or t.get('brand');gr=ogrp(t);lv=t.get('level','0').split(';')[0]
    if not n or not gr or lv.lstrip('-').isdigit() and (int(lv)>1 or int(lv)<0 and gr not in('bar','food')):return
    a=ad(t.get('addr:housenumber',''),t.get('addr:street')) if t.get('addr:street') else None
    return [t.get('name:en') or n,gr,*xy,None,a,1.0 if gr in BLT else oe(yr)]
O=[];nd=[(l,t) for l,t in R['node'] if ogrp(t)];xy=ll(np.array([l for l,t in nd]))
for q,(l,t) in zip(xy,nd):O.append(oadd(q,t,YR.get((t.get('name'),round(l[0],5),round(l[1],5)),2020)))
ar=[(a[0],a[1]) for k in('bld','area','part') for a in R[k] if ogrp(a[1]) and a[1].get('name')]
c=shapely.point_on_surface(shapely.make_valid(g_ll(shapely.from_wkb([a[0] for a in ar]))))
for q,(l,t) in zip(c,ar):O.append(oadd((q.x,q.y),t,YR.get(t.get('name'),2020)))
# Overture Maps, weighted by where each entry came from. Its Microsoft entries are mostly long gone.
ov={'fashion_and_apparel_store':'clothing','personal_or_beauty_service':'beauty','food_and_beverage_store':'grocery','hardware_home_and_garden_store':'home','art_gallery':'gallery','electronics_store':'electronics','bank_or_credit_union':'bank','laundry_service':'laundry','gym':'fitness','fitness_studio':'fitness','flowers_and_gifts_store':'shop','sport_or_fitness_facility':'fitness','hotel':'hotel','pharmacy_and_drug_store':'pharmacy','personal_care_and_beauty_store':'beauty','second_hand_store':'clothing','specialty_store':'shop','books_music_and_video_store':'shop','arts_crafts_and_hobby_store':'shop','convenience_store':'grocery','sporting_goods_store':'shop','office_supply_store':'shop','discount_store':'shop','department_store':'clothing','toys_and_games_store':'shop','musical_instrument_and_pro_audio_store':'shop','animal_and_pet_store':'shop','museum':'culture','theatre_venue':'culture','music_venue':'culture','movie_theater':'culture','library':'civic','vision_or_eye_care_clinic':'health','smoothie_juice_bar':'cafe','bar':'bar','shipping_or_delivery_service':'shop'}
def oe2(src,conf,stt):
    if stt in('permanently_closed','temporarily_closed'):return -2
    s=set(src)-{'Overture','Overture-signals'};sig='Overture-signals' in src;e=0
    if 'meta' in s:e+=1 if conf>=.9 else .2 if conf>=.8 else -.3
    if 'BrightQuery' in s:e+=.35 if conf>=.9 else -.1 if conf>=.6 else -1
    if 'Foursquare' in s:e+=-.7 if sig and conf>=.85 else .2 if conf>=.7 else -.6
    if 'Microsoft' in s:e-=.8
    if s-{'meta','BrightQuery','Foursquare','Microsoft'}:e+=1.2   # published by the chains themselves
    return e
for n,bc,cf,a,x,y,s,q in duckdb.sql(f"select name,bcat,confidence,addr,x,y,src,operating_status from '{D}overture/places.parquet' where confidence>=.55 and name is not null and x between -74.03 and -73.905 and y between 40.68 and 40.882").fetchall():
    if bc in ov and re.match(r'^\s*\d',a or ''):O.append([n,ov[bc],x,y,'ov',ad(a),oe2(s,cf,q)])
O=[o for o in O if o];i=[k for k,o in enumerate(O) if o[4]=='ov'];q=ll(np.array([[O[k][2],O[k][3]] for k in i]))
for k,v in zip(i,q):O[k][2:4]=v
bi=dict(zip(*bt.query_nearest(shapely.points([[o[2],o[3]] for o in O]),max_distance=16,all_matches=False)))
for i,(n,gr,x,y,s,a,e) in enumerate(O):
    b=int(bi[i]) if i in bi else None;z=near(a)
    if s and z and math.hypot(z[1]-x,z[2]-y)<180:   # trust the written address over the dropped pin
        if z[0]!=b:b,x,y=z
    add(n,gr,x,y,b,a,e,0,0,'overture' if s else 'osm')
print('entries',len(P),collections.Counter(k for p in P for k in p['e']),flush=True)
# --- one shop per name and place, adding up the evidence
FOOD={g(k) for k in('food','cafe','bar','sweets')};GRO=g('grocery')
P.sort(key=lambda p:(p['weak'],'osm' not in p['e'],-max(p['e'].values())));gx=collections.defaultdict(list);keep=[]
for p in P:
    cx,cy=int(p['x']//45),int(p['y']//45);hit=None
    for i in(-1,0,1):
        for j in(-1,0,1):
            for q in gx[cx+i,cy+j]:
                if (q['b']==p['b'] or math.hypot(q['x']-p['x'],q['y']-p['y'])<45) and (p['k']==q['k'] or not('permit' in p['e'] and 'permit' in q['e'] or p['off'] and q['off'] and p['b']!=q['b']) and same(p['k'],q['k'])):hit=q;break
            if hit:break
        if hit:break
    if hit:
        for k,v in p['e'].items():hit['e'][k]=max(hit['e'].get(k,-9),v)
        if p['off']:
            if not hit['off']:
                hit['off']=1;hit['a']=p['a'] or hit['a']
                if 'osm' not in hit['e']:hit['b'],hit['x'],hit['y']=p['b'],p['x'],p['y']
        if hit['n'].isupper() and not p['n'].isupper():hit['n']=p['n']
        continue
    gx[cx,cy].append(p);keep.append(p)
byb=collections.defaultdict(list)
for p in keep:byb[p['b']].append(p)
# same counter, two paperwork names: a company name beside a real shop name at one address is the same shop
# (not when both hold the same kind of license, and not when the company name says what the shop is and only the web says otherwise)
dr=0;SAYS=re.compile(r"\b(deli|grocery|market|convenience|mart|nails?|salon|barber\w*|hair|beauty|spa|cleaners?|laundr\w*|laundromat|pharmacy|chemists?|smoke|vape|jewel\w*|diamonds?|wines?|liquors?|opti\w+|hardware|flor\w+|flowers?|bakery|pizza|cafe|coffee|newsstand|news|gifts?|souvenirs?|wireless|mobile|electronics|boutique|fashions?|shoes?|bikes?|cycles?|tailors?|framing|candy|tobacco|cigars?|thrift|toys|books?|furniture|rugs?|luggage|perfumes?|watch\w*)\b",re.I)
PAPER={'inspection','salon','permit','food store','tobacco','lottery','cannabis','liquor','city license'}
def sameshop(p,q):
    if q is p or q.get('x_') or q['a']!=p['a'] or set(p['e'])&set(q['e'])&PAPER:return False
    G2={q['g'],p['g']}
    if len(G2)>1 and not(G2<=FOOD|{GRO} or G2=={GRO,g('shop')}):return False
    says=SAYS.search(p['n']) and not re.match(r'\d',p['n'])
    if q['weak']:return not says and sum(q['e'].values())>=sum(p['e'].values())
    return not says or q['off'] or 'osm' in q['e']
for ps in byb.values():
    for p in ps:
        if p['weak'] and p['a']:
            q=next((q for q in ps if not q['weak'] and sameshop(p,q)),None) or next((q for q in ps if q['weak'] and sameshop(p,q)),None)
            if q:q['e'].update({k:max(v,q['e'].get(k,-9)) for k,v in p['e'].items()});p['x_']=1;q['off']=1;dr+=1
# --- the city's storefront registry: how many shops each building has, and which are empty
fr=rd('front');yr=max(y for y,n in collections.Counter(r['reporting_year'] for r in fr).items() if n>15000);OC=collections.defaultdict(list);VA=collections.defaultdict(list)
for r in fr:
    if r['reporting_year']==yr and r['bin'] in binx:(VA if 'YES' in(r['vacant_on_12_31'],r['vacant_6_30_or_date_sold']) else OC)[binx[r['bin']]].append(ad(r['property_street_address_or']))
print('storefront registry',yr,'occupied',sum(map(len,OC.values())),'vacant',sum(map(len,VA.values())))
def score(p):
    e=p['e'];s=sum(e.values());f=max([v for k,v in GONE.get(p['b'],()) if same(k,p['k'])],default=0);maps=max(0,e.get('osm',0))+max(0,e.get('overture',0))
    if DEAD.match(p['n']):return -9
    if p['off'] and f==4 and not{'permit','inspection','bank branch'}&set(e):return maps-1.5   # an inspector found it gone, the license just has not lapsed
    if not p['off']:
        s-=f
        if p['b'] in VA and p['b'] not in OC and p['g'] not in{g(k) for k in BLT}:s-=.8   # the owner reported every storefront here empty
        if p['g'] in FOOD:s-=2.6
        elif p['g']==g('bank'):s-=2 if not re.search('credit union|federal|exchange|check',p['n'],re.I) else 0
        elif p['g']==GRO:s-=1.6 if re.search(r'wine|liquor|spirits',p['n'],re.I) else .5
        elif p['g']==g('hotel'):s-=.4
        elif p['g']==g('beauty') and re.search(r'\b(nails?|hair|barber\w*|salon)\b',p['n'],re.I):s-=.8
    return s
for p in keep:p['s']=score(p)
MIN=float(os.environ.get('MIN',.3));NOF={g(k) for k in(*BLT,'health','fitness')};CNT=collections.Counter();final=[];card=[];blank=[]
for b in set(byb)|set(OC)|set(VA):
    ps=sorted((p for p in byb.get(b,()) if not p.get('x_')),key=lambda p:-p['s']);own=[p for p in ps if p['g'] in {g(k) for k in BLT}];sh_=[p for p in ps if p not in own];n=len(OC.get(b,()));CNT['dropped']+=sum(p['s']<MIN for p in ps)
    final+=[p for p in own if p['s']>=MIN]
    sure=[p for p in sh_ if p['s']>=MIN and (p['off'] or 'osm' in p['e'])];more=[p for p in sh_ if p['s']>=MIN and p not in sure];late=[p for p in sh_ if -.2<=p['s']<MIN and p['g'] not in FOOD]
    room=max(0,n-len(sure)) if b in OC or b in VA else sum(p['s']>=.9 and p['g'] not in NOF for p in more)
    pick=sure+more[:room];card+=more[room:]
    if len(pick)<n:k=late[:n-len(pick)];pick+=k;CNT['kept to fill a known storefront']+=len(k)
    final+=pick
    if len(pick)<n:blank+=[('unnamed',b,a) for a in OC[b][len(pick):]]
    if b in VA:blank+=[('vacant',b,a) for a in VA[b][max(0,len(pick)-n):]]   # more shops than expected: some empty ones have let
print('shops',len(final),'listed on the card only',len(card),'unnamed or vacant fronts',collections.Counter(k for k,_,_ in blank),dict(CNT),'merged paperwork names',dr)
keep=[(0 if p['off'] or 'osm' in p['e'] else 1,p['n'],p['g'],p['x'],p['y'],p['b'],p['a'][1] if p['a'] else None) for p in final]
for k,b,a in blank:
    z=near(a);c=bg[b].representative_point();x,y=z[1:] if z and z[0]==b else (c.x,c.y);keep.append((2,'',g(k),x,y,b,a[1] if a else None))
# --- frontage edges
cl=[f for f in load('centerline') if str(f['properties'].get('boroughcode') or f['properties'].get('borocode') or '1')=='1' and f['properties'].get('rw_type') in('1','2','3','10','6','5',None)]
cg=geoms(cl);ct=shapely.STRtree(cg);cn=[st(f['properties'].get('full_street_name') or '') for f in cl]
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
over=[p for p in over if p[1]]+[(3,p['n'],p['g'],p['x'],p['y'],p['b'],None) for p in card]
print('storefronts',len(OUT),'listed on the card only',len(over));print(collections.Counter(G[o[1]] for o in OUT))
pickle.dump(dict(G=G,out=OUT,over=[(p[1],p[2],p[3],p[4],p[5]) for p in over]),open(os.environ.get('PLACES_OUT') or D+'work/places.pkl','wb'))

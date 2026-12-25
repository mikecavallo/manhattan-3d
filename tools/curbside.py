"""Curbside: where cars can park, and which buildings stand behind a sidewalk shed.

  python curbside.py get     download the parking signs and shed permits
  python curbside.py         write data/st/<block>.json (parking spots) and data/sheds.json

A spot is on the map when the nearest sign on that curb allows parking at least part of the day,
it is clear of crosswalks and hydrants, and the roadway is wide enough next to the traffic lanes."""
import sys,json,glob,math,os,re,urllib.parse,urllib.request,datetime,collections
import numpy as np
from scipy.spatial import cKDTree
from common import D,REPO,FT,X0,Y0
A='https://data.cityofnewyork.us/resource/'
W=D+'curb/'
def get(ds,where,sel,name):
    out=[];o=0
    while 1:
        u=A+ds+'.json?'+urllib.parse.urlencode({'$where':where,'$select':sel,'$limit':40000,'$offset':o,'$order':':id'})
        r=json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'curl/8'}),timeout=170));out+=r;o+=40000
        if len(r)<40000: break
    json.dump(out,open(W+name,'w'));print(name,len(out))
if sys.argv[1:]==['get']:
    os.makedirs(W,exist_ok=True)
    get('nfid-uabd',"borough='Manhattan'",'sign_description,side_of_street,arrow_direction,sign_x_coord,sign_y_coord,on_street','signs.json')
    get('rbx6-tga4',"borough='Manhattan' and work_type='Sidewalk Shed'",'bin,job_filing_number,issued_date,expired_date,permit_status','sheds.json')
    sys.exit()

# ---- sheds: a building has one when any shed permit on it is still running
today=os.environ.get('TODAY') or datetime.date.today().isoformat()
S=json.load(open(W+'sheds.json'));by=collections.defaultdict(list)
for r in S:
    if r.get('bin') and r.get('issued_date') and r.get('expired_date'): by[r['bin']].append((r['issued_date'][:10],r['expired_date'][:10],r.get('permit_status','')))
sheds={}
for b,L in by.items():
    L.sort()
    if not any(e>=today and 'Signed' not in s for _,e,s in L): continue
    # walk back through permits that follow each other within 120 days: that is how long the shed has stood
    end=max(e for _,e,_ in L);start=today
    for i,e,_ in sorted(L,key=lambda r:r[1],reverse=True):
        gap=(datetime.date.fromisoformat(start)-datetime.date.fromisoformat(e)).days
        if gap<=120: start=min(start,i)
    sheds[b]=[int(start[:4])*100+int(start[5:7]),int(end[:4])*100+int(end[5:7])]
json.dump(sheds,open(REPO+'/data/sheds.json','w'),separators=(',',':'))
yr=sorted((datetime.date.fromisoformat(today).toordinal()-datetime.date(v[0]//100,v[0]%100,1).toordinal())/365.25 for v in sheds.values());print('sheds',len(sheds),'median years up',round(yr[len(yr)//2],1),'over 5 years',sum(y>5 for y in yr),'longest',round(yr[-1],1))

# ---- signs
def kind(t):
    if re.search(r'PAY-BY-CELL|ROUTE PANEL|DESTINATION PANEL|NOT IN EFFECT|NOT AVAILABLE|RIDER|LOCATOR',t) or not t: return None
    if 'BUS STOP' in t or 'NO STOPPING' in t or 'NO STANDING ANYTIME' in t or 'HOTEL' in t or 'TAXI' in t or 'BUS LAYOVER' in t or 'AMBULANCE' in t: return 0
    if 'NO PARKING ANYTIME' in t or 'FIRE' in t: return 0
    if 'TRUCK' in t or 'COMMERCIAL VEHICLES' in t or 'LOADING' in t: return 2
    if 'AUTHORIZED' in t or 'AVO' in t: return 3
    if 'NO STANDING' in t: return 4   # only part of the day
    if 'BROOM' in t or 'HMP' in t or 'NO PARKING' in t or 'METER' in t or 'PARKING' in t: return 1
sg=[]
for s in json.load(open(W+'signs.json')):
    k=kind(s.get('sign_description','').upper())
    if k is None or not s.get('sign_x_coord'): continue
    sg.append(((float(s['sign_x_coord'])-X0)*FT,(float(s['sign_y_coord'])-Y0)*FT,k))
sg=np.array(sg);ST=cKDTree(sg[:,:2]);print('signs used',len(sg),np.bincount(sg[:,2].astype(int)))

roads=json.load(open(REPO+'/data/roads.json'));SKIP=re.compile(r'\b(FDR|Highway|Hwy|Expressway|Ramp|Tunnel|Bridge|Parkway|Transverse|Busway|Center Drive|East Drive|West Drive|Terrace Drive|Harlem River Drive)\b',re.I)
RP=[];RI=[]
for r in roads:
    p=np.cumsum(np.array(r[3:],float).reshape(-1,2),0)/10
    for a,b in zip(p[:-1],p[1:]):
        d=b-a;L=np.hypot(*d)
        if L<.1: continue
        for t in np.arange(0,L,3): RP.append(a+d*t/L);RI.append((d[0]/L,d[1]/L,r[0],r[1],0 if SKIP.search(r[2]) else 1))
RP=np.array(RP);RT=cKDTree(RP);RI=np.array(RI)

def block(f):
    tot=collections.Counter()
    B=json.load(open(f));out={}
    for k,t in B.items():
        if not t.get('l',{}).get('road'): continue
        i,j=map(int,k.split('_'));ox,oy=i*512,j*512
        cr=[]
        for l in t.get('ln',[]):
            if l[0]==3: q=np.cumsum(np.array(l[4:],float).reshape(-1,2),0)/10;cr+=[q[0],q[-1]]
        cr=np.array(cr) if cr else np.zeros((0,2));fu=np.array(t.get('f',[]),float).reshape(-1,4);hy=fu[fu[:,0]==0][:,1:3]/10
        CT=cKDTree(cr) if len(cr) else None;HT=cKDTree(hy) if len(hy) else None;spots=[]
        for poly in t['l']['road']:
            for qi,q in enumerate(poly):
                R=np.cumsum(np.array(q,float).reshape(-1,2),0)/10
                if len(R)<4: continue
                if np.hypot(*(R[0]-R[-1]))<.02: R=R[:-1]
                area=np.sum(R[:,0]*np.roll(R[:,1],-1)-np.roll(R[:,0],-1)*R[:,1])/2
                if abs(area)<30: continue
                sgn=1 if (area>0)==(qi==0) else -1     # road lies to the left of the walk when 1
                P=[];T=[]
                for a,b in zip(R,np.roll(R,-1,0)):
                    e=[(abs(a[c]-v)<.02 and abs(b[c]-v)<.02) for c in (0,1) for v in (0,512)]
                    d=b-a;L=np.hypot(*d)
                    if L<.01: continue
                    if any(e): P.append((np.nan,np.nan));T.append((0,0));continue
                    n=max(1,int(round(L)))
                    for s in range(n): P.append(a+d*s/n);T.append(d/L)
                P=np.array(P);T=np.array(T)
                if len(P)<12: continue
                # smooth the walking direction over 4 m either side; corners show up as a turn
                ok=~np.isnan(P[:,0]);G=np.where(ok[:,None],P,1e6)+[ox,oy]
                K=np.array([np.roll(T,s,0) for s in range(-4,5)]).sum(0);n=np.hypot(K[:,0],K[:,1]);turn=n<8.6
                K/=np.maximum(n,1e-6)[:,None];nx=-K[:,1]*sgn;ny=K[:,0]*sgn       # into the road
                dr,ri=RT.query(G+np.column_stack([nx,ny])*2,distance_upper_bound=26);good=ok&~turn&np.isfinite(dr);ri[~good]=0;I=RI[ri]
                al=np.abs(I[:,0]*K[:,0]+I[:,1]*K[:,1]);c=RP[ri];half=np.abs((c[:,0]-G[:,0])*nx+(c[:,1]-G[:,1])*ny)
                room=half-I[:,3]*1.6;good&=(al>.96)&(I[:,4]>0)&(room>1.7)&(half<17)
                if CT is not None: good&=CT.query(np.where(ok[:,None],P,1e6))[0]>7
                if HT is not None: good&=HT.query(np.where(ok[:,None],P,1e6))[0]>5.2
                ds,si=ST.query(G,k=6,distance_upper_bound=42)
                kd=np.full(len(G),-1)
                for a in np.nonzero(good)[0]:
                    for d,s in zip(ds[a],si[a]):
                        if not np.isfinite(d): break
                        dx=sg[s,0]-G[a,0];dy=sg[s,1]-G[a,1]
                        if abs(dx*nx[a]+dy*ny[a])<4.5: kd[a]=int(sg[s,2]);break      # same curb, not across the street
                rnd=np.random.default_rng((i+60)*4099+(j+90)*17+int(abs(area)))
                a=0;M=len(G)
                while a<M-6:
                    w=good[a:a+6].all() and (kd[a:a+6]!=0).all()
                    if not w: a+=1;continue
                    m=a+3;kk=kd[m];pr={-1:.45,1:.9,2:.6,3:.8,4:.5}[int(kk)];r=rnd.random()
                    if r<pr:
                        x=P[m,0]+nx[m]*1.12;y=P[m,1]+ny[m]*1.12
                        if 0<=x<512 and 0<=y<512:
                            h=math.atan2(I[m,1],I[m,0]);
                            if not I[m,2] and (I[m,0]*ny[m]-I[m,1]*nx[m])<0: h+=math.pi           # two-way street: keep right
                            spots+=[round(x*10),round(y*10),round(math.degrees(h)%360),1 if kk==2 else 0];tot[int(kk)]+=1
                    a+=6
        if spots: out[k]=spots
    if out: json.dump(out,open(REPO+'/data/st/'+os.path.basename(f),'w'),separators=(',',':'))
    return tot
if __name__=='__main__':
    from multiprocessing import Pool
    os.makedirs(REPO+'/data/st',exist_ok=True);F=sorted(glob.glob(REPO+'/data/b/*.json'),key=os.path.getsize,reverse=True)
    with Pool() as p: tot=sum(p.imap_unordered(block,F),collections.Counter())
    print('spots',sum(tot.values()),dict(tot))

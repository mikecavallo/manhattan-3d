"""Rebuild the buildings the city's height file never caught up with.

The footprint file keeps the height of whatever stood on the lot when it was last edited, so a tower finished in 2018
can still be 25 m tall in it. The Department of Buildings' new-building filings have the approved height and floor count,
and the property file has the floors and floor area as built. Where filing and property file agree on the floors, and the
model is far shorter, this redraws the building: a base and a tower that together hold the recorded floor area.
Run `towers.py get` first. Rewrites data/b and search.json in place; running it twice changes nothing.
"""
import json,glob,sys,os,collections,math,random
from common import REPO,D
S=D+'soda/';num=lambda v:float(v) if v not in(None,'') else 0
def get():
    import requests
    os.makedirs(D+'dob',exist_ok=True);u='https://data.cityofnewyork.us/resource/'
    q={'bis':('ic3t-wcy2',"job_type='NB' AND borough='MANHATTAN' AND doc__='01'"),'now':('w9ak-ipjd',"job_type like '%New Building%' AND borough='Manhattan'")}
    for n,(i,w) in q.items():r=requests.get(u+i+'.json',params={'$where':w,'$limit':50000},timeout=300);r.raise_for_status();json.dump(r.json(),open(D+f'dob/{n}.json','w'));print(n,len(r.json()))
GOOD={'R','X','Q','LOC Issued','CO Issued','Permit Entire'}   # permitted, partly permitted, signed off
HAND={1036505:(262.,47),1083718:(152.,42)}                    # 425 Park Avenue, 20 Times Square: published heights
SKIP={1086321,1083861,1000881,1080846}                      # the last is the Art Students League: its lot lists the tower next door
GLASS=[0x8ea9b5,0x7f97a5,0x9db3bd,0x6f8794];SLAB=[0xa9b9c0,0xc8ccca,0x8ea3ad,0xd5d3cb]
def filings():
    J=collections.defaultdict(list);L=collections.defaultdict(list)
    for r in json.load(open(D+'dob/bis.json')):
        h,s=num(r.get('proposed_height')),num(r.get('proposed_no_of_stories'));q=(h,s,r.get('job_status'),bool(r.get('signoff_date')),0)
        if s>2 and s*7<h<s*24:J[r.get('bin__')].append(q);L['1'+r['block'].lstrip('0').zfill(5)+r['lot'].lstrip('0').zfill(4)].append(q)
    for r in json.load(open(D+'dob/now.json')):
        h,s=num(r.get('proposed_height')),num(r.get('proposed_no_of_stories'));q=(h,s,r.get('filing_status'),bool(r.get('signoff_date')),1)
        if s>2 and s*7<h<s*24:J[r.get('bin')].append(q);L[r.get('bbl','')].append(q)
    return J,L
def read(g):   # one (start, end, outer rings) per building
    p=0;out=[]
    while p<len(g):
        a=p;n=g[p];p+=1;px=py=0;R=[]
        for _ in range(n):
            s=g[p];nr=g[p+1];p+=2 if s else 3
            for r in range(nr):
                c=g[p];p+=1;q=[]
                for _ in range(c):px+=g[p];py+=g[p+1];p+=4 if s else 3;q.append((px/20,py/20))
                if r==0 and len(q)>2:R.append(q)
        out.append((a,p,R))
    return out
def write(parts):   # parts: (polygon, base or None for ground, top), metres
    g=[len(parts)];px=py=0
    for P,b,z in parts:
        rs=[P.exterior,*P.interiors];g+=[0,len(rs),int(round(z*10))]
        for r in rs:
            c=list(r.coords)[:-1];g.append(len(c))
            for v in c:x,y=int(round(v[0]*20)),int(round(v[1]*20));g+=[x-px,y-py,0 if b is None else max(1,int(round(b*10)))];px,py=x,y
    return g
def big(P):return max(getattr(P,'geoms',[P]),key=lambda q:q.area)
def shrink(F,a):   # pull the walls in evenly until the plate has area a
    lo,hi=0,40
    for _ in range(26):
        m=(lo+hi)/2;q=F.buffer(-m,join_style=2);ar=big(q).area if not q.is_empty else 0
        if ar>a:lo=m
        else:hi=m
    return big(F.buffer(-lo,join_style=2)).simplify(.25)
def mass(F,e,H,n,gfa,bin_):
    A=F.area;fh=H/n;plate=gfa/n if gfa else A
    if bin_==1088646:   # 56 Leonard Street: stacked, sliding boxes
        r=random.Random(56);o=[];f=0;from shapely.affinity import translate,scale
        while f<n:
            k=min(n-f,4 if f<10 else 2 if f<44 else 1);t=f/n;s=.97 if f<10 else r.uniform(.80,.93) if t<.8 else r.uniform(.52,.80);m=0 if f<10 else 1.3 if t<.8 else 3.4
            q=translate(scale(F,s,s*r.uniform(.96,1.04)),r.uniform(-m,m),r.uniform(-m,m));o.append((big(q),None if f==0 else e+f*fh-.05,e+(f+k)*fh));f+=k
        return o,e+H
    o=[];z=0
    if n>8 and plate<A*.80:
        b=max(1,min(6,round(n*.16)));z=min(b*fh*1.12,H*.4);o.append((F,None,e+z));T=shrink(F,min(A*.86,max(A*.28,130,(gfa-A*.9*b)/(n-b))))
    else:T=F
    if n>26:
        k=e+z+(H-z)*.86;o.append((T,None if not o else e+z,k));U=shrink(T,T.area*.80);o.append((U,k,e+H));T=U
    else:o.append((T,None if not o else e+z,e+H))
    if T.area>160:q=shrink(T,max(40,T.area*.22));o.append((q,e+H,e+H+3.6));return o,e+H+3.6
    return o,e+H
def main():
    from shapely.geometry import Polygon
    from shapely import union_all
    pl={r['bbl'].split('.')[0]:r for r in json.load(open(S+'pluto.json'))};fs=json.load(open(S+'buildings.json'));fs=fs.get('features',fs) if isinstance(fs,dict) else fs
    fb={str(f['properties'].get('bin')):f['properties'] for f in fs};J,L=filings();done=[];left=[]
    lb=lambda q:(q.get('mappluto_bbl') or q.get('base_bbl') or '').split('.')[0];mate=collections.defaultdict(list)
    for fn in glob.glob(REPO+'/data/b/*.json'):
        for t in json.load(open(fn)).values():
            for b in t.get('b',[]):
                if str(b[0]) in fb:mate[lb(fb[str(b[0])])].append((b[0],max(b[7],b[19])/10))
    for fn in glob.glob(REPO+'/data/b/*.json'):
        d=json.load(open(fn));ch=0
        for k,t in d.items():
            new={};seg=None
            for i,b in enumerate(t.get('b',[])):
                q=fb.get(str(b[0]))
                if not q or b[0] in SKIP:continue
                bbl=lb(q);p=pl.get(bbl) or {};fl=num(p.get('numfloors'));top=max(b[7],b[19])/10
                own=J.get(str(b[0]))
                if b[0] in HAND:H,n=HAND[b[0]]
                else:
                    if fl<3 or num(p.get('numbldgs'))>1 and not own:continue
                    c=[x for x in own or L.get(bbl) or [] if x[2] in GOOD and abs(x[1]-fl)<=max(2,fl*.12)]
                    if not c:
                        # no filing: believe the property file when the recorded floor area cannot fit in the height drawn
                        seg=seg or read(t['g']);fp=union_all([Polygon(r).buffer(0) for r in seg[i][2]]).area;need=num(p.get('bldgarea'))*.0929/max(fp,1)
                        if fl>9 and top<fl*2.3:left.append((int(fl),round(top),p.get('address'),p.get('yearbuilt'),b[1],b[0],round(need,1)))
                        if not(fl>=12 and num(p.get('numbldgs'))<=1 and int(num(p.get('yearbuilt')))>=2000 and top<fl*2.3 and need>top/3.3*1.35):continue
                        c=[(fl*3.25/.3048,fl,'',True,0)]
                    c=max(c,key=lambda x:(x[3],x[4],x[0]));H,n=c[0]*.3048,int(c[1])
                    if int(num(p.get('yearbuilt')))<2000 and not c[3] and fl<20:continue
                    if not(top<fl*2.75 and top<H*.8 and H-top>5):continue
                if top>H*.9 or any(x[0]!=b[0] and x[1]>H*.75 for x in mate[bbl]):continue   # or the tower is a record of its own
                seg=seg or read(t['g']);R=[Polygon(r) for r in seg[i][2]];F=union_all([r.buffer(.06,join_style=2) for r in R if r.area>.5])
                F=big(F.buffer(-.06,join_style=2)).simplify(.15)
                if F.area<30:continue
                e=b[8]/10;gfa=num(p.get('bldgarea'))*.0929 if num(p.get('numbldgs'))<=1 else 0;parts,z=mass(F,e,H,n,gfa,b[0]);new[i]=write(parts)
                done.append((round(H-top),round(top),round(H),n,b[1] or p.get('address'),b[0],len(parts)));c0=(p.get('bldgclass') or ' ')[0];y=int(num(p.get('yearbuilt')))
                b[5]=n;b[7]=int(round(H*10));b[19]=int(round((z-e)*10));b[12]=int(round(max(2.4,min(6.5,H/n))*100));ch=1
                if y>=2000 or n>=30:
                    if b[9] not in(5,6,7,4):s=6 if c0 in 'CDRS' else 5;b[9]=s;b[10]=(SLAB if s==6 else GLASS)[b[0]%4]
                    if b[13] and y-b[4]>=20:b[13]=b[14]=0
            if new:
                g=[]
                for i,(a,z,_) in enumerate(seg):g+=new.get(i) or t['g'][a:z]
                t['g']=g
        if ch:json.dump(d,open(fn,'w'),separators=(',',':'),ensure_ascii=False)
    sr=json.load(open(REPO+'/data/search.json'));hh={x[5]:x[2] for x in done}
    for b in sr['b']:
        if b[5] in hh:b[4]=hh[b[5]]
    json.dump(sr,open(REPO+'/data/search.json','w'),separators=(',',':'),ensure_ascii=False)
    done.sort(key=lambda o:-o[0]);print(len(done),'buildings redrawn');[print(*o,sep=' | ') for o in done[:int(sys.argv[1]) if len(sys.argv)>1 else 20]]
    left.sort(key=lambda o:-o[0]);print(len(left),'still short, no matching filing');[print(*o,sep=' | ') for o in left[:40]]
if __name__=='__main__':get() if 'get' in sys.argv else main()

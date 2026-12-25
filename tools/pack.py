import shapely.ops
import sys;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from common import *
from bld import terr,num,osmh,Zt,tx0,ty0,ts
import collections,math,os,re,hashlib,colorsys,zlib
from shapely.geometry import LineString,box,Point
from multiprocessing import Pool
OUT=REPO+'/data/';os.makedirs(OUT,exist_ok=True)
TS=512
def dump(o,p):
    s=json.dumps(o,separators=(',',':'),ensure_ascii=False);open(OUT+p,'w').write(s);return len(s),len(zlib.compress(s.encode(),6))
def tid(x,y):return int(math.floor(x/TS)),int(math.floor(y/TS))
fs=load('buildings');bg=geoms(fs)
pl={};
for r in load('pluto'):pl[r['bbl'].split('.')[0]]=r
lpc={r['bin']:r for r in load('lpc')}
O=pickle.load(open(D+'work/osmb.pkl','rb'));ob,ot=O['ob'],O['ot']
meta,res=pickle.load(open(D+'work/bld.pkl','rb'))
CSS=dict(white=0xf2f0ea,black=0x2b2b2d,grey=0x8d8d8d,gray=0x8d8d8d,red=0x9a4a3a,brown=0x7a5a45,tan=0xc9b08a,beige=0xd8c9a8,yellow=0xd9bd72,blue=0x6f8fae,green=0x6d8a72,silver=0xb5babd,orange=0xb8703f,cream=0xe6dcc0,maroon=0x6a2e2a,darkgray=0x5a5a5a,darkgrey=0x5a5a5a,lightgray=0xc4c4c4,lightgrey=0xc4c4c4)
def col(c):
    if not c:return None
    c=c.strip().lower().split(';')[0]
    if re.fullmatch(r'#[0-9a-f]{6}',c):return int(c[1:],16)
    if re.fullmatch(r'#[0-9a-f]{3}',c):return int(''.join(a*2 for a in c[1:]),16)
    return CSS.get(c)
def jit(c,seed,a=.07):
    h=hashlib.md5(str(seed).encode()).digest();r,g,b=c>>16&255,c>>8&255,c&255
    k=1+(h[0]/255-.5)*2*a;dr=(h[1]/255-.5)*10;f=lambda v:max(0,min(255,int(v)))
    return f(r*k+dr)<<16|f(g*k)<<8|f(b*k-dr)
def pick(l,seed):return l[int(hashlib.md5(('p'+str(seed)).encode()).hexdigest(),16)%len(l)]
# styles: 0 brick 1 rowhouse 2 stone 3 castiron 4 postwar 5 curtainwall 6 glass resi 7 ribbon 8 industrial 9 institution 10 plain
RED=[0x9b5642,0x8c4a3b,0xa3634c,0x7d4336,0xb07a5e];TAN=[0xc7ab86,0xd2bd98,0xbfa27c,0xcdb79a];LIME=[0xd8cdb6,0xcfc4ae,0xe0d7c3,0xc9bfae];BRST=[0x7a5140,0x6d4738,0x855c48,0x8f6a55]
WHB=[0xe3ddd0,0xd9d2c4,0xcfc7b8]
GLASS=[(1985,[0x4a4238,0x38393b,0x5d6a66,0x676e70,0x54503f]),(2001,[0x5f7a7c,0x6b8494,0x767f83,0x5d6e66,0x857c72]),(9999,[0x8a979d,0x9ba4a6,0x7d8a90,0xa5afb0,0x708490,0x87928d,0x7b93a2])]   # tints by decade: a guess where no color is on record
def style(p,o,lp,h,fl,bin_):
    c=(p.get('bldgclass') or '')if p else '';k=c[:1];y=int(num(p.get('yearbuilt')) if p else 0);own=(p.get('ownername') or '')if p else ''
    s=None;co=None
    m=(lp or {}).get('mat_prim','') or ''
    if m and m not in('0','Not determined'):
        ml=m.lower()
        if 'brownstone' in ml:s,co=1,pick(BRST,bin_)
        elif 'cast iron' in ml:s,co=3,pick([0xd9d3c4,0xc9c6bb,0xb9b3a5,0xe2ddcf],bin_)
        elif 'brick' in ml:
            co=pick(TAN,bin_) if any(q in ml for q in('buff','tan','yellow','beige','light','roman')) else pick(WHB,bin_) if 'white' in ml else pick(RED,bin_)
        elif any(q in ml for q in('limestone','marble','granite','stone','terra')):s,co=2,(pick([0x9c9a96,0xaaa7a0],bin_) if 'granite' in ml else pick(LIME,bin_))
        elif 'stucco' in ml:s,co=10,0xd9d0bd
        elif 'wood' in ml:s,co=10,pick([0xe5e1d6,0xa9b3ae,0xcbbf9f],bin_)
        elif ('glass' in ml or 'steel' in ml) and not 0<y<1945:s,co=5,pick(next(q for u,q in GLASS if (y or 2005)<u),bin_)   # in an old building the steel is the frame, not the skin
        elif 'concrete' in ml:s,co=7,0xb8b2a6
    if o:
        c2=col(o.get('building:colour'));mt=(o.get('building:material') or o.get('building:facade:material') or '').lower()
        if c2 is not None:co=c2
        if mt in('glass','mirror') :s=5
        elif mt in('brick',) and s is None and y<1945:s=0
        elif mt=='brownstone':s=1
    if s is None:
        if k in('A','B') or c in('S1','S2','S3','C0','C2','C3') and h<20:s=1
        elif k in('C',):s=0
        elif k in('D','R','S'):s=0 if y<1946 else 4 if y<1985 else 6 if (y>=2003 and h>35) else 4
        elif k in('O','H','L','U') :s=(2 if h>25 else 0) if y<1950 else 7 if y<1985 else 5
        elif k in('E','F','G','K','V','Z','T','Y'):s=(0 if k=='K' and y<1950 else 5 if k=='K' and y>1995 else 8 if k!='Y' else 9)
        elif k in('I','J','M','N','P','Q','W'):s=9 if y<1955 or k=='M' else 7
        else:s=0 if y<1946 else 4
        if c.startswith('L'):s=0 if y<1920 else 8
    if co is None:
        co=dict([(0,None),(1,None),(2,pick(LIME,bin_)),(3,0xd2ccbc),(4,None),(5,pick(next(q for u,q in GLASS if (y or 2005)<u),bin_)),(6,pick([0xa9b9c0,0xc8ccca,0x8ea3ad,0xd5d3cb],bin_)),(7,pick([0xb3aca0,0x9d9a94,0xc6c0b4,0x7e7b76],bin_)),(8,pick([0x9b6a54,0xa59a8b,0x8a8379],bin_)),(9,pick([0xb9ab95,0x9c5f4a,0xcfc4ae,0xa38f78],bin_)),(10,0xcfc8ba)])[s]
        if co is None:
            if s==0:co=pick(RED*2+TAN+LIME[:1] if k!='D' else TAN*2+RED+LIME,bin_)
            elif s==1:co=pick(BRST*2+RED,bin_)
            else:co=pick([0xe0dacb,0xd2c7b2,0xa86a52,0x9c5b47,0xb98d70,0xd9d2c4],bin_)
    if 'HOUSING AUTHORITY' in own:s,co=4,pick([0x96553f,0x8e4f3c,0xa06249],bin_)
    return s,jit(co,bin_)
STAT=collections.Counter()
W=pickle.load(open(D+'work/ground.pkl','rb'));land,core,_=pickle.load(open(D+'work/land.pkl','rb'));shapely.prepare(core)
def _fix():
    # inland lakes are holes in the city's land outline: give them back as water with their own level
    L_=W['land'];hol=[];out=[]
    for p in getattr(L_,'geoms',[L_]):
        keep=[]
        for r in p.interiors:
            q=shapely.Polygon(r);o=q.buffer(3).exterior;h=np.array([float(terr(v.x,v.y)) for v in (o.interpolate(d) for d in np.linspace(0,o.length,60))])
            if q.area<7e5 and np.percentile(h,10)>3 and core.intersects(q):hol.append(q)
            else:keep.append(r)
        out.append(shapely.Polygon(p.exterior,keep))
    W['land']=shapely.union_all(out);W['water']=shapely.union_all([W['water'],*hol]).intersection(W['land'])
    print('lakes',len(hol),sorted([round(h.area) for h in hol])[-6:],flush=True)
    core_=shapely.union_all([core,*[h.buffer(5) for h in hol]])
    W['plaza']=W['plaza'].difference(shapely.union_all([W[k] for k in('turf','grass','court','play','wood')]))
    return core_
def level(p):
    r=p.exterior;return int(round((np.percentile([float(terr(v.x,v.y)) for v in (r.interpolate(d) for d in np.linspace(0,r.length,80))],12)-.35)*10))
core=_fix();shapely.prepare(core)
PLC=pickle.load(open(D+'work/places.pkl','rb'))
CN=dict(A='One-family house',B='Two-family house',C='Walk-up apartments',D='Elevator apartments',E='Warehouse',F='Factory',G='Garage',H='Hotel',I='Health facility',J='Theater',K='Store building',L='Loft building',M='Religious building',N='Asylum or home',O='Office building',P='Cultural or assembly',Q='Recreation facility',R='Condominium',S='Mixed residential and stores',T='Transportation facility',U='Utility',V='Vacant land',W='School',Y='Government',Z='Miscellaneous')
SEG={}
def snap(b,x,y,a,w):
    # move a shopfront onto the surveyed wall it belongs to
    parts,e=SEG[b]
    if not isinstance(parts,np.ndarray):
        L_=[]
        for p in parts:
            for r,wl in zip(p['r'],p['w']):
                r=np.asarray(r);q=np.roll(r,-1,0)
                for i_,v in enumerate(wl):
                    if v is not None and v<=e+1.6 and min(r[i_][2] if len(r[i_])>2 else 1e9,q[i_][2] if len(q[i_])>2 else 1e9)>v+2:L_.append((r[i_][0],r[i_][1],q[i_][0],q[i_][1]))
        parts=np.array(L_,float).reshape(-1,4);SEG[b]=parts,e
    if not len(parts):return x,y,a,w,0
    n=np.array([math.cos(a),math.sin(a)]);A=parts[:,:2];d=parts[:,2:]-A;L=np.hypot(d[:,0],d[:,1]);ok=L>.8;A=A[ok];d=d[ok];L=L[ok]
    if not len(A):return x,y,a,w,0
    N=np.column_stack([d[:,1],-d[:,0]])/L[:,None];dn=N@n;N=np.where(dn[:,None]<0,-N,N);dn=abs(dn)
    best=None
    for sh in(0,-.35,.35):
        o=np.array([x-n[1]*w*sh,y+n[0]*w*sh])
        with np.errstate(divide='ignore',invalid='ignore'):
            t=((A-o)*N).sum(1)/(N@n);h=o+t[:,None]*n;u=((h-A)*d).sum(1)/L**2
        m=(dn>.72)&(u>=-.01)&(u<=1.01)&(t<5)&(t>-6)
        if m.any():
            i_=np.flatnonzero(m)[np.argmax(t[m])];best=(t[i_],i_)
            break
    if best is None:return x,y,a,w,0
    t,i_=best;D_=d[i_]/L[i_];c=(np.array([x,y])+n*t-A[i_])@D_
    if L[i_]<w:
        if L[i_]>2.4:w=L[i_];c=L[i_]/2
    else:c=min(max(c,w/2),L[i_]-w/2)
    p=A[i_]+D_*c
    if math.hypot(p[0]-x,p[1]-y)>7:return x,y,a,w,0
    return p[0],p[1],math.atan2(N[i_][1],N[i_][0]),w,1
def build_tiles():
    T=collections.defaultdict(lambda:dict(b=[],g=[]));loc={};nb=0;srch=[]
    for (k,src,e,oi),parts in zip(meta,res):
        if any('err' in p for p in parts):continue
        o=ot[oi] if oi is not None else None
        if o and 'bridge:support' in o:continue
        if k>=0:
            f=fs[k]['properties'];bn=int(f['bin']);p=pl.get((f.get('mappluto_bbl') or '').split('.')[0]) or pl.get((f.get('base_bbl') or '').split('.')[0]);h=num(f.get('height_roof'))*FT;c=bg[k].representative_point();cx,cy=c.x,c.y;lp=lpc.get(f['bin'])
            yr=int(num(f.get('construction_year')) or 0) or int(num(p.get('yearbuilt')) if p else 0)
        else:
            f={};bn=0;p=None;lp=None;yr=int(num((o or {}).get('start_date'))) if o else 0;a=np.array(parts[0]['r'][0]);cx,cy=a[:,0].mean(),a[:,1].mean();h=max(p_['z'] for p_ in parts)-e
        if not(-7680<cx<8192 and -13000<cy<13312):continue
        top=max(p_['z'] for p_ in parts)-e
        if h<=0:h=top
        fl=num(p.get('numfloors')) if p else 0
        nbl=num(p.get('numbldgs')) if p else 1
        s,co=style(p,o,lp,h,fl,bn or int(abs(cx*31+cy)))
        if str(bn)=='1090391':s,co=11,0xa8663f  # Vessel: copper lattice, no windows
        dfh={0:3.2,1:3.4,2:3.8,3:4.2,4:2.9,5:3.9,6:3.2,7:3.8,8:4.2,9:4.2,10:3.1,11:4.2}[s]
        n=round(h/dfh)
        if fl>=1 and 2.6<h/fl<6.2:n=round(fl)
        elif p and fl>1 and h/dfh>fl>1 and h/fl<9 and nbl<=1:n=round(fl)
        n=max(1,n);fh=max(2.4,min(9,h/n))
        name=(o or {}).get('name:en') or (o or {}).get('name')
        ln=(lp or {}).get('build_nme')
        if not name and ln and ln!='0':name=ln
        if not name and p and p.get('landmark') and False:name=p['landmark'].title()
        ad=None
        if o and o.get('addr:housenumber') and o.get('addr:street'):ad=o['addr:housenumber']+' '+o['addr:street']
        elif p and p.get('address'):ad=re.sub(r"\w+",lambda m:m.group(0).capitalize(),p['address'].lower())
        ar=(lp or {}).get('arch_build');ar=ar if ar and ar not in('0','Not determined') else None
        ld=[int(x) for x in re.findall(r'1[6-9]\d\d|20\d\d',str((lp or {}).get('date_combo') or ''))]
        if ar and ld and yr>=1950 and min(ld)<yr-30:ar=lp=None
        ar=ar or (o or {}).get('architect')
        sty=(lp or {}).get('style_prim');sty=sty if sty and sty not in('0','None','Not determined') else None
        hd=(p or {}).get('histdist') or None
        i,j=tid(cx,cy);t=T[i,j];ox,oy=i*TS,j*TS
        g=t['g'];q=lambda v:int(round(v*20))
        ps=[p_ for p_ in parts]
        g.append(len(ps));px=py=0
        for p_ in ps:
            g.append(0 if p_['f'] else 1);g.append(len(p_['r']))
            if p_['f']:g.append(int(round(p_['z']*10)))
            for r,w in zip(p_['r'],p_['w']):
                g.append(len(r))
                for v,b in zip(r,w):
                    x,y=q(v[0]-ox),q(v[1]-oy);g+= [x-px,y-py];px,py=x,y
                    if not p_['f']:g.append(int(round(v[2]*10)))
                    g.append(-1 if b is None else 0 if b<=min(e,terr(cx,cy))-3 else max(1,int(round(b*10))))
        loc[k if k>=0 else ('x',oi)]=(i,j,len(t['b']))
        SEG[k if k>=0 else ('x',oi)]=parts,e
        cl=(p or {}).get('bldgclass') or ''
        t['b'].append([bn,name or 0,ad or 0,cl or 0,yr,int(round(n if not(fl>=1) or nbl>1 else fl)),int(num(p.get('unitsres')) if p and nbl<=1 else 0),int(round(h*10)),int(round(e*10)),s,co,0,int(fh*100),ar or 0,sty or 0,hd or 0,int(round(cx-ox)),int(round(cy-oy)),{'gml':0,'osm':1,'osm+gml':1,'ext':2,'osmx':1}[src],int(round(top*10))])
        if ad or name:srch.append((name or 0,ad or 0,cx,cy,int(h),bn))
        nb+=1;STAT[s]+=1
    print('buildings',nb,'styles',STAT,'tiles',len(T),flush=True)
    return T,loc,srch
def ring_ints(r,ox,oy,s=10):
    a=np.round((np.array(r.coords)[:-1,:2]-[ox,oy])*s).astype(int)
    if len(a)<3:return None
    d=np.vstack([a[:1],np.diff(a,axis=0)]);return d.ravel().tolist()
def poly_ints(g,ox,oy,mn=.4):
    o=[]
    for p in getattr(g,'geoms',[g]):
        if p.geom_type!='Polygon' or p.area<mn:continue
        rs=[r for r in (ring_ints(r,ox,oy) for r in [p.exterior,*p.interiors]) if r]
        if rs:o.append(rs)
    return o
LAY=['land','park','grass','wood','lot','rail','turf','court','play','sand','rock','plaza','walk','road','water','pool']
GP={}
def initg():
    for k in LAY:
        g=W.get(k)
        if g is None:continue
        ps=[p for p in getattr(g,'geoms',[g]) if p.geom_type=='Polygon'];
        # split big polys on a coarse grid
        GP[k]=(shapely.STRtree(ps),ps)
        if k in('water','pool'):GP[k+'_l']=[level(p) for p in ps]
    GP['core']=core
def gjob(ij):
    i,j=ij;ox,oy=i*TS,j*TS;b=box(ox-1,oy-1,ox+TS+1,oy+TS+1);o={}
    for k in LAY:
        if k not in GP:continue
        t,ps=GP[k];q=t.query(b)
        if not len(q):continue
        r=[]
        for a in q:
            c=shapely.intersection(ps[a],b)
            if not c.is_empty:
                n0=len(r);r+=poly_ints(c,ox,oy)
                if k in('water','pool'):o.setdefault('_wl' if k=='water' else '_pl',[]).extend([GP[k+'_l'][a]]*(len(r)-n0))
        if r:o[k]=r
    return ij,o
def main():
    T,loc,srch=build_tiles();pickle.dump(loc,open(D+'work/loc.pkl','wb'))
    big=core.buffer(1900).intersection(box(-7680,-12800,8192,13312))
    allt=set()
    for i in range(-15,16):
        for j in range(-25,26):
            b=box(i*TS,j*TS,(i+1)*TS,(j+1)*TS)
            if big.intersects(b) and land.intersects(b):allt.add((i,j))
    allt|=set(T);coret={ij for ij in allt if core.intersects(box(ij[0]*TS,ij[1]*TS,(ij[0]+1)*TS,(ij[1]+1)*TS))}|set(T)
    print('tiles',len(allt),'core',len(coret),flush=True)
    # places
    st=collections.defaultdict(list);psr=[]
    G=PLC['G'];sn_=[0,0,0]
    for n,g,x,y,a,w,b,pr in PLC['out']:
        if b not in loc:continue
        ox_,oy_=x,y;x,y,a,w,o_=snap(b,x,y,a,w);sn_[o_]+=1;sn_[2]+=math.hypot(x-ox_,y-oy_)>.25
        i,j,bi=loc[b];st[i,j]+= [[n,g,int(round((x-i*TS)*10)),int(round((y-j*TS)*10)),int(round(a*1000)),int(round(w*10)),bi,pr]]
        if n:psr.append((n,g,x,y))
    print('stores unsnapped/snapped/moved',sn_,flush=True)
    ovr=collections.defaultdict(list)
    for n,g,x,y,b in PLC['over']:
        if b in loc:i,j,bi=loc[b];ovr[i,j].append([n,g,bi]);n and psr.append((n,g,x,y))
    # trees
    tr=collections.defaultdict(list);pts=[]
    con=('Pinus','Picea','Taxus','Juniperus','Thuja','Abies','Cedrus','Tsuga','Ilex','Chamaecyparis','Cryptomeria','Metasequoia','Taxodium');sm=('Prunus','Pyrus','Malus','Cornus','Cercis','Magnolia','Crataegus','Amelanchier','Syringa','Lagerstroemia')
    f=[a for a in load('trees') if a.get('geometry') and a['properties'].get('tpstructure')=='Full' and a['properties'].get('tpcondition')!='Dead']
    xy=ll(np.array([a['geometry']['coordinates'][:2] for a in f]));ins=shapely.contains_xy(core,xy[:,0],xy[:,1])
    for (x,y),a,ok in zip(xy,f,ins):
        if not ok:continue
        sp=a['properties'].get('genusspecies') or '';d=min(num(a['properties'].get('dbh'),6),45);ty=1 if sp.startswith(con) else 2 if sp.startswith(sm) else 0
        h=min(26,4+d*.62) if ty!=2 else min(10,3.2+d*.35);pts.append((x,y,h,ty))
    n1=len(pts);R=pickle.load(open(D+'osm/r.pkl','rb'));R['bld']+=[a for a in R['part'] if 'building' in a[1]]
    from scipy.spatial import cKDTree
    k=cKDTree(np.array(pts)[:,:2]);on=[n for n in R['node'] if n[1].get('natural')=='tree'];q=ll(np.array([n[0] for n in on]));dd,_=k.query(q);ins=shapely.contains_xy(core,q[:,0],q[:,1])
    for (x,y),n,d,ok in zip(q,on,dd,ins):
        if ok and d>3.5:pts.append((x,y,osmh(n[1].get('height'),0) or 11,1 if n[1].get('leaf_type')=='needleleaved' else 0))
    n2=len(pts)
    # measured canopy: Meta/WRI 1 m canopy height map, crown tops as local maxima
    Z=np.load(D+'work/chm.npz');A=Z['A'];tr_=Z['t'];from scipy import ndimage as nd
    S=nd.gaussian_filter(A.astype('f4'),1.);pk=(S==nd.maximum_filter(S,size=5))&(S>2.6);dn=nd.uniform_filter((A>2).astype('f4'),5)>.55
    # crowns that merge in the map: jittered grid over measured canopy, 6.5 px apart
    rg=np.random.default_rng(1);gy,gx=np.mgrid[3:A.shape[0]-3:6.5,3:A.shape[1]-3:6.5];gy=(gy+rg.uniform(-2.4,2.4,gy.shape)).astype(int).ravel();gx=(gx+rg.uniform(-2.4,2.4,gx.shape)).astype(int).ravel()
    gm_=np.zeros(A.shape,bool);v_=(nd.uniform_filter((A>3).astype('f4'),5)>.8);gm_[gy,gx]=True;gm_&=v_&(A>=4)
    r,c=np.nonzero(pk&dn);r2,c2=np.nonzero(gm_&~(pk&dn));npk=len(r);r=np.r_[r,r2];c=np.r_[c,c2];isg=np.arange(len(r))>=npk
    mx=(tr_[2]+(c+.5)*tr_[0])/111319.49079;my=np.degrees(2*np.arctan(np.exp((tr_[5]+(r+.5)*tr_[4])/6378137))-np.pi/2)
    q=ll(np.column_stack([mx,my]));hh=nd.maximum_filter(A,size=5)[r,c].astype(float)
    m=shapely.contains_xy(core,q[:,0],q[:,1]);q=q[m];hh=hh[m];isg=isg[m]
    pt=shapely.points(q);green=[W[k] for k in('park','wood','grass') if W.get(k) is not None]
    ing=np.zeros(len(q),bool)
    for w in green:
        t=shapely.STRtree(list(getattr(w,'geoms',[w])));ing[np.unique(t.query(pt,'within')[0])]=True
    no=np.zeros(len(q),bool)
    for k_,kk in(('road',0),('water',0),('rail',0),('pool',0),('turf',0),('court',0)):
        if W.get(k_) is None:continue
        w=W[k_];t=shapely.STRtree(list(getattr(w,'geoms',[w])));no[np.unique(t.query(pt,'within')[0])]=True
    nb=np.zeros(len(q),bool);nb[np.unique(shapely.STRtree(bg).query(pt,'dwithin',distance=1.8)[0])]=True
    ok=~no&~nb&(ing|(hh>=6)&~isg);q=q[ok];hh=hh[ok];ing=ing[ok];isg=isg[ok]
    k=cKDTree(np.array(pts)[:,:2]);dd,_=k.query(q);s_=np.where(ing,3.6,5.);m=dd>s_;q=q[m];hh=hh[m];isg=isg[m]
    # thin to one stem per crown, tallest first
    o_=np.argsort(-hh+isg*100);kt=cKDTree(q);al=np.ones(len(q),bool)
    for a_ in o_:
        if al[a_]:
            for b_ in kt.query_ball_point(q[a_],3.+.08*hh[a_]):
                if b_!=a_:al[b_]=False
    c=q[al];ch=np.clip(hh[al],3.5,34)
    for (x,y),h in zip(c,ch):pts.append((x,y,float(h),0))
    bad=shapely.STRtree(bg).query(shapely.points(np.array(pts)[:,:2]),'within')[0];bad=set(bad.tolist())
    for i,(x,y,h,ty) in enumerate(pts):
        if i in bad:continue
        a,b=tid(x,y);tr[a,b]+=[int((x-a*TS)*10),int((y-b*TS)*10),int(h*10),ty]
    print('trees city',n1,'osm',n2-n1,'canopy map',len(c),flush=True)
    # furniture: 0 hydrant 1 bench 2 lamp 3 signal 4 shelter 5 citibike 6 bin 7 mailbox 8 bus stop 9 flagpole 10 statue/art 11 fountain 12 linknyc
    LI=pickle.load(open(D+'work/lines.pkl','rb'))
    rd=[(l,t) for l,t in LI if t.get('highway') in('primary','secondary','tertiary','residential','unclassified','trunk','living_street','motorway')]
    rt=shapely.STRtree([l for l,t in rd])
    fu=collections.defaultdict(list);cnt=collections.Counter()
    def ang(x,y):
        i=rt.query_nearest(Point(x,y),max_distance=60,all_matches=False)
        if not len(i):return 0,0
        l=rd[int(i[0])][0];s=l.project(Point(x,y));a=l.interpolate(max(0,s-2));b=l.interpolate(min(l.length,s+2));n=l.interpolate(s)
        return math.atan2(b.y-a.y,b.x-a.x),math.atan2(n.y-y,n.x-x)
    def add(ty,x,y,al,fc=0):
        a,b=tid(x,y);fu[a,b]+=[ty,int((x-a*TS)*10),int((y-b*TS)*10),int(al*100)];cnt[ty]+=1
    h=[a for a in load('hydrants') if a['properties'].get('boro')=='1'];q=ll(np.array([[float(a['properties']['longitude']),float(a['properties']['latitude'])] for a in h]))
    for x,y in q:add(0,x,y,0)
    h=[a for a in load('shelters') if a['properties'].get('boro_code')=='1'];q=ll(np.array([[float(a['properties']['longitude']),float(a['properties']['latitude'])] for a in h]))
    for x,y in q:add(4,x,y,ang(x,y)[1])
    def fk(t):
        if t.get('amenity')=='bench':return 1
        if t.get('highway')=='street_lamp':return 2
        if t.get('highway')=='traffic_signals':return 3
        if t.get('amenity')=='bicycle_rental':return 5
        if t.get('amenity')=='waste_basket':return 6
        if t.get('amenity')=='post_box':return 7
        if t.get('highway')=='bus_stop':return 8
        if t.get('man_made')=='flagpole':return 9
        if t.get('historic') in('memorial','monument') or t.get('tourism')=='artwork':
            return 10 if t.get('memorial') not in('plaque','stolperstein','bench') and t.get('artwork_type') not in('mural','graffiti','street_art') else None
        if t.get('amenity')=='fountain':return 11
        if t.get('advertising') or t.get('amenity')=='telephone':return 12
    nd=[(n,fk(n[1])) for n in R['node']];nd=[a for a in nd if a[1] is not None];q=ll(np.array([a[0][0] for a in nd]));ins=shapely.contains_xy(core,q[:,0],q[:,1])
    wp=[p for k in('walk','plaza') for p in getattr(W[k],'geoms',[W[k]]) if p.geom_type=='Polygon'];wt=shapely.STRtree(wp)
    lab=[]
    for (x,y),(n,ty),ok in zip(q,nd,ins):
        if not ok:continue
        t=n[1]
        if ty==1:
            d=t.get('direction');al=math.radians(90-num(d)) if d and re.match(r'^\d',d) else ang(x,y)[0]+1.57
        elif ty in(5,8):al=ang(x,y)[1] if ty==8 else ang(x,y)[0]
        elif ty==3: # poles belong on the curb; the arm reaches back over the lane
            i_=wt.query_nearest(Point(x,y),max_distance=22,all_matches=False)
            if not len(i_):continue
            g_=wp[int(i_[0])];a_=shapely.ops.nearest_points(g_,Point(x,y))[0];d_=math.hypot(x-a_.x,y-a_.y)
            if d_>.3:
                al=math.atan2(y-a_.y,x-a_.x);x,y=a_.x-math.cos(al)*.6,a_.y-math.sin(al)*.6
            else:al=ang(x,y)[1]
        elif ty==2:al=ang(x,y)[1]
        else:al=0
        add(ty,x,y,al)
        if ty==10 and t.get('name'):lab.append([t['name'][:48],x,y])
    print('furniture',cnt)
    # subway
    sub=[]
    for a in load('subway'):
        if a['borough']!='M' and not a['borough'].startswith('M'):continue
        x,y=ll(np.array([[float(a['entrance_longitude']),float(a['entrance_latitude'])]]))[0]
        sub.append([a['stop_name'],a.get('daytime_routes',''),round(x,1),round(y,1),round(ang(x,y)[0],2),0 if a['entrance_type'].startswith(('Stair','Escal')) else 1 if a['entrance_type']=='Elevator' else 2])
    print('subway entrances',len(sub))
    # lines
    ln=collections.defaultdict(list);br=[];wk=shapely.union_all([W['walk'].buffer(.5)]) if 0 else None
    lm=shapely.STRtree([l for l,t in LI])
    q=set(lm.query(core,'intersects').tolist())
    zones=[(l,t,i in q) for i,(l,t) in enumerate(LI)]
    wt=shapely.STRtree([p for k in('walk','plaza') for p in getattr(W[k],'geoms',[W[k]])])
    for l,t,ic in zones:
        hw,rw=t.get('highway'),t.get('railway')
        if t.get('bridge') not in(None,'no'):
            if big.intersects(l):br.append((l,t))
            continue
        la=int(num(t.get('lanes'),0));ow=1 if t.get('oneway') in('yes','-1') or t.get('junction') else 0
        if ic:
            if t.get('footway')=='crossing' or t.get('cycleway')=='crossing':ty=3
            elif t.get('footway')=='sidewalk':continue
            elif hw in('footway','path','pedestrian'):ty=0
            elif hw=='steps':ty=1
            elif hw=='cycleway':ty=2
            elif hw in('bridleway','track'):ty=7
            elif rw:ty=6 if rw=='rail' else None
            elif hw in('service',):continue
            elif hw:ty=4
            else:continue
        else:
            if rw:ty=6
            elif hw in('footway','path','steps','cycleway','bridleway','track','service','pedestrian','platform',None):continue
            else:ty=5
        if ty is None:continue
        wd=osmh(t.get('width'),0) or (3 if ty==0 else 2.2 if ty==1 else 2.4 if ty==2 else 3.4 if ty==3 else 4 if ty==7 else 3 if ty==6 else 0)
        if ty==5:wd={'motorway':14,'trunk':14,'primary':13,'secondary':12,'tertiary':11}.get(hw,8.5)
        l=l.simplify(.15 if ic else 1)
        b=l.bounds
        for i in range(int((b[0]-8)//TS),int((b[2]+8)//TS)+1):
            for j in range(int((b[1]-8)//TS),int((b[3]+8)//TS)+1):
                if (i,j) not in allt:continue
                c=l.intersection(box(i*TS-8,j*TS-8,(i+1)*TS+8,(j+1)*TS+8))
                for s in getattr(c,'geoms',[c]):
                    if s.geom_type!='LineString' or s.length<.3:continue
                    a=np.round((np.array(s.coords)-[i*TS,j*TS])*10).astype(int);d=np.vstack([a[:1],np.diff(a,axis=0)])
                    ln[i,j].append([ty,int(wd*10),la,ow,*d.ravel().tolist()])
    # context buildings
    cx=collections.defaultdict(list);og=shapely.make_valid(g_ll(shapely.from_wkb([a[0] for a in R['bld']])));shapely.prepare(big);op=shapely.point_on_surface(og);m=shapely.intersects(big,op)&~shapely.intersects(core,op);nc=0
    for a in np.flatnonzero(m):
        t=ot[a]
        if 'bridge:support' in t:continue
        g=og[a].simplify(.9);hh=osmh(t.get('height'),0) or num(t.get('building:levels'),0)*3.3 or 8
        for p in getattr(g,'geoms',[g]):
            if p.geom_type!='Polygon' or p.area<45:continue
            c=p.centroid;i,j=tid(c.x,c.y)
            if (i,j) not in allt:continue
            r=np.round((np.array(shapely.geometry.polygon.orient(p).exterior.coords)[:-1]-[i*TS,j*TS])*2).astype(int);d=np.vstack([r[:1],np.diff(r,axis=0)])
            cx[i,j]+=[int(hh),len(r),*d.ravel().tolist()];nc+=1
    print('context buildings',nc,'bridge ways',len(br),flush=True)
    pickle.dump((br,LI),open(D+'work/br.pkl','wb'))
    initg()
    with Pool(4) as po:gr=dict(po.imap_unordered(gjob,sorted(allt),chunksize=4))
    tot=[0,0];ix=[]
    # roof colours come from ortho step
    rc={}
    for ij in sorted(allt):
        i,j=ij;xs=np.arange(65)*8+i*TS;ys=np.arange(65)*8+j*TS;X,Y=np.meshgrid(xs,ys);H=np.round(terr(X,Y)*10).astype(int)
        a=H.copy();a[:,1:]=np.diff(H,axis=1)
        t=T.get(ij,dict(b=[],g=[]))
        for n,b in enumerate(t['b']):b[11]=rc.get((i,j,n),0x8a8782)
        o=dict(h=a.ravel().tolist(),l=gr.get(ij,{}),ln=ln.get(ij,[]))
        o['wl']=o['l'].pop('_wl',None) or [];o['pl']=o['l'].pop('_pl',None) or []
        for k,v in(('b',t['b']),('g',t['g']),('s',st.get(ij)),('v',ovr.get(ij)),('t',tr.get(ij)),('f',fu.get(ij)),('c',cx.get(ij))):
            if v:o[k]=v
        o_=json.dumps(o,separators=(',',':'),ensure_ascii=False);open(D+f'work/t/{i}_{j}.json','w').write(o_);a=b=len(o_);tot[0]+=a;tot[1]+=b
        ix.append([i,j,len(t['b']),max([x[19]+x[8] for x in t['b']] or [0]),1 if ij in coret else 0,a])
    print('tile bytes',tot)
    json.dump(dict(ts=TS,tiles=ix,cats=G,cls=CN),open(D+'work/index.json','w'))
    # streets
    ST=collections.defaultdict(list)
    for a in load('centerline'):
        p=a['properties']
        if str(p.get('boroughcode') or p.get('borocode'))!='1' or not a.get('geometry'):continue
        n=p.get('stname_label') or p.get('full_street_name')
        if not n or p.get('rw_type') in('7','8','9','14','13'):continue
        for l in getattr(g_ll(shape(a['geometry'])),'geoms',[g_ll(shape(a['geometry']))]):
            c=np.round(np.array(l.simplify(.4).coords)[:,:2]).astype(int);ST[n].append(c.ravel().tolist())
    print('streets',len(ST),dump(ST,'streets.json'))
    parks=[]
    for a,g in zip(load('parks'),geoms(load('parks'))):
        p=a['properties']
        if p.get('borough')=='M' and g is not None and not g.is_empty:
            c=g.representative_point();parks.append([p.get('signname') or p.get('name311'),int(c.x),int(c.y),int(math.sqrt(g.area))])
    print('search',dump(dict(b=[[a,b,int(x),int(y),h,n] for a,b,x,y,h,n in srch],p=[[n,g,int(x),int(y)] for n,g,x,y in psr],k=parks,m=[[a,int(x),int(y)] for a,x,y in lab]),'search.json'))
    print('subway',dump(sub,'subway.json'))
if __name__=='__main__':main()

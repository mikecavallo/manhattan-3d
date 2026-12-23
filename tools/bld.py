import shapely.affinity
import sys;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from common import *
import collections,math,re
from shapely.geometry import Polygon,Point,MultiPolygon
from multiprocessing import Pool
TR=np.load(D+'work/terrain.npz');Zt=TR['Z'];tx0,ty0,ts=float(TR['x0']),float(TR['y0']),float(TR['s'])
def terr(x,y):
    i=np.clip((np.asarray(x)-tx0)/ts,0,Zt.shape[1]-1.001);j=np.clip((np.asarray(y)-ty0)/ts,0,Zt.shape[0]-1.001)
    a=i.astype(int);b=j.astype(int);u=i-a;v=j-b
    return Zt[b,a]*(1-u)*(1-v)+Zt[b,a+1]*u*(1-v)+Zt[b+1,a]*(1-u)*v+Zt[b+1,a+1]*u*v
def num(v,d=0):
    m=re.search(r'-?[\d.]+',str(v or ''));
    try:return float(m.group()) if m else d
    except:return d
def osmh(v,d=None):
    if v is None:return d
    n=num(v,None)
    if n is None:return d
    if "'" in v or 'ft' in v:return n*FT
    return n
def flat_parts(poly,z,base):
    o=[]
    for p in getattr(poly,'geoms',[poly]):
        if p.geom_type=='Polygon' and p.area>.8:
            o.append((p,z,base))
    return o
def osm_part(g,t,gz):
    """-> list of ('F',poly,ztop,base) / ('S',ring3d,base)"""
    h=osmh(t.get('height'));lv=num(t.get('building:levels'),0)
    if h is None:h=lv*3.6 if lv else None
    if h is None:return []
    mh=osmh(t.get('min_height'),None)
    if mh is None:mh=num(t.get('building:min_level'),0)*3.6
    rh=osmh(t.get('roof:height'),None);rs=t.get('roof:shape') or 'flat'
    out=[];base=gz+mh if mh>.3 else None
    for p in getattr(g,'geoms',[g]):
        if p.geom_type!='Polygon' or p.area<.5:continue
        p=p.simplify(.08);w=math.sqrt(p.area)
        if rs in('pyramidal','cone','hipped','dome','onion','round','gabled','mansard','skillion','side_hipped') and len(p.interiors)==0:
            if rh is None:
                rh=min(w*.5 if rs in('dome','onion') else 3.,h-mh)
            rh=min(rh,h-mh);e=gz+h-rh
            r=np.array(shapely.geometry.polygon.orient(p).exterior.coords)[:-1];c=np.array(p.centroid.coords[0])
            def ring(sc,z):return [(c[0]+(x-c[0])*sc,c[1]+(y-c[1])*sc,z) for x,y in r]
            if rs=='skillion':
                d=num(t.get('roof:direction'),None)
                if d is None:out.append(('F',p,gz+h,base));continue
                v=np.array([math.sin(math.radians(d)),math.cos(math.radians(d))]);q=(r-c)@v;q=(q-q.min())/(np.ptp(q)+1e-6)
                out.append(('S',[(a[0],a[1],gz+h-rh*k) for a,k in zip(r,q)],base,1));continue
            if rs in('gabled','round','mansard') :
                mr=p.minimum_rotated_rectangle
                b=np.array(mr.exterior.coords)[:4];l0=np.linalg.norm(b[1]-b[0]);l1=np.linalg.norm(b[2]-b[1])
                if t.get('roof:orientation')=='across':l0,l1=l1,l0;b=np.roll(b,-1,0) if 0 else b[[1,2,3,0]]
                if l0<l1:b=b[[1,2,3,0]]
                if p.area/mr.area>.8:
                    n=2 if rs=='gabled' else 8 if rs=='round' else 4
                    prof=[(0,0),(.5,1),(1,0)] if rs=='gabled' else [((1-math.cos(math.pi*k/8))/2,math.sin(math.pi*k/8)) for k in range(9)] if rs=='round' else [(0,0),(.18,.8),(.5,1),(.82,.8),(1,0)]
                    for (u0,k0),(u1,k1) in zip(prof,prof[1:]):
                        P=lambda s,u:(b[0] if s==0 else b[1])*(1-u)+(b[3] if s==0 else b[2])*u
                        a0,a1,a2,a3=P(0,u0),P(1,u0),P(1,u1),P(0,u1)
                        q=[(*a0,e+rh*k0),(*a1,e+rh*k0),(*a2,e+rh*k1),(*a3,e+rh*k1)]
                        out.append(('S',q,base,1))
                    continue
                out.append(('F',p,gz+h-rh/2,base));continue
            if rs in('pyramidal','cone','hipped','side_hipped'):st=[(1,0),(0,1)]
            elif rs=='onion':st=[(1,0),(1.1,.2),(.95,.4),(.55,.62),(.2,.8),(0,1)]
            else:st=[(math.cos(k*math.pi/10),math.sin(k*math.pi/10)) for k in range(5)]+[(0,1)]
            if e-(base or gz-2)>.2:out.append(('F',p,e,base))
            n=len(r)
            for (s0,k0),(s1,k1) in zip(st,st[1:]):
                A=ring(s0,e+rh*k0);B=ring(s1,e+rh*k1)
                for i in range(n):
                    j=(i+1)%n
                    out.append(('S',[A[i],A[j],B[j],B[i]] if s1>0 else [A[i],A[j],B[i]],base,0))
        else:out.append(('F',p,gz+h,base))
    return out
def bases(items,gz):
    """items -> parts with per-edge wall bases. returns list of dict(rings=[[(x,y,z)]],flat,ztop, walls=[[b or None]])"""
    P=[]
    for it in items:
        if it[0]=='F':
            p=shapely.geometry.polygon.orient(it[1]);P.append(dict(poly=p,z=it[2],base=it[3],flat=True,w=1,rings=[[(x,y,it[2]) for x,y in list(r.coords)[:-1]] for r in [p.exterior,*p.interiors]]))
        else:
            r=it[1];q=np.array(r)
            a=.5*np.sum(q[:,0]*np.roll(q[:,1],-1)-np.roll(q[:,0],-1)*q[:,1])
            if a<0:r=r[::-1];q=q[::-1]
            pl=Polygon(q[:,:2]);
            A=np.column_stack([q[:,0]-q[0,0],q[:,1]-q[0,1],np.ones(len(q))]);co=np.linalg.lstsq(A,q[:,2],rcond=None)[0]
            P.append(dict(poly=pl,co=co,o=q[0,:2],z=q[:,2].max(),zmin=q[:,2].min(),base=it[2],flat=False,w=it[3],rings=[[tuple(v) for v in r]]+[list(h) for h in (it[4] if len(it)>4 else [])]))
    n=len(P);gb=gz-4
    if n>1:
        polys=np.array([p['poly'] for p in P],dtype=object);shapely.prepare(polys)
    for k,p in enumerate(P):
        p['walls']=[]
        for r in p['rings']:
            a=np.array(r);b=np.roll(a,-1,0);m=len(a)
            if not p['w']:p['walls'].append([None]*m);continue
            ez=np.minimum(a[:,2],b[:,2])
            fl=np.full(m,gb if p['base'] is None else p['base'])
            if n==1:p['walls'].append(list(fl));continue
            d=b[:,:2]-a[:,:2];L=np.maximum(np.hypot(d[:,0],d[:,1]),1e-6)[:,None];nx=np.column_stack([d[:,1],-d[:,0]])/L
            res=np.full((3,m),-1e9);hid=np.zeros((3,m),bool)
            for si,s in enumerate((.12,.5,.88)):
                mid=a[:,:2]+d*s;mz=a[:,2]+(b[:,2]-a[:,2])*s
                for side in(.12,-.12):
                    q=mid+nx*side
                    for j in range(n):
                        if j==k:continue
                        o=P[j];
                        if o['base'] is not None and o['base']>gz+1:continue
                        bb=o['poly'].bounds
                        i=(q[:,0]>=bb[0])&(q[:,0]<=bb[2])&(q[:,1]>=bb[1])&(q[:,1]<=bb[3])
                        if not i.any():continue
                        i=np.flatnonzero(i);i=i[shapely.contains_xy(polys[j],q[i,0],q[i,1])]
                        if not len(i):continue
                        oz=np.full(len(i),o['z']) if o['flat'] else (q[i]-o['o'])@o['co'][:2]+o['co'][2]
                        lo=oz<mz[i]-.12
                        res[si,i[lo]]=np.maximum(res[si,i[lo]],oz[lo]) 
                        if side>0:hid[si,i[~lo]]=True
            wb=np.maximum(res.min(0),fl);h=hid.all(0)
            p['walls'].append([None if (h[i] or ez[i]-wb[i]<.05 and abs(a[i,2]-b[i,2])<.05) else float(wb[i]) for i in range(m)])
    return P
def job(a):
    items,gz=a
    try:return [dict(r=p['rings'],w=p['walls'],f=p['flat'],z=p['z']) for p in bases(items,gz)]
    except Exception as e:return [dict(err=str(e))]
# city records that repeat the tower's height on a low neighbour
FIXH={'1035787':12.,'1087217':38.}
def main():
    fs=load('buildings');g=geoms(fs);gm={}
    for i in(12,13,19):
        for b,l in pickle.load(open(D+f'gml/p{i}.pkl','rb')).items():
            for did,p in l:gm.setdefault(did,[]).extend(p)
    R=pickle.load(open(D+'osm/r.pkl','rb'))
    R['bld']+=[a for a in R['part'] if 'building' in a[1]];R['part']=[a for a in R['part'] if a[1]['building:part']!='no']
    pg=shapely.make_valid(g_ll(shapely.from_wkb([a[0] for a in R['part']])));pt=[a[1] for a in R['part']]
    ft=shapely.STRtree(g);rp=shapely.point_on_surface(pg);pi=collections.defaultdict(list)
    q=ft.query(rp,'within')
    for a,b in q.T:pi[b].append(a)
    og=shapely.make_valid(g_ll(shapely.from_wkb([a[0] for a in R['bld']])));ot=[a[1] for a in R['bld']]
    ob={};op=shapely.point_on_surface(og)
    for a,b in ft.query(op,'within').T:
        t=ot[a]
        sc=lambda q:(bool(ot[q].get('name')),osmh(ot[q].get('height'),0) or 0,og[q].area)
        if b not in ob or sc(a)>sc(ob[b]):ob[b]=a
    for a,b in shapely.STRtree(og).query(shapely.point_on_surface(g),'within').T:ob.setdefault(a,b)
    tasks=[];meta=[];st=collections.Counter()
    for k,(f,ge) in enumerate(zip(fs,g)):
        p=f['properties'];h=num(p.get('height_roof'))*FT
        if p['bin'] in FIXH:h=FIXH[p['bin']]
        if p['bin']=='1090967':continue
        c=ge.representative_point();gz=float(terr(c.x,c.y))
        e=num(p.get('ground_elevation'))*FT if p.get('ground_elevation') else gz
        if abs(e-gz)>6:e=gz
        if p.get('last_status_type')=='Marked for Demolition':st['demo']+=1;continue
        items=[];src=''
        G=gm.get(p['doitt_id']);gmi=[];gh=-1
        if G:
            for kind,rg in G:
                if kind!='R':continue
                q=np.array(rg[0]).reshape(-1,3);q=np.column_stack([(q[:,0]-X0)*FT,(q[:,1]-Y0)*FT,q[:,2]*FT])
                if len(q)<4:continue
                hol=[]
                for r in rg[1:]:
                    u=np.array(r).reshape(-1,3);hol.append(np.column_stack([(u[:,0]-X0)*FT,(u[:,1]-Y0)*FT,u[:,2]*FT]))
                gh=max(gh,q[:,2].max())
                if np.ptp(q[:,2])<.3:
                    po=Polygon(q[:,:2],[u[:,:2] for u in hol])
                    if not po.is_valid:po=shapely.make_valid(po)
                    po=po.simplify(.1)
                    for pp in getattr(po,'geoms',[po]):
                        if pp.geom_type=='Polygon' and pp.area>.8:gmi.append(('F',pp,float(q[:,2].max()),None))
                else:
                    ls=shapely.LineString(q).simplify(.1);v=[tuple(x) for x in ls.coords][:-1]
                    if len(v)>=3 and Polygon([x[:2] for x in v]).area>.3:
                        hv=[[tuple(x) for x in (u[:-1] if np.allclose(u[0],u[-1]) else u)] for u in hol]
                        gmi.append(('S',v,None,1,hv))
            gh-=e
        gok=bool(gmi) and h-3<=gh<=h+150
        ps=pi.get(k,[]);osi=[];cov=0;mh=0
        for a in ps:
            t=pt[a];x=osm_part(pg[a],t,e)
            if x:osi+=x;mh=max(mh,osmh(t.get('height'),0) or 0)
        if ps:cov=shapely.union_all(shapely.intersection(pg[ps],ge)).area/max(ge.area,1)
        oh=osmh(ot[ob[k]].get('height'),0) if k in ob else 0
        if gok and h>0:items=gmi;src='gml'
        elif osi and (h==0 or mh>h*.75):
            items=osi;src='osm'
            if cov<.9:
                rest=shapely.difference(ge.buffer(0),shapely.union_all(pg[ps]).buffer(.2)).buffer(-.3)
                if rest.area>8:
                    if gmi and gh<h*.8:items+=[i for i in gmi];src='osm+gml'
                    else:
                        rz=min(h*.35,18) if cov>.25 else h
                        items+=[('F',a,e+rz,None) for a in getattr(rest,'geoms',[rest]) if a.geom_type=='Polygon' and a.area>4]
        elif gmi and (h<=0 or p.get('last_status_type')!='Constructed' and gh>h):items=gmi;src='gml'
        else:
            H=h if h>0 else (oh or 0)
            if H<=0:st['noheight']+=1;H=3.5
            src='ext';sg=ge.simplify(.1)
            items=[('F',a,e+H,None) for a in getattr(sg,'geoms',[sg]) if a.geom_type=='Polygon' and a.area>.8]
        if p['bin']=='1090391':  # Vessel: flares from a narrow foot to a wide rim
            hl=ge.convex_hull;src='ext';n=9;items=[('F',shapely.affinity.scale(hl,.36+.62*(i/(n-1))**.8,.36+.62*(i/(n-1))**.8,origin='centroid'),e+(i+1)*46/n-1.6,None if i==0 else e+i*46/n-1.2) for i in range(n)]
        if not items:st['empty']+=1;continue
        st[src]+=1
        tasks.append((items,min(e,gz)));meta.append((k,src,e,ob.get(k)))
    # OSM structures outside any city footprint (Vessel, towers of bridges, kiosks)
    isl=shapely.union_all(g).buffer(60)
    lone=[a for a in range(len(pg)) if not len(ft.query(rp[a],'dwithin',2)) and isl.contains(rp[a]) and not pt[a].get('layer','0').startswith('-')]
    groups=[]
    if lone:
        u=shapely.union_all(pg[lone].tolist()).buffer(1.5);u=list(getattr(u,'geoms',[u]));t=shapely.STRtree(u);gr=collections.defaultdict(list)
        for a in lone:
            i=t.query(rp[a],'within');
            if len(i):gr[int(i[0])].append(a)
        groups=list(gr.values())
    nl=0
    osmb=shapely.STRtree(og)
    for gr in groups:
        c=rp[gr[0]];gz=float(terr(c.x,c.y));it=[]
        for a in gr:it+=osm_part(pg[a],pt[a],gz)
        if not it:continue
        i=osmb.query(c,'within');tasks.append((it,gz));meta.append((-1,'osmx',gz,int(i[0]) if len(i) else None));nl+=1
    # OSM buildings with height, on the island, missing from city data
    ex=0
    cv=shapely.union_all(pg[lone].tolist()) if lone else None
    for a in range(len(og)):
        t=ot[a]
        if t.get('height') or t.get('building:levels'):
            if len(ft.query(og[a],'intersects')) or not isl.contains(op[a]):continue
            if cv is not None and cv.intersects(op[a]):continue
            c=op[a];gz=float(terr(c.x,c.y));it=osm_part(og[a],t,gz)
            if it:tasks.append((it,gz));meta.append((-1,'osmx',gz,a));ex+=1
    print(st,'lone groups',nl,'extra osm',ex,flush=True)
    with Pool(4) as po:res=po.map(job,tasks,chunksize=200)
    print('errs',sum(any('err' in x for x in r) for r in res),[x['err'] for r in res for x in r if 'err' in x][:5])
    print('edges',sum(len(r) for b in res for p in b if 'r' in p for r in p['r']),'walls',sum(w is not None for b in res for p in b if 'r' in p for r in p['w'] for w in r))
    pickle.dump((meta,res),open(D+'work/bld.pkl','wb'));pickle.dump(dict(ob=ob,ot=ot),open(D+'work/osmb.pkl','wb'))
if __name__=='__main__':main()

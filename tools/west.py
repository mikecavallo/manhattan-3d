# High Line and West Side Yard: deck outline, walkway, planting beds, old rails, columns and yard tracks -> data/west.json
# Also drops the partial High Line spans from bridges.json, and surveyed trees that stand on the deck. Run after finish.py.
# usage: python3 west.py ../data/west.json ../data/bridges.json ../data/b
import os,pickle,sys,json,math,glob,numpy as np,shapely
from shapely.geometry import LineString,Point,Polygon,box
from common import *
R=pickle.load(open(D+'osm/r.pkl','rb'))
bx=shapely.box(-2700,-3600,-1700,-1450)
L=[(shapely.LineString(ll(np.array(c))),t) for c,t in R['line'] if -74.02<c[0][0]<-73.995 and 40.735<c[0][1]<40.762]
L=[(l,t) for l,t in L if l.intersects(bx)]
hl=[(l,t) for l,t in L if t.get('name')=='High Line' or (t.get('railway')=='adjacent' and t.get('layer') in('1','2'))]
sp=shapely.union_all([l for l,t in hl])
AR=[]
wk=shapely.from_wkb([a[0] for a in R['area']]);bb=shapely.bounds(wk);sel=np.flatnonzero((bb[:,0]>-74.02)&(bb[:,2]<-73.995)&(bb[:,1]>40.735)&(bb[:,3]<40.762))
G=g_ll(wk[sel])
for a,i in zip(G,sel):
    t=R['area'][i][1]
    if a.distance(sp)<6 and 'building' not in t:AR.append((a,t))
Y=[(l,t) for l,t in L if t.get('railway')=='rail' and not t.get('tunnel')]
SP=LineString([(-2447,-3454),(-2436,-3330),(-2424,-3266),(-2410,-3188),(-2376,-3090),(-2345,-3025),(-2336,-2968),(-2342,-2902),(-2301,-2790),(-2223,-2640),(-2146,-2513),(-2068,-2361),(-2002,-2239),(-1943,-2132),(-1916,-2016),(-1944,-1985),(-2064,-1900),(-2130,-1866),(-2235,-1862),(-2253,-1845),(-2235,-1683),(-2190,-1610),(-2112,-1565),(-2068,-1580),(-2046,-1594)])
ZC=[10.6,10.6,10.6,10.5,10.7,10.8,10.9,10.9,10.7,10.7,10.8,10.9,11.1,11.5,11.4,11.2,10.8,10.5,10.1,10.0,9.4,8.6,6.6,3.9,2.9]
s_=[0]
for a,b in zip(SP.coords,SP.coords[1:]):s_.append(s_[-1]+math.dist(a,b))
zf=lambda x,y:float(np.interp(SP.project(Point(x,y)),s_,ZC))
lay=lambda t:int(t.get('layer','0') or 0)
H=[(l,t) for l,t in hl if lay(t)>=1 or t.get('bridge')]
shed=lambda g:g.area>1800 and g.bounds[0]>-2190 and g.bounds[1]>-1895 and g.bounds[3]>-1600
ped=[g for g,t in AR if t.get('highway')=='pedestrian' and lay(t)>=1 and not shed(g) and 'building' not in t]
gar=[g for g,t in AR if lay(t)>=3 and (t.get('leisure')=='garden' or t.get('natural')=='scree')]
U=shapely.union_all
north=U([g for g in ped if g.bounds[1]>-2110]+gar).buffer(.6)
lines=U([l for l,t in H])
south=lines.buffer(4.7,cap_style='flat',join_style='round')
deck=U([south.difference(north.buffer(2)),north,lines.buffer(2.4,cap_style='flat')]+[g for g in ped if g.bounds[1]<=-2110]).buffer(1.2).buffer(-1.2)
deck=shapely.simplify(deck,.18);deck=U([p for p in getattr(deck,'geoms',[deck]) if p.area>120])
walk=U([lines.buffer(1.75,cap_style='flat',join_style='round')]+ped).difference(U(gar)).intersection(deck.buffer(-.3))
bed=deck.buffer(-.4).difference(walk.buffer(.05)).buffer(-.3).buffer(.3)
walk=shapely.simplify(walk,.12);bed=shapely.simplify(bed,.12)
polys=lambda g,m:[p for p in getattr(g,'geoms',[g]) if p.geom_type=='Polygon' and p.area>m]
Q=lambda c:[round(v*20) for v in c]
def pack(ps):
    o=[]
    for p in ps:
        p=shapely.geometry.polygon.orient(p);o.append([[v for x,y in list(r.coords)[:-1] for v in (round(x*20),round(y*20),round(zf(x,y)*20))] for r in [p.exterior,*p.interiors]])
    return o
# surfaces are cut every few metres along the line, so that each triangle stays close to the true slope
VC=[c for c in shapely.voronoi_polygons(shapely.MultiPoint([SP.interpolate(d) for d in np.arange(0,SP.length+1,9)]),extend_to=box(-2700,-3600,-1650,-1450)).geoms]
def cut(g,m):
    t=shapely.STRtree(VC);return [p for i in sorted(t.query(g,'intersects')) for p in polys(shapely.make_valid(g.intersection(VC[i])),m)]
# the freight rails, still lying in the planting
rails=[]
for l,t in H:
    if l.length<12:continue
    for side in(3.1,-3.1):
        for g in(-.72,.72):
            try:r=l.offset_curve(side+g)
            except Exception:continue
            r=r.intersection(bed)
            for q in getattr(r,'geoms',[r]):
                if q.geom_type=='LineString' and q.length>7:
                    q=shapely.segmentize(q.simplify(.05),12);rails.append([v for x,y in q.coords for v in (round(x*20),round(y*20),round(zf(x,y)*20))])
# columns stand in pairs, never in a roadbed or a building
gr=pickle.load(open(D+'work/ground.pkl','rb'))
bb=box(-2700,-3600,-1650,-1450)
road=None
for k,v in (gr.items() if isinstance(gr,dict) else []):
    if k=='road':road=v.intersection(bb) if hasattr(v,'intersection') else U(v).intersection(bb)
print('road',None if road is None else round(road.area))
print('deck',round(deck.area),len(polys(deck,1)),'walk',round(walk.area),'bed',round(bed.area),'rails',len(rails),round(sum(1 for r in rails)))
T_=[[v for x,y in shapely.segmentize(l,26).coords for v in(round(x*20),round(y*20))] for l,t in Y if l.length>150]
cols=[]
for ln in [shapely.line_merge(lines)] if shapely.line_merge(lines).geom_type=='LineString' else shapely.line_merge(lines).geoms:
    if ln.length<15:continue
    n=int(ln.length//10.5)
    for i in range(n+1):
        s=min(ln.length-.5,i*10.5+3);a=ln.interpolate(s);b=ln.interpolate(min(ln.length,s+.5));dx,dy=b.x-a.x,b.y-a.y;L=math.hypot(dx,dy) or 1;dx/=L;dy/=L
        # edges of the deck across the line at this point
        cr=LineString([(a.x+dy*14,a.y-dx*14),(a.x-dy*14,a.y+dx*14)]).intersection(deck)
        cr=min(getattr(cr,'geoms',[cr]),key=lambda g:g.distance(a)) if not cr.is_empty else None
        if cr is None or cr.length<4:continue
        p,q=np.array(cr.coords[0]),np.array(cr.coords[-1]);w=np.linalg.norm(q-p);u=(q-p)/w;p=p+u*.9;q=q-u*.9
        if any(math.hypot((p[0]+q[0])/2-k[6],(p[1]+q[1])/2-k[7])<6 for k in cols):continue
        ok=[int(road is None or not road.buffer(.3).contains(Point(*e))) for e in(p,q)]
        cols.append([*(round(v*20) for v in(*p,*q)),ok[0],ok[1],(p[0]+q[0])/2,(p[1]+q[1])/2,round(zf(*((p+q)/2))*20)])
print('columns',len(cols),sum(k[4]+k[5] for k in cols),'tracks',len(T_))
# where people stroll, and where the benches go
paths=[];bench=[]
for l,t in H:
    q=shapely.segmentize(l.simplify(.4),30);c=list(q.coords)
    for (x0,y0),(x1,y1) in zip(c,c[1:]):
        L=math.dist((x0,y0),(x1,y1))
        if L<9 or not walk.buffer(.3).contains(LineString([(x0,y0),(x1,y1)])):continue
        paths.append([round(v*20) for v in(x0,y0,zf(x0,y0),x1,y1,zf(x1,y1))])
        if L>13:
            for k in range(int(L//13)):
                f=(k+.5)*13/L;side=1 if (len(bench)%2) else -1;nx,ny=(y1-y0)/L*side,-(x1-x0)/L*side;x=x0+(x1-x0)*f;y=y0+(y1-y0)*f
                r=LineString([(x,y),(x+nx*9,y+ny*9)]).intersection(walk);r=min(getattr(r,'geoms',[r]),key=lambda g:g.distance(Point(x,y)));d=r.length-.45
                if d<1:continue
                bench.append([round((x+nx*d)*20),round((y+ny*d)*20),round(zf(x,y)*20),round(math.atan2(-ny,-nx)*1000)])
print('paths',len(paths),'benches',len(bench))
o=dict(edge=pack([shapely.segmentize(p,9) for p in polys(deck,30)]),deck=pack(cut(deck,.02)),walk=pack(cut(walk,.02)),curb=pack([shapely.segmentize(p,9) for p in polys(bed,1.5)]),bed=pack([p for b in polys(bed,1.5) for p in cut(b,.02)]),rails=rails,cols=[k[:6]+[k[8]] for k in cols],tracks=T_,paths=paths,bench=bench)
json.dump(o,open(sys.argv[1],'w'),separators=(',',':'));print(os.path.getsize(sys.argv[1]))

if len(sys.argv)>2:
    b=json.load(open(sys.argv[2]));dk=deck.buffer(2.5);k=[]
    for r in b:
        c=np.array(r[3:]).reshape(-1,3)[:,:2]/10;l=LineString(c) if len(c)>1 else Point(*c[0])
        if r[0]!=0 and l.length and l.intersection(dk).length>.6*l.length:continue
        k.append(r)
    print('spans',len(b),'->',len(k));json.dump(k,open(sys.argv[2],'w'),separators=(',',':'),ensure_ascii=False)
# The page's own tiles: take off surveyed trees that stand on the deck (it brings its own), the footprint that covers the
# whole High Line as if it were one building, and the tops of the low shops under the deck where they would poke through it.
if len(sys.argv)>3:
    TS=512;dk=deck.buffer(1.2);shapely.prepare(dk);dn=deck;shapely.prepare(dn);nt=nb=nc=0
    for f in glob.glob(sys.argv[3]+'/*.json'):
        a,b=[int(v) for v in os.path.basename(f)[:-5].split('_')]
        if not dk.intersects(box(a*3*TS,b*3*TS,(a+1)*3*TS,(b+1)*3*TS)):continue
        j=json.load(open(f));hit=0
        for k,t in j.items():
            i,jj=[int(v) for v in k.split('_')];q=t.get('t') or [];o=[]
            for m in range(0,len(q),4):
                if dk.contains(Point(i*TS+q[m]/10,jj*TS+q[m+1]/10)):hit+=1;nt+=1
                else:o+=q[m:m+4]
            if q:t['t']=o
            if not t.get('g'):continue
            g=t['g'];p=0
            for n,r in enumerate(t['b']):
                start=p;parts=g[p];p+=1;x=y=0;A=[];Z=[] # Z: where the heights sit in the packed list
                for _ in range(parts):
                    sl,nr=g[p],g[p+1];p+=2
                    if not sl:Z.append(p);p+=1
                    for h in range(nr):
                        m=g[p];p+=1;R=[]
                        for _ in range(m):
                            x+=g[p];y+=g[p+1];p+=2
                            if sl:Z.append(p);p+=1
                            p+=1;R.append((x/20+i*TS,y/20+jj*TS))
                        if not h and m>3:A.append(shapely.make_valid(Polygon(R)))
                u=U(A) if A else None
                if u is None or not u.intersects(dn):continue
                d=u.intersection(dn);top=max(g[z] for z in Z)/10;c=d.centroid;zd=zf(c.x,c.y)
                if d.area<.5*u.area or top>zd+4:continue
                if not r[0] and d.area>5000 and n==len(t['b'])-1:t['b'].pop();del g[start:];hit+=1;nb+=1;break
                if top>zd-1.3:
                    cap=int((zd-1.3)*10)
                    for z in Z:g[z]=min(g[z],cap)
                    r[7]=min(r[7],cap-r[8]);r[19]=min(r[19],cap-r[8]);hit+=1;nc+=1
        if hit:json.dump(j,open(f,'w'),separators=(',',':'),ensure_ascii=False)
    print('trees taken off the deck',nt,'false buildings',nb,'roofs lowered',nc)

import sys;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from common import *
from bld import terr,num,osmh
import collections,math
from shapely.geometry import LineString,box,Polygon
from shapely.ops import polygonize,unary_union
from multiprocessing import Pool
TS=512
R=pickle.load(open(D+'osm/r.pkl','rb'))
fs=load('buildings');bg=geoms(fs)
u=shapely.union_all
parkM=[f for f in load('parks_open') if (f['properties'].get('parknum') or '').startswith('M')]
cx=shapely.centroid(bg);main=np.array([shapely.get_y(c)>-13000 and shapely.get_x(c)>-7600 for c in cx])
print('bld',main.sum())
core0=shapely.simplify(u(np.concatenate([shapely.buffer(shapely.convex_hull(bg),70),shapely.buffer(geoms(parkM),40)])),2).buffer(150).buffer(-150)
region=box(-7680,-12800,8192,13312)
water=pickle.load(open(D+'work/water.pkl','rb')).intersection(region)
hs=[f for f in load('hydrostruct')];hsg=geoms(hs)
# OSM land for the full region
coast=[LineString(ll(np.array(l))) for l,t in R['line'] if t.get('natural')=='coastline' and len(l)>1]
net=u(coast+[region.exterior]);faces=list(polygonize(net))
# coastline: land on left. decide face by nearest coast segment orientation
tr=shapely.STRtree(coast)
def island(f):
    p=f.representative_point();votes=0
    for i in tr.query(f.exterior,'dwithin',.01)[:40]:
        c=coast[i];m=c.interpolate(.5,True);d=c.interpolate(min(c.length,c.length*.5+.5));dx,dy=d.x-m.x,d.y-m.y;n=math.hypot(dx,dy)+1e-9
        q=shapely.Point(m.x-dy/n*.4,m.y+dx/n*.4)
        votes+=1 if f.contains(q) else -1
    return votes>0
osmland=u([f for f in faces if island(f)])
print('osm land km2',osmland.area/1e6)
# DoITT shoreline is authoritative where city hydro exists; land there = not water, plus piers/hydro structures
city=region.difference(water)
njmask=osmland.difference(water)
nyc=u([a for a in getattr(city,'geoms',[city]) if a.intersects(u(cx[main][::50].tolist()))]) if 0 else city
land=city.intersection(osmland.buffer(60)).buffer(0)
land=u([land,*[g for g,f in zip(hsg,hs) if f['properties']['feat_code'] in('2800','2810')],*[shapely.make_valid(x) for x in g_ll(shapely.from_wkb([g for g,t in R['area'] if t.get('man_made')=='pier' and t.get('bridge:support') is None]))]]).buffer(0)
core=core0.intersection(land.buffer(5))
print('land',land.area/1e6,'core',core.area/1e6)
pickle.dump((land,core,osmland),open(D+'work/land.pkl','wb'))
ag=shapely.make_valid(g_ll(shapely.from_wkb([a[0] for a in R['area']])));at=[a[1] for a in R['area']]
shapely.prepare(core)
inc=shapely.intersects(core,ag)
L=collections.defaultdict(list)
def cls(t):
    n,le,lu,am,hw=t.get('natural'),t.get('leisure'),t.get('landuse'),t.get('amenity'),t.get('highway')
    if t.get('location')=='underground' or t.get('layer','0').startswith('-'):return None
    if n=='water':return 'water'
    if n in('wood','scrub') or lu=='forest':return 'wood'
    if n in('sand','beach'):return 'sand'
    if n in('bare_rock','scree','shingle'):return 'rock'
    if n=='wetland':return 'wood'
    if le in('pitch','track'):
        s=t.get('surface','')+t.get('sport','')
        return 'turf' if any(k in s for k in('grass','turf','soccer','football','baseball','softball')) else 'court'
    if le=='playground':return 'play'
    if le=='swimming_pool' or am=='fountain':return 'pool'
    if le=='dog_park':return 'play'
    if hw in('pedestrian','footway'):return 'plaza'
    if lu in('grass','flowerbed','meadow','recreation_ground','cemetery') or le=='garden' or n in('grassland','shrubbery'):return 'grass'
    if am=='parking' and t.get('parking') in(None,'surface'):return 'lot'
    if lu=='railway':return 'rail'
for i in np.flatnonzero(inc):
    c=cls(at[i])
    if c:L[c].append(ag[i])
pk=geoms(parkM);L['park']=list(pk)
for f,g in zip(load('hydro'),geoms(load('hydro'))):
    if core.contains(g.representative_point()) and g.area<6e5 and str(f['properties']['feat_code'])!='2620':L['water'].append(g)
rb=load('roadbed');rg=geoms(rb);sg=geoms(load('sidewalk'))
L['road']=list(rg[shapely.intersects(core,rg)]);L['walk']=list(sg[shapely.intersects(core,sg)])
L['plaza']+=[g for g in geoms(load('plaza')) ]+[g for g in geoms(load('pubplaza')) if core.intersects(g)]
W={}
for k,v in L.items():
    x=u([a for a in v if a is not None]).intersection(core)
    W[k]=shapely.simplify(x,.12 if k in('road','walk') else .3)
    print(k,round(W[k].area/1e6,2),shapely.get_num_coordinates(W[k]),flush=True)
# Hudson/East river must not be painted as inner water
W['land']=shapely.simplify(land,.3)
W['core']=shapely.simplify(core,3)
cg=[]
def lines():
    out=[]
    for l,t in R['line']:
        if len(l)<2:continue
        hw,rw=t.get('highway'),t.get('railway')
        if not(hw or rw):continue
        if t.get('tunnel') not in(None,'no') or t.get('layer','0').startswith('-') or t.get('indoor')=='yes' or hw in('construction','proposed','corridor','elevator'):continue
        if rw and rw not in('rail','subway','light_rail'):continue
        out.append((LineString(ll(np.array(l))),t))
    return out
LI=lines();pickle.dump(LI,open(D+'work/lines.pkl','wb'))
pickle.dump(W,open(D+'work/ground.pkl','wb'))
print('done')

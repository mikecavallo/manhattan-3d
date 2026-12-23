import sys;sys.path.insert(0,'..')
from common import *
import requests,os,math,concurrent.futures as cf
from shapely.geometry import box
R=[f for f in load('parks_open')]
# coverage: any z18 tile with building or park within Manhattan
fs=load('buildings');need=set();Z=18
def t(lon,lat):
    n=2**Z;return int((lon+180)/360*n),int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n)
def add(g):
    b=g.bounds;x0,y1=t(b[0],b[1]);x1,y0=t(b[2],b[3])
    for x in range(x0,x1+1):
        for y in range(y0,y1+1):need.add((x,y))
for f in fs:add(shape(f['geometry']))
for f in R:
    if (f['properties'].get('parknum') or '').startswith('M'):add(shape(f['geometry']))
print(len(need))
s=requests.Session()
a=requests.adapters.HTTPAdapter(pool_maxsize=24,max_retries=3);s.mount('https://',a)
def dl(k):
    x,y=k;p=f'img18/{x}_{y}.jpg'
    if os.path.exists(p):return 0
    r=s.get(f'https://tiles.arcgis.com/tiles/yG5s3afENB5iO9fj/arcgis/rest/services/NYC_Orthos_2024/MapServer/tile/{Z}/{y}/{x}',timeout=60)
    if r.ok:open(p,'wb').write(r.content);return len(r.content)
    return -1
with cf.ThreadPoolExecutor(20) as ex:r=list(ex.map(dl,need))
print(sum(v for v in r if v>0)/1e6,'MB fail',sum(v<0 for v in r))

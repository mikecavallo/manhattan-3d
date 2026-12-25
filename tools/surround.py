"""The world around the island: USGS aerial photos of New Jersey, Brooklyn, Queens, the Bronx and beyond, with water cut out.

`surround.py get` downloads the photo tiles and the Census water outlines, `surround.py` draws two pictures in map metres:
near.webp (the ring of modeled neighborhoods, about 6 m a pixel) and far.webp (90 km across, out to the horizon).
Alpha is land. Both sources are public domain.
"""
import sys,os,math,io,json,zipfile,collections
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from pyproj import Transformer
from common import D,REPO,X0,Y0,FT
W=D+'usgs/';Q=20037508.342789
BOX={'near':(-9216,-13312,9728,14336,6.0,15),'far':(-45000,-45000,45000,45000,44.0,12)}   # x0,y0,x1,y1 in metres, metres a pixel, photo zoom
COUNTY=['36061','36005','36047','36081','36085','36059','36119','36087','36103','34003','34013','34017','34023','34025','34027','34029','34031','34035','34039','09001','36071']
B=Transformer.from_crs(2263,3857,always_xy=True);F=Transformer.from_crs(4269,2263,always_xy=True)
def merc(x,y):return B.transform(np.asarray(x)/FT+X0,np.asarray(y)/FT+Y0)
def span(n):
    x0,y0,x1,y1,r,z=BOX[n];x=np.linspace(x0,x1,30);y=np.linspace(y0,y1,30);a,b=np.meshgrid(x,y);mx,my=merc(a,b);k=2**z/(2*Q)
    return int((mx.min()+Q)*k),int((mx.max()+Q)*k),int((Q-my.max())*k),int((Q-my.min())*k),z
def get():
    import requests,concurrent.futures as cf
    os.makedirs(W,exist_ok=True);s=requests.Session();s.mount('https://',requests.adapters.HTTPAdapter(pool_maxsize=16,max_retries=4))
    J=[]
    for n in BOX:
        a,b,c,d,z=span(n);J+=[(f'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}',W+f'{z}_{x}_{y}.jpg') for x in range(a,b+1) for y in range(c,d+1)]
    J+=[(f'https://www2.census.gov/geo/tiger/TIGER2022/AREAWATER/tl_2022_{c}_areawater.zip',W+c+'.zip') for c in COUNTY]+[('https://www2.census.gov/geo/tiger/GENZ2022/shp/cb_2022_us_county_500k.zip',W+'county.zip')]
    J=[j for j in J if not os.path.exists(j[1])];print(len(J),'files')
    def one(j):
        r=s.get(j[0],timeout=60)
        if r.status_code==200:open(j[1],'wb').write(r.content);return 0
        return 1
    with cf.ThreadPoolExecutor(12) as e:print('failed',sum(e.map(one,J)))
def shapes(p):
    import shapefile
    z=zipfile.ZipFile(p);n=[x[:-4] for x in z.namelist() if x.endswith('.shp')][0]
    r=shapefile.Reader(shp=io.BytesIO(z.read(n+'.shp')),dbf=io.BytesIO(z.read(n+'.dbf')),shx=io.BytesIO(z.read(n+'.shx')));return r.iterShapeRecords()
def rings(s):
    p=np.array(s.points);i=list(s.parts)+[len(p)]
    for a,b in zip(i,i[1:]):x,y=F.transform(p[a:b,0],p[a:b,1]);yield np.column_stack([(np.asarray(x)-X0)*FT,(np.asarray(y)-Y0)*FT])
def area(r):x,y=r[:,0],r[:,1];return (np.dot(x[:-1],y[1:])-np.dot(x[1:],y[:-1]))/2
def draw(n):
    x0,y0,x1,y1,r,z=BOX[n];w,h=round((x1-x0)/r),round((y1-y0)/r);a,b,c,d,_=span(n)
    M=np.zeros(((d-c+1)*256,(b-a+1)*256,3),np.uint8);miss=0
    for x in range(a,b+1):
        for y in range(c,d+1):
            try:M[(y-c)*256:(y-c+1)*256,(x-a)*256:(x-a+1)*256]=np.asarray(Image.open(W+f'{z}_{x}_{y}.jpg').convert('RGB'))
            except Exception:miss+=1
    k=2**z*256/(2*Q);S=2;o=np.zeros((h,w,3),np.float32);yy=np.arange(h);xx=np.arange(w)   # 2x2 samples a pixel
    G=(M/255.).astype(np.float32)**2.2
    for t in range(0,h,256):
        for u in range(S):
            for v in range(S):
                X,Y=np.meshgrid(x0+(xx+(u+.5)/S)*r,y1-(yy[t:t+256]+(v+.5)/S)*r);mx,my=merc(X,Y);px=(mx+Q)*k-a*256-.5;py=(Q-my)*k-c*256-.5
                i,j=np.floor(px).astype(int),np.floor(py).astype(int);f=(px-i)[...,None].astype(np.float32);g=(py-j)[...,None].astype(np.float32);i=np.clip(i,0,M.shape[1]-2);j=np.clip(j,0,M.shape[0]-2)
                o[t:t+256]+=((G[j,i]*(1-f)+G[j,i+1]*f)*(1-g)+(G[j+1,i]*(1-f)+G[j+1,i+1]*f)*g)/S/S
    # land mask, drawn at twice the size
    m=Image.new('L',(w*2,h*2),0);dr=ImageDraw.Draw(m);P=lambda q:[((a-x0)/r*2,(y1-b)/r*2) for a,b in q]
    hit=lambda q:q[:,0].max()>x0-500 and q[:,0].min()<x1+500 and q[:,1].max()>y0-500 and q[:,1].min()<y1+500
    for s in shapes(W+'county.zip'):
        if s.record['STATEFP'] in('34','36','09','42'):
            for q in rings(s.shape):
                if hit(q) and len(q)>3:dr.polygon(P(q),fill=255)
    for c2 in COUNTY:
        try:it=shapes(W+c2+'.zip')
        except Exception as e:print('no water for',c2);continue
        for s in it:
            for q in rings(s.shape):
                if hit(q) and len(q)>3 and abs(area(q))>r*r*4:dr.polygon(P(q),fill=0 if area(q)<0 else 255)
    m=np.asarray(m.resize((w,h),Image.LANCZOS)).astype(np.float32)/255
    print(n,w,h,'missing photos',miss,'land',m.mean().round(3));return o,m
def grade(o):   # photo to surface color: take out the haze, then a little more contrast and color
    lo=np.percentile(o,1.2,axis=(0,1))*.85;o=np.clip(o-lo,0,None);l=o@np.array([.25,.65,.1],np.float32);o=l[...,None]+(o-l[...,None])*1.25;return np.clip(o*(.20/max(np.percentile(l,60),1e-3)),0,1)
def even(o,m,k=70):   # the far photos were taken on different days: bring every region to one tone
    from PIL import Image as I
    f=lambda a:np.asarray(I.fromarray(a.astype(np.float32)).resize((a.shape[1]//k,a.shape[0]//k),I.BOX).resize((a.shape[1],a.shape[0]),I.BICUBIC))
    w=np.maximum(f(m.astype(np.float32)),.02);t=np.median(o[m>.5],axis=0)
    for c in range(3):
        a=np.maximum(f(np.where(m>.5,o[...,c],0))/w,.01);o[...,c]*=(t[c]/a)**.8
    return np.clip(o,0,1)
def main():
    os.makedirs(REPO+'/data/around',exist_ok=True)
    for n in [a for a in sys.argv[1:] if a in BOX] or BOX:
        o,m=draw(n);o=grade(np.where(m[...,None]>.5,o,np.median(o[m>.5],axis=0)))
        if n=='far':o=even(o,m)
        im=np.dstack([(np.clip(o,0,1)**(1/2.2)*255),m*255]).round().astype(np.uint8);im=Image.fromarray(im,'RGBA')
        for s,t in((1,''),(2,'-s')):
            q=im if s==1 else im.resize((im.width//2,im.height//2),Image.LANCZOS);p=REPO+f'/data/around/{n}{t}.webp';q.save(p,quality=60 if n=='near' else 66,method=6,alpha_quality=70);print(p,q.size,os.path.getsize(p))
if __name__=='__main__':get() if 'get' in sys.argv else main()

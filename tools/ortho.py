import sys;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from common import *
import math,os,collections
from PIL import Image,ImageDraw,ImageFilter
from multiprocessing import Pool
OUT=REPO+'/data/roofs/'
BK=3;TS=512;PX=1024;TI=Transformer.from_crs(2263,4326,always_xy=True)
MG=64
def illum(im,k):
    # lift baked shadows: compare to a wide blur of roof-only luminance, neutralise blue cast in the dark
    L=im@np.array([.3,.59,.11]);w=k.astype('f4')
    t=np.clip((95-L)/70,0,1)[...,None]
    g=np.clip(95/np.maximum(L,16),1,2.7)[...,None]
    M=im@np.array([.5,.42,.08]);v=M[...,None]*g
    neu=v*np.array([1.04,1.0,.95])
    o=im*(1-t)+(neu*.88+im*g*.12)*t
    return np.clip(o,0,255)
def region(xa,ya,size,polys,own):
    PXN=int(size*2);n=65;xs=xa+np.linspace(0,1,n)*size;ys=ya+size-np.linspace(0,1,n)*size;X,Y=np.meshgrid(xs,ys)
    lo,la=TI.transform(X/FT+X0,Y/FT+Y0);N=2**18*256
    px=(np.array(lo)+180)/360*N;py=(1-np.arcsinh(np.tan(np.radians(la)))/math.pi)/2*N
    x0,y0,x1,y1=int(px.min()//256),int(py.min()//256),int(px.max()//256),int(py.max()//256)
    M=np.full(((y1-y0+1)*256,(x1-x0+1)*256,3),128,'u1')
    for a in range(x0,x1+1):
        for b in range(y0,y1+1):
            p=D+f'img18/{a}_{b}.jpg'
            if os.path.exists(p):
                try:M[(b-y0)*256:(b-y0+1)*256,(a-x0)*256:(a-x0+1)*256]=np.asarray(Image.open(p).convert('RGB'))
                except Exception:pass
    mask=Image.new('L',(PXN,PXN),0);d=ImageDraw.Draw(mask)
    for g in polys:
        for p in getattr(g,'geoms',[g]):
            if p.geom_type!='Polygon':continue
            r=[((x-xa)*2,(ya+size-y)*2) for x,y in np.array(p.exterior.coords)[:,:2]]
            if len(r)>2:d.polygon(r,fill=255,outline=255)
    k=np.asarray(mask.filter(ImageFilter.MaxFilter(5)))>0
    im=np.full((PXN,PXN,3),118,'u1')
    for r0 in range(0,PXN,512):
        r1=min(PXN,r0+512)
        def up(g):return np.asarray(Image.fromarray(g.astype('f4')).resize((PXN,r1-r0),Image.BILINEAR,box=(.5,.5+r0/PXN*(n-1),n-.5,.5+r1/PXN*(n-1))))
        U=np.clip(up(px-x0*256),0,M.shape[1]-1.01);V=np.clip(up(py-y0*256),0,M.shape[0]-1.01)
        a=U.astype(int);b=V.astype(int);u=(U-a)[...,None];v=(V-b)[...,None]
        q=(M[b,a]*(1-u)*(1-v)+M[b,a+1]*u*(1-v)+M[b+1,a]*(1-u)*v+M[b+1,a+1]*u*v)
        kk=k[r0:r1];im[r0:r1]=np.where(kk[...,None],illum(q,kk),118)
    o={}
    for key,g in own:
        b=g.bounds;xs=np.random.default_rng(0).uniform(b[0],b[2],60);ys=np.random.default_rng(1).uniform(b[1],b[3],60);m=shapely.contains_xy(g,xs,ys)
        sx=np.clip(((xs[m]-xa)*2).astype(int),0,PXN-1);sy=np.clip(((ya+size-ys[m])*2).astype(int),0,PXN-1)
        c=np.median(im[sy,sx],axis=0) if m.sum()>2 else np.array([138,135,130]);o[key]=int(c[0])<<16|int(c[1])<<8|int(c[2])
    return im,o
def block(a):
    (bi,bj),polys,own=a;S=BK*TS
    im,o=region(bi*S-MG,bj*S-MG,S+2*MG,polys,own)
    p=OUT+f'{bi}_{bj}.jpg';Image.fromarray(im).save(p,quality=56,optimize=True,subsampling=2);return o,os.path.getsize(p),(bi,bj)
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True)
    loc=pickle.load(open(D+'work/loc.pkl','rb'));fs=load('buildings');g=geoms(fs)
    B=collections.defaultdict(list);S=BK*TS
    for k,(i,j,n) in loc.items():
        if not isinstance(k,tuple):B[i//BK,j//BK].append(((i,j,n),g[k]))
    t=shapely.STRtree(g)
    jobs=[(b,[g[q] for q in t.query(shapely.box(b[0]*S-MG,b[1]*S-MG,(b[0]+1)*S+MG,(b[1]+1)*S+MG))],own) for b,own in B.items()]
    with Pool(4) as p:r=p.map(block,jobs,chunksize=1)
    o={}
    for a,_,_ in r:o.update(a)
    pickle.dump((o,sorted(x[2] for x in r)),open(D+'work/roof.pkl','wb'));print(len(r),'blocks',sum(x[1] for x in r)/1e6,'MB',max(x[1] for x in r)/1e6)

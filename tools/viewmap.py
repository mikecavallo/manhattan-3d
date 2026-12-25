"""data/water.png: a coarse map (one pixel is 40 m) of what a window can look out on.
0 land, 40 Hudson River, 80 East River, 120 Harlem River, 160 New York Harbor, 200 Central Park."""
import json,glob,numpy as np
from PIL import Image,ImageDraw
from common import REPO,ll
C=40;T={}
for f in glob.glob(REPO+'/data/b/*.json'):
    for k,t in json.load(open(f)).items(): T[tuple(map(int,k.split('_')))]=t.get('l',{}).get('land',[])
i0,i1=min(i for i,_ in T),max(i for i,_ in T);j0,j1=min(j for _,j in T),max(j for _,j in T);W=(i1-i0+1)*512;H=(j1-j0+1)*512
S=10;im=Image.new('1',(W//S,H//S),0);d=ImageDraw.Draw(im)
for (i,j),L in T.items():
    for poly in L:
        for n,q in enumerate(poly):
            p=np.cumsum(np.array(q,float).reshape(-1,2),0)/10+[(i-i0)*512,(j-j0)*512];p[:,1]=H-p[:,1];d.polygon([tuple(v/S) for v in p],fill=0 if n else 1)
land=np.asarray(im)[:H//C*4,:W//C*4].reshape(H//C,4,W//C,4).mean((1,3))>.5
P=lambda lo,la: ll(np.array([[lo,la]],float))[0]
a,b=P(-74.0155,40.7005),P(-73.9265,40.8755);y,x=np.mgrid[0:H//C,0:W//C];X=i0*512+(x+.5)*C;Y=j0*512+H-(y+.5)*C
side=(b[0]-a[0])*(Y-a[1])-(b[1]-a[1])*(X-a[0]);o=np.where(side>0,40,np.where(Y<P(-73.93,40.797)[1],80,120));o[Y<P(-74.01,40.7005)[1]]=160;o[land]=0
cp=Image.new('1',(W//C,H//C),0);ImageDraw.Draw(cp).polygon([((p[0]-i0*512)/C,(j0*512+H-p[1])/C) for p in (P(-73.9819,40.7681),P(-73.9582,40.8005),P(-73.9493,40.7968),P(-73.9730,40.7644))],fill=1);o[np.asarray(cp)]=200
Image.fromarray(o.astype('uint8')).save(REPO+'/data/water.png',optimize=True);print(o.shape,i0,j0,H,np.unique(o,return_counts=True))

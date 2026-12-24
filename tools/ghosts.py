"""Shops whose building is gone from the city's footprint file: keep them in search, but draw no storefront (width 0)."""
import json,glob,math,os
import shapely
from shapely.geometry import Polygon
from shapely import STRtree,points
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P=[];S=[];D={f:json.load(open(f)) for f in glob.glob('data/b/*.json')}
for f,d in D.items():
    for k,t in d.items():
        i,j=map(int,k.split('_'));ox,oy=i*512,j*512;g=t.get('g') or [];p=0
        for b in range(len(t['b']) if g else 0):
            n=g[p];p+=1;px=py=0
            for _ in range(n):
                s=g[p];nr=g[p+1];p+=2 if s else 3
                for r in range(nr):
                    c=g[p];p+=1;R=[]
                    for _ in range(c):px+=g[p];py+=g[p+1];p+=4 if s else 3;R.append((ox+px/20,oy+py/20))
                    if r==0 and len(R)>2:P.append(Polygon(R))
        S+=[(f,s,ox+s[2]/10,oy+s[3]/10,s[4]/1000) for s in t.get('s') or []]
T=STRtree(shapely.make_valid(P));ok=set()
for d in(.6,1.5,3):ok|=set(T.query(points([(x-math.cos(a)*d,y-math.sin(a)*d) for _,_,x,y,a in S]),predicate='within')[0].tolist())
W=set();n=0
for i,(f,s,*_) in enumerate(S):
    if i not in ok:
        n+=1
        if s[5]:s[5]=0;W.add(f)
for f in W:open(f,'w').write(json.dumps(D[f],separators=(',',':'),ensure_ascii=False))
print(n,'shops without a building,',len(W),'files changed')

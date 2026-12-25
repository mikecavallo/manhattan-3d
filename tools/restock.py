"""Put the shops from places.py on the map: walls, cards and search. Changes nothing else, so shops can be refreshed without rebuilding the city."""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import D,REPO,np
import json,glob,math,pickle,collections
os.chdir(REPO);TS=512;PLC=pickle.load(open(D+'work/places.pkl','rb'));loc=pickle.load(open(D+'work/loc.pkl','rb'))
F={};T={}
for f in glob.glob('data/b/*.json'):
    F[f]=json.load(open(f))
    for k,t in F[f].items():T[tuple(map(int,k.split('_')))]=t
WALL={}
def walls(ij):   # every street-level wall of a tile, by building
    if ij in WALL:return WALL[ij]
    t=T[ij];g=t.get('g') or [];p=0;W=[]
    for b in range(len(t['b']) if g else 0):
        n=g[p];p+=1;px=py=0;L=[];e=t['b'][b][8]/10
        for _ in range(n):
            s=g[p];nr=g[p+1];p+=2 if s else 3
            for _ in range(nr):
                c=g[p];p+=1;R=[]
                for _ in range(c):
                    px+=g[p];py+=g[p+1];R.append((ij[0]*TS+px/20,ij[1]*TS+py/20,g[p+2]/10 if s else 1e9,g[p+(3 if s else 2)]));p+=4 if s else 3
                for i,(x,y,z,w) in enumerate(R):
                    q=R[(i+1)%c];v=w/10
                    if w==0 or w>0 and v<=e+1.6 and min(z,q[2])>v+2:L.append((x,y,q[0],q[1]))
        W.append(np.array(L,float).reshape(-1,4))
    WALL[ij]=W;return W
def snap(S,x,y,a,w):   # slide a shopfront onto the wall it belongs to; None when there is no wall near it
    n=np.array([math.cos(a),math.sin(a)]);A=S[:,:2];d=S[:,2:]-A;L=np.hypot(d[:,0],d[:,1]);ok=L>.8;A=A[ok];d=d[ok];L=L[ok]
    if not len(A):return None
    N=np.column_stack([d[:,1],-d[:,0]])/L[:,None];dn=N@n;N=np.where(dn[:,None]<0,-N,N);dn=abs(dn)
    for sh in(0,-.35,.35):
        o=np.array([x-n[1]*w*sh,y+n[0]*w*sh])
        with np.errstate(divide='ignore',invalid='ignore'):
            t=((A-o)*N).sum(1)/(N@n);h=o+t[:,None]*n;u=((h-A)*d).sum(1)/L**2
        m=(dn>.72)&(u>=-.01)&(u<=1.01)&(t<5)&(t>-6)
        if m.any():break
    else:return None
    i=np.flatnonzero(m)[np.argmax(t[m])];D_=d[i]/L[i];c=(np.array([x,y])+n*t[i]-A[i])@D_
    if L[i]<w:
        if L[i]>2.4:w=L[i];c=L[i]/2
    else:c=min(max(c,w/2),L[i]-w/2)
    p=A[i]+D_*c
    return None if math.hypot(p[0]-x,p[1]-y)>7 else (p[0],p[1],math.atan2(N[i][1],N[i][0]),w)
st=collections.defaultdict(list);ov=collections.defaultdict(list);psr=[];C=collections.Counter();G=PLC['G'];BLANK={G.index('unnamed'),G.index('vacant')}
for n,g,x,y,a,w,b,pr in PLC['out']:
    if b not in loc:C['building not drawn']+=1;continue
    i,j,bi=loc[b];q=snap(walls((i,j))[bi],x,y,a,w)
    if q:x,y,a,w=q
    elif g in BLANK:C['no wall']+=1;continue
    else:C['no wall, card only']+=1;ov[i,j].append([n,g,bi]);psr.append([n,g,int(x),int(y)]);continue
    st[i,j].append([n,g,round((x-i*TS)*10),round((y-j*TS)*10),round(a*1000),round(w*10),bi,pr]);C['on the street']+=1
    if n:psr.append([n,g,int(x),int(y)])
for n,g,x,y,b in PLC['over']:
    if b in loc:i,j,bi=loc[b];ov[i,j].append([n,g,bi]);psr.append([n,g,int(x),int(y)])
for ij,t in T.items():
    for k,v in(('s',st.get(ij)),('v',ov.get(ij))):
        if v:t[k]=v
        else:t.pop(k,None)
for f,d in F.items():open(f,'w').write(json.dumps(d,separators=(',',':'),ensure_ascii=False))
dump=lambda o,f:open('data/'+f,'w').write(json.dumps(o,separators=(',',':'),ensure_ascii=False))
S=json.load(open('data/search.json'));S['p']=psr;dump(S,'search.json');I=json.load(open('data/index.json'));I['cats']=G;dump(I,'index.json')
print(dict(C),'in search',len(psr))

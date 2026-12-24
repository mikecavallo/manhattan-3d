# Step 2 of 2: rounds off the low-poly bodies with curved patches and packs near and far versions for cars.js.
import numpy as np,json,struct,sys,base64
D=sys.argv[1].rstrip('/')+'/'
def pn(P,U,N,EX,crease):
    # one curved-patch subdivision; edges between differing normals stay straight so nothing cracks
    n=len(P);i,j=[0,1,2],[1,2,0];w=lambda a,b,na:((b-a)*na).sum(-1,keepdims=True)
    mids=[];mn=[];mu=[]
    for a,b in zip(i,j):
        pa,pb,na,nb=P[:,a],P[:,b],N[:,a],N[:,b];b1=(2*pa+pb-w(pa,pb,na)*na)/3;b2=(2*pb+pa-w(pb,pa,nb)*nb)/3
        cur=(pa+pb)/8+(b1+b2)*3/8;flat=(pa+pb)/2;k=crease[:,a][:,None];m=np.where(k,flat,cur);d=m-flat;L=np.linalg.norm(pb-pa,axis=1,keepdims=True);dl=np.linalg.norm(d,axis=1,keepdims=True);m=flat+d*np.minimum(1,.12*L/np.maximum(dl,1e-9))
        mids.append(m);q=na+nb;mn.append(q/np.maximum(np.linalg.norm(q,axis=1,keepdims=True),1e-9));mu.append((U[:,a]+U[:,b])/2)
    m0,m1,m2=mids;n0,n1,n2=mn;u0,u1,u2=mu;c0,c1,c2=crease.T;F=np.zeros(n,bool)
    f=lambda A,a,b,c:np.concatenate([np.stack([A[:,0],a,c],1),np.stack([a,A[:,1],b],1),np.stack([c,b,A[:,2]],1),np.stack([a,b,c],1)])
    return f(P,m0,m1,m2),f(U,u0,u1,u2),f(N,n0,n1,n2),[np.concatenate([e]*4) for e in EX],np.concatenate([np.stack([c0,F,c2],1),np.stack([c0,c1,F],1),np.stack([F,c1,c2],1),np.zeros((n,3),bool)])
def creases(P,N):
    k=np.round(P.reshape(-1,3)*500).astype(int).reshape(-1,3,3);E={}
    for t in range(len(P)):
        for a,b in((0,1),(1,2),(2,0)):
            ka,kb=tuple(k[t,a]),tuple(k[t,b]);e=(min(ka,kb),max(ka,kb));q=(N[t,a],N[t,b]) if ka<=kb else (N[t,b],N[t,a]);E.setdefault(e,[]).append(q)
    C=np.zeros((len(P),3),bool)
    for t in range(len(P)):
        for s,(a,b) in enumerate(((0,1),(1,2),(2,0))):
            ka,kb=tuple(k[t,a]),tuple(k[t,b]);l=E[(min(ka,kb),max(ka,kb))];C[t,s]=len(l)<2 or any(np.dot(x[0],l[0][0])<.995 or np.dot(x[1],l[0][1])<.995 for x in l)
    return C
def pack(sets):
    vb=bytearray();ib=[];V={};cnt=[]
    for P,U,N,(WC,KD) in sets:
        n0=len(ib)
        for t in range(len(P)):
            tri=[]
            for c in range(3):
                p=np.round(P[t,c]*4000).astype(int);nn=np.clip(np.round(N[t,c]*127),-127,127).astype(int);u=np.clip(np.round(U[t,c]*65535),0,65535).astype(int);w=np.round(WC[t,:2]*4000).astype(int)
                b=struct.pack('<3hH3bB2H2h',*p,0,*nn,int(KD[t]),*u,*w);i=V.get(b)
                if i is None:i=len(V);V[b]=i;vb+=b
                tri.append(i)
            if len(set(tri))==3:ib+=tri
        cnt.append(len(ib)-n0)
    assert len(V)<65536;return struct.pack('<3I',len(V),*cnt)+bytes(vb)+np.array(ib,'<u2').tobytes(),len(V),cnt
meta=json.load(open(D+'meta.json'))
for i,m in enumerate(meta):
    z=np.load(D+m['n']+'.npz');P,U,N,WC,LY,win=[z[k] for k in('P','U','N','WC','LY','win')];U=U.copy();fl=np.floor(U.min(1,keepdims=True)+1e-5);U=U-fl;U[...,1]=1-U[...,1];wh=LY>0
    if wh.any():U[wh,:,0]=U[wh,:,0].clip(0,1)/2+(0 if m['n'] in('sedan','hatch') else .5)
    KD=np.where(wh,1,np.where(win,2,0))
    if m['n']=='fire':KD=np.where((KD==0)&(U.max(1)[:,0]>1.01),0,KD)
    if m['n']=='hatch':P=P.copy();P[wh,:,0]-=np.sign(P[wh].mean(1)[:,:1])*.075
    lo=(P,U,N,(WC,KD));hi=lo;Cr=creases(P,N);lv=2 if m['n'] in('sedan','hatch','pickup') else 1
    H=(P,U,N,[WC,KD],Cr)
    for _ in range(lv):H=pn(*H)
    hi=(H[0],H[1],H[2],tuple(H[3]));by,nv,cnt=pack([hi,lo]);open(D+f'{i}.txt','wb').write(base64.b64encode(by));ax=sorted({(round(float(a[1]),2),round(float(a[2]),3)) for a in WC[wh]});m['axles']=ax;print(m['n'],'verts',nv,'tris',[c//3 for c in cnt],'kB',len(by)//1024,ax)
json.dump(meta,open(D+'cars.json','w'))

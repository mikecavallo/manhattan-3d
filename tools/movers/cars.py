# Step 1 of 2: cleans up the Open Robotics vehicle meshes (CC0) and paints their lamp, glass and body masks.
# usage: python3 cars.py <folder with the downloaded models> <work folder>, then carpack.py <work folder>
import numpy as np,sys,os,json,re,xml.etree.ElementTree as ET
from PIL import Image,ImageFilter,ImageDraw
F=sys.argv[1].rstrip('/')+'/';OUT=sys.argv[2];os.makedirs(OUT,exist_ok=True)
def obj(p):
    V,T,tri=[],[],[];m=''
    for l in open(p,errors='ignore'):
        s=l.split()
        if not s:continue
        if s[0]=='v':V.append([float(x) for x in s[1:4]])
        elif s[0]=='vt':T.append([float(x) for x in s[1:3]])
        elif s[0]=='usemtl':m=s[1]
        elif s[0]=='f':
            q=[[int(y) if y else 0 for y in x.split('/')] for x in s[1:]]
            for i in range(1,len(q)-1):tri.append((m,[q[0],q[i],q[i+1]]))
    V=np.array(V);T=np.array(T);P=np.array([[V[c[0]-1] for c in t] for _,t in tri]);U=np.array([[T[c[1]-1] if len(c)>1 and c[1] else (0,0) for c in t] for _,t in tri]);return P,U,[m for m,_ in tri]
def dae(p):
    n={'c':'http://www.collada.org/2005/11/COLLADASchema'};r=ET.parse(p).getroot();P=[];U=[];M=[]
    unit=float(r.find('.//c:unit',n).get('meter'));print('dae unit',unit,r.find('.//c:up_axis',n).text)
    for g in r.findall('.//c:geometry',n):
        src={s.get('id'):np.array(s.find('c:float_array',n).text.split(),float).reshape(-1,int(s.find('.//c:accessor',n).get('stride'))) for s in g.findall('.//c:source',n)};vm={v.get('id'):v.find('c:input',n).get('source')[1:] for v in g.findall('.//c:vertices',n)}
        for t in g.findall('.//c:triangles',n)+g.findall('.//c:polylist',n):
            I=[(i.get('semantic'),i.get('source')[1:],int(i.get('offset'))) for i in t.findall('c:input',n)];st=max(i[2] for i in I)+1;ix=np.array(t.find('c:p',n).text.split(),int).reshape(-1,st)
            po=[i for i in I if i[0]=='VERTEX'][0];uo=[i for i in I if i[0]=='TEXCOORD'][0]
            if t.tag.endswith('polylist'):
                vc=np.array(t.find('c:vcount',n).text.split(),int);assert (vc==3).all(),set(vc)
            P.append(src[vm[po[1]]][ix[:,po[2]]].reshape(-1,3,3));U.append(src[uo[1]][ix[:,uo[2]]][:,:2].reshape(-1,3,2));M+=[t.get('material')]*(len(ix)//3)
    print(len(M),set(M));return np.concatenate(P),np.concatenate(U),M
def rgba(p):return np.asarray(Image.open(p).convert('RGBA').resize((1024,1024),Image.LANCZOS)).astype(float)
def posmap(P,U,S=512):
    pm=np.full((S,S,3),np.nan)
    for p,u in zip(P,U):
        q=np.stack([(u[:,0]%1.00001)*S,(1-u[:,1]%1.00001)*S],1);lo=np.floor(q.min(0)-1).astype(int).clip(0,S-1);hi=np.ceil(q.max(0)+1).astype(int).clip(0,S-1);a,b,c=q;d=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        if abs(d)<1e-6:continue
        X,Y=np.meshgrid(np.arange(lo[0],hi[0]+1)+.5,np.arange(lo[1],hi[1]+1)+.5);w1=((X-a[0])*(c[1]-a[1])-(c[0]-a[0])*(Y-a[1]))/d;w2=((b[0]-a[0])*(Y-a[1])-(X-a[0])*(b[1]-a[1]))/d;k=(w1>-.02)&(w2>-.02)&(w1+w2<1.02)
        if k.any():
            w=np.stack([1-w1-w2,w1,w2],-1)@p;s=pm[lo[1]:hi[1]+1,lo[0]:hi[0]+1];s[k]=w[k]
    return pm
def up_(m):
    k=np.isnan(m);x=np.where(k,-99,m);return np.where(np.repeat(np.repeat(k,2,0),2,1),np.nan,np.repeat(np.repeat(x,2,0),2,1))
def up(m):return np.asarray(Image.fromarray((m*255).clip(0,255).astype('uint8')).resize((1024,1024),Image.BILINEAR)).astype(float)/255
def normals(P):
    # smooth across edges flatter than 42 degrees
    fn=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]);ar=np.linalg.norm(fn,axis=1);fu=fn/np.maximum(ar,1e-12)[:,None];key=np.round(P.reshape(-1,3)*500).astype(int);D={}
    for i,k in enumerate(map(tuple,key)):D.setdefault(k,[]).append(i//3)
    N=np.zeros((len(P)*3,3))
    for i,k in enumerate(map(tuple,key)):
        f=np.array(D[k]);j=f[(fu[f]@fu[i//3])>.74];N[i]=(fu[j]*ar[j,None]).sum(0)
    return (N/np.maximum(np.linalg.norm(N,axis=1),1e-9)[:,None]).reshape(-1,3,3)
lum=lambda c:c[...,0]*.3+c[...,1]*.59+c[...,2]*.11
def poly(pts,S=1024,s=600):
    im=Image.new('L',(S,S));ImageDraw.Draw(im).polygon([(x*S/s,y*S/s) for x,y in pts],fill=255);return np.asarray(im)/255.
G3=F+'Prius_Hybrid/materials/textures/Wheels3.png';G1=F+'SUV/materials/textures/wheels_01.png'
CFG=[dict(n='sedan',src='Prius_Hybrid/meshes/Hybrid.obj',tex='Prius_Hybrid/materials/textures/Hybrid.png',s=.01,win='Windows',drop='Interior',wh=0,L=4.62),
 dict(n='hatch',src='Hatchback/meshes/hatchback.obj',tex='Hatchback/materials/textures/hatchback.png',s=.0254,wh=0,L=4.0),
 dict(n='pickup',src='Pickup/meshes/pickup.dae',tex='Pickup/materials/textures/pickup_diffuse.jpg',s=.0254,wh=1,L=5.85),
 dict(n='van',src='two/Ambulance/meshes/ambulance.obj',tex='two/Ambulance/materials/textures/ambulance.png',s=.0254,wh=1,L=7.3),
 dict(n='bus',src='two/Bus/meshes/bus.obj',tex='two/Bus/materials/textures/bus.png',s=.01,wh=1,L=12.2),
 dict(n='fire',src='two/Fire_truck/meshes/fire_truck.obj',tex='two/Fire_truck/materials/textures/fire_truck.png',s=.1,wh=1,L=12.4)]
meta=[]
for ci,c in enumerate(CFG):
    P,U,M=(dae if c['src'].endswith('dae') else obj)(F+c['src']);M=np.array(M);k=np.array([not(c.get('drop') and c['drop'] in m) for m in M]);P,U,M=P[k],U[k],M[k]
    P=P*c['s'];wheel=np.array([bool(re.search('wheel',m,re.I)) for m in M])
    if P[...,1].max()-P[...,1].min()<P[...,0].max()-P[...,0].min():P=P[...,[1,0,2]]*[1,-1,1]
    P=P[...,[0,2,1]]*[1,1,-1]                  # up is y, nose is +z once the check below has run
    tx=rgba(F+c['tex']);body=~wheel&np.array([m!=c.get('win') for m in M]);pm=posmap(P[body],U[body])
    red=(tx[...,0]>110)&(tx[...,0]>tx[...,1]*2.2)&(tx[...,0]>tx[...,2]*1.9);rz=np.nanmedian(pm[...,2][red[::2,::2]&~np.isnan(pm[...,2])]) if c['n'] in('sedan','hatch','pickup','bus') else 0
    c['flip']=bool(rz>0) if c['n'] not in('van','fire') else c.get('flip',False)
    if c['flip']:P=P*[-1,1,-1];pm=pm*[-1,1,-1]
    b=P[~wheel].reshape(-1,3) if not c.get('win') else P[body].reshape(-1,3);mid=(b[:,2].min()+b[:,2].max())/2;P=P-[0,0,mid];pm=pm-[0,0,mid];L=b[:,2].max()-b[:,2].min();W=np.abs(b[:,0]).max()
    hx,hy,hz=[up_(pm[...,j]) for j in range(3)];l=lum(tx);sat=tx[...,:3].max(-1)-tx[...,:3].min(-1);neutral=sat<26;inside=~np.isnan(hx);hy0=np.nan_to_num(hy);hz0=np.nan_to_num(hz);A=tx[...,3]/255;g=np.zeros((1024,1024));n=c['n']
    red=(tx[...,0]>90)&(tx[...,0]>tx[...,1]*1.8)&(tx[...,0]>tx[...,2]*1.6)
    if n in('sedan','hatch'):g=((A<.5)&neutral&(hy0>.85)&(l>66))*1.
    if n=='bus':g=((A<.6)&neutral&(hy0>1.25)&(l>66)&(np.abs(hx)>.02))*1.
    if n=='pickup':
        A=np.where((l>96)&neutral&(hy0>.42),1.,0.);g=(neutral&(l>17)&(l<84)&(hy0>1.18))*1.;g*=(hz0<1.6)
        A=np.asarray(Image.fromarray((A*255).astype('uint8')).filter(ImageFilter.MedianFilter(5)))/255.
        A=np.maximum(A,((l>30)&neutral&(hy0>.5)&(hy0<1.25)&(np.abs(np.nan_to_num(hx))>.8)&(l>52))*1.)
    if n=='van':
        glass=np.maximum.reduce([poly([(163,66),(238,68),(264,84),(256,166),(162,166)]),poly([(403,446),(452,448),(495,488),(495,503),(403,497)]),poly([(379,104),(420,104),(420,150),(379,150)])]);g=glass
        rr=np.asarray(Image.fromarray((red*255).astype('uint8')).filter(ImageFilter.MaxFilter(5)))>0;body_=(l>96)|rr;A=(body_&(hy0>.5)&(glass<.5))*1.
    if n=='fire':
        g=((l<70)&neutral&(hy0>1.75)&(hz0>L/2-2.6))*1.;A=np.zeros_like(A)
    front=hz0>L/2-1.1;rear=hz0<-L/2+1.0
    head=(front&(A<.5)&(g<.5)&(l>135)&(hy0>.45)&(hy0<1.35 if n!='fire' else hy0<1.6)&(np.abs(np.nan_to_num(hx))>W*.42))*1.
    tail=(rear&red&(hy0>.5)&(hy0<(1.5 if n!='bus' else 2.4))&(np.abs(np.nan_to_num(hx))>W*.35))*1.
    if n=='van':head*=(tx[...,0]>0);tail=((hz0<-L/2+.6)&red&(hy0<2.9)&(sat>90))*1.
    if n=='fire':tail=((hz0<-L/2+.8)&red&(hy0<1.3))*1.
    col=tx[...,:3].copy();variants=[(n,col,A)]
    if n=='van':  # repaint the ambulance body as a plain box truck
        k2=np.maximum.reduce([red*1.,((tx[...,2]>tx[...,0]*1.5)&(tx[...,2]>80))*1.,poly([(180,28),(325,28),(325,58),(180,58)]),poly([(18,436),(90,436),(90,466),(18,466)]),poly([(320,436),(378,436),(378,466),(320,466)]),poly([(342,56),(428,56),(428,86),(342,86)]),poly([(484,56),(516,56),(516,80),(484,80)]),poly([(165,404),(225,404),(225,462),(165,462)])]);k2=np.asarray(Image.fromarray((k2*255).astype('uint8')).filter(ImageFilter.MaxFilter(9)))/255.
        base=np.asarray(Image.fromarray(l.clip(0,255).astype('uint8')).filter(ImageFilter.MedianFilter(3))).astype(float);side=poly([(0,283),(390,283),(390,482),(0,482)]);door=poly([(330,38),(546,38),(546,162),(330,162)])
        c2=col.copy();gray=np.where(side>.5,145,np.where(door>.5,72,np.where(l>150,225,l)));gray=np.where((poly([(395,515),(594,515),(594,545),(395,545)])>.5),222,gray)
        for j in range(3):c2[...,j]=np.where(k2>.3,gray,c2[...,j])
        gain=np.where(side>.5,1.55,np.where(door>.5,2.9,1.));c2=np.clip(c2*gain[...,None],0,248);A2=np.where(k2>.3,1.,A);A2=np.where((side>.5)|(door>.5),(lum(c2)>70)*1.,A2)
        col=np.clip(col*np.where(side>.5,1.5,np.where(door>.5,2.6,1.))[...,None],0,252);col=np.where(red[...,None],np.clip(col*[1.15,.75,.75],0,255),col);variants=[('ambulance',col,np.zeros_like(A)),('truck',c2,A2)]
    smooth=lambda m,r=1.2:np.asarray(Image.fromarray((np.clip(m,0,1)*255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)))
    N=normals(P);WC=np.zeros((len(P),3));
    if wheel.any():
        cz=P[wheel].mean(1)[:,2];zs=np.sort(cz);groups=np.split(zs,np.where(np.diff(zs)>.35)[0]+1)
        for gr in groups:
            k=wheel.copy();k[wheel]=(cz>=gr[0]-1e-6)&(cz<=gr[-1]+1e-6);w=P[k].reshape(-1,3);lo,hi=w.min(0),w.max(0);r=(hi[1]-lo[1])/2;WC[k]=[(lo[1]+hi[1])/2,(lo[2]+hi[2])/2,r];print('   axle z',round((lo[2]+hi[2])/2,2),'r',round(r,3),'x',w[:,0].min().round(2),w[:,0].max().round(2),'n',k.sum())
    LY=np.where(wheel,1,0);win=np.array([m==c.get('win') for m in M])
    np.savez(f'{OUT}/{n}.npz',P=P,U=U,N=N,WC=WC,LY=LY,win=win)
    for vn,co,a in variants:
        im=Image.new('RGB',(1024,1536));im.paste(Image.fromarray(np.clip(co,0,255).astype('uint8')),(0,0));mk=Image.merge('RGB',[Image.fromarray(smooth(m)) for m in(g,head,tail)]).resize((512,512),Image.BOX);im.paste(mk,(0,1024));im.paste(Image.merge('RGB',[Image.fromarray(smooth(a,.7)).resize((512,512),Image.BOX)]*3),(512,1024));im.save(f'{OUT}/{vn}.webp',quality=90,method=6,use_sharp_yuv=True)
    meta.append(dict(n=n,L=round(float(L),2),W=round(float(W),2),H=round(float(b[:,1].max()),2)));print(n,meta[-1],'head px',int(head.sum()),'tail px',int(tail.sum()),'glass',int(g.sum()))
json.dump(meta,open(f'{OUT}/meta.json','w'))
# wheels: hub caps lose their maker's badges
im=Image.new('RGB',(1024,512));d3=Image.open(G3).convert('RGB').resize((512,512));d1=Image.open(G1).convert('RGB').resize((512,512),Image.LANCZOS)
for d in(d3,d1):
    w=ImageDraw.Draw(d)
    for x,y in((128,128),(384,128),(384,384)):
        r=11;q=d.crop((x-24,y-24,x+24,y+24)).resize((1,1));px=d.getpixel((x+17,y+4));w.ellipse((x-r,y-r,x+r,y+r),fill=tuple(int(v*.8+20) for v in q.getpixel((0,0))))
im.paste(d3,(0,0));im.paste(d1,(512,0));im.save(f'{OUT}/wheels.webp',quality=90,method=6,use_sharp_yuv=True)

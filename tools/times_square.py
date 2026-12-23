"""Lays out the Times Square screens on surveyed walls. Writes data/tsq.json.
Panel row: x, y, facing (rad), bottom, width, height, kind, group, u0, u1, group width.
kind 0 = ad reel, 1 = scrolling ticker, 2 = flag."""
import sys;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from common import *
import math
meta,res=pickle.load(open(D+'work/bld.pkl','rb'));F=load('buildings')
CX,CY=-526,-1389;UP=np.array([math.cos(math.radians(61)),math.sin(math.radians(61))]);AC=np.array([UP[1],-UP[0]])
WALL={};BASE={}
for (k,src,e,oi),parts in zip(meta,res):
    if k<0 or any('err' in p for p in parts):continue
    a=np.asarray(parts[0]['r'][0])
    if math.hypot(a[0][0]-CX,a[0][1]-CY)>560:continue
    b=F[k]['properties']['bin'];W=[];BASE[b]=e
    for p in parts:
        for r,w in zip(p['r'],p['w']):
            r=np.asarray(r)[:,:2];q=np.roll(r,-1,0)
            for i,v in enumerate(w):
                if v is not None and math.hypot(*(q[i]-r[i]))>3:W.append((r[i],q[i]))
    WALL[b]=W
OUT=[];grp=[0]
def wall(b,al,ac,hd):
    b=str(b);t=np.array([CX,CY])+UP*al+AC*ac;best=None
    for a,c in WALL[b]:
        d=c-a;L=math.hypot(*d);h=math.degrees(math.atan2(-d[0],d[1]));dh=abs((h-hd+180)%360-180)
        if dh>14:continue
        s=math.hypot(*((a+c)/2-t))+dh*.2
        if best is None or s<best[0]:best=(s,a,c,L)
    assert best and best[0]<7,(b,al,ac,hd,best and best[0])
    _,a,c,L=best;n=np.array([(c-a)[1],-(c-a)[0]])/L;r=np.array([-n[1],n[0]])
    if (c-a)@r<0:a,c=c,a
    return a,r,n,L,BASE[b]          # left end as seen from the square, rightward, outward, length, ground
def put(w,u0,u1,z0,z1,kind=0,off=.7,g=None,gu=(0,1),gw=None):
    a,r,n,L,e=w
    if g is None:grp[0]+=1;g=grp[0]
    c=a+r*(u0+u1)/2+n*off
    OUT.append([round(float(c[0]),2),round(float(c[1]),2),round(math.atan2(n[1],n[0]),4),round(e+z0,2),round(u1-u0,2),round(z1-z0,2),kind,g,round(gu[0],4),round(gu[1],4),round(gw or u1-u0,2)])
def split(w,u0,u1,n,z0,z1,gap=.7,**k):
    s=(u1-u0+gap)/n
    for i in range(n):put(w,u0+i*s,u0+(i+1)*s-gap,z0,z1,**k)
def wrap(ws,z0,z1,kind=0,off=.7):
    grp[0]+=1;g=grp[0];T=sum(u1-u0 for _,u0,u1 in ws);s=0
    for w,u0,u1 in ws:put(w,u0,u1,z0,z1,kind,off,g,(s/T,(s+u1-u0)/T),T);s+=u1-u0
def arc(c,R,a0,a1,n,e,z0,z1,kind=0):
    grp[0]+=1;g=grp[0];da=(a1-a0)/n;T=R*math.radians(a1-a0);wd=2*R*math.tan(math.radians(da/2))
    for i in range(n):
        a=math.radians(a0+(i+.5)*da);OUT.append([round(c[0]+R*math.cos(a),2),round(c[1]+R*math.sin(a),2),round(a,4),round(e+z0,2),round(wd+.02,2),round(z1-z0,2),kind,g,round(i/n,4),round((i+1)/n,4),round(T,2)])

# One Times Square: north face stack, both flanks, and the news zipper around the base
o=1022581;nt=wall(o,-196,16,60);nu=wall(o,-221,19,60);ow=wall(o,-208,13,150);oe=wall(o,-208,23,-14)
wrap([(oe,0,oe[3]),(nt,0,nt[3]),(ow,0,ow[3])],5,6.9,1)
for a,b in((8,19),(20,31),(32,47),(48,67)):put(nt,-2.6,nt[3]+2.6,a,b,off=1.2)
for a,b in((70,84),(85,101)):put(nu,0,nu[3],a,b)
for w in(ow,oe):
    put(w,.5,w[3]-1,8,22);put(w,.5,w[3]-1,23,37);split(w,.5,w[3]-1,2,38,66)
# Nasdaq corner drum
w=wall(1085682,-210,55,167);arc((-565.87,-1579.71),9.95,28,192,18,w[4],6,38);put(w,17,36,6,21);put(w,17,36,22.5,37)
# 1500 Broadway
w=wall(1022610,-119,34,160)
for z in(7.5,10.4,13.3):put(w,0,43,z,z+2.1,1)
split(w,0,43,2,16.5,25.5);put(wall(1022610,-138,44,151),1,22,28,52);put(wall(1022610,-149,55,-119),0,21,28,54)
# 1501 (Paramount) marquee
w=wall(1024706,-127,-18,-29);put(w,4,20,5.5,10.5,off=1.6);put(w,24,42,5.5,15);put(w,46,58,5.5,15)
# 1515 Broadway
w=wall(1024714,-48,-17,-29);split(w,0,50,3,6.5,21);put(w,0,50,22.5,25,1);put(wall(1024714,-75,-25,-36),.3,7.7,6.5,21)
# 1514 Broadway with roof signs
w=wall(1022624,-45,21,160);split(w,0,48,4,5.5,16.5);put(w,1,22,18.5,36);put(w,24,47,18.5,44)
# Marriott Marquis, block-long screen
w=wall(1024727,32,-42,-29);put(w,-12.5,w[3]+12.5,7,31,off=15);put(wall(1024727,9,-30,-29),1,11,34,70);put(wall(1024727,54,-39,-29),1,11,34,70)
# 1540 Broadway
w=wall(1076844,28,13,152);split(w,0,54,3,6,17.5);put(wall(1076844,26,31,151),-10,22,20,46);put(wall(1076844,1,32,-118),0,34,6,17.5)
# West side of Broadway, 46th to 47th
w=wall(1083727,87,-45,-15);put(w,.3,14.7,5.5,18);put(w,.3,14.7,19.5,38);put(w,.3,14.7,39,58)
w=wall(1088568,98,-48,-15);put(w,.2,7.6,5.5,17);put(w,.2,7.6,18.5,40)
w=wall(1024741,112,-51,-15);split(w,.3,19.5,2,5.5,13);put(w,.3,19.5,14.5,32)
w=wall(1024749,125,-54,-15);put(w,.2,6.8,5.5,13.5);put(w,.2,6.8,15,34)
w=wall(1024742,134,-57,-15);put(w,.3,12.7,5.5,18);put(w,.3,12.7,19.5,44);put(w,.3,12.7,45.5,66)
put(wall(1024742,128,-69,-119),1,17,36,72)
# TSX Broadway corner wrap
w=wall(1085493,123,13,151);wrap([(wall(1085493,142,32,61),0,11.5),(w,0,w[3]),(wall(1085493,111,16,-119),0,6)],6.5,33);put(wall(1085493,118,19,151),0,13,36,72)
# 1560 Broadway stack
w=wall(1022661,102,12,151)
for a,b in((5.5,17),(18,31),(32,44),(45,57)):put(w,.4,w[3]-.4,a,b)
w=wall(1022661,93,26,-119);put(w,.3,14,19,36);put(w,.3,14,37,56)
put(wall(1022660,84,13,-180),.2,6.6,5.5,16)
# Two Times Square, the tower of screens facing south
w=wall(1024757,172,-26,-114)
for a,b in((18,30),(31,43),(44,56),(57,69),(70,82)):put(w,-1.6,w[3]+1.6,a,b,off=1.2)
w=wall(1024757,200,-18,-29);split(w,0,40,3,5.5,15.5);put(wall(1024757,198,-20,-22),1,31,18,40)
w=wall(1024757,196,-37,157);split(w,0,31,2,5.5,18);put(w,1,31,19.5,42)
# 20 Times Square, 7th Avenue around to 47th Street
w=wall(1083718,173,12,151);s=wall(1083718,159,33,-119);wrap([(w,0,w[3]),(s,0,s[3])],7.5,36.5);put(wall(1083718,191,21,61),0,13.5,7.5,22)
w=wall(1091979,199,13,154);put(w,.3,14.6,5.5,20);put(w,.3,14.6,21.5,46)
# 1585 Broadway market ribbons
w=wall(1076193,191,-70,-15)
for z in(6.5,9.6,12.7):put(w,0,42,z,z+2.2,1)
split(wall(1076193,190,-76,-16),0,43,2,20,36.5)
# 1600 Broadway
split(wall(1087187,257,-52,160),0,32,3,5,13.5);put(wall(1087187,260,-22,-29),0,11.7,16,42)
w=wall(1087187,245,-34,-119)
for a,b in((16,32),(33,49),(50,67)):put(w,0,11.7,a,b)
put(wall(1076195,266,-92,-29),.5,22.5,8,30)
# 7th Avenue storefront rows
for b,al,hd,L,zz in((1022686,209,151,8,((5.5,13.5),)),(1089850,218,151,7,((5.5,17),)),(1022688,247,151,15,((5.5,19),(20.5,42))),(1022689,259,151,8,((5.5,17),)),(1022690,266,151,7,((5.5,22),))):
    w=wall(b,al,13,hd)
    for a,c in zz:put(w,.2,w[3]-.2,a,c)
split(wall(1022699,285,13,151),0,30,2,5.5,17);put(wall(1024777,289,-18,-29),0,12,5,11)
put(wall(1084667,350,14,151),0,58,6,16.5);put(wall(1024795,335,-18,-29),1,30,6,20)
# South end
w=wall(1024686,-187,-17,-29);put(w,0,13.6,7,34);put(w,0,13.6,35,64);put(wall(1024686,-206,-20,-29),0,22,6,22)
put(wall(1024656,-270,-24,69),0,10,8,32);put(wall(1086069,-270,27,61),0,26,8,24)
f=1090889;put(wall(f,-147,8,150),.3,12.4,1,4.6,2,off=.2);put(wall(f,-146,13,-20),.3,12.4,1,4.6,2,off=.2)
P=lambda al,ac:[round(float(v),2) for v in np.array([CX,CY])+UP*al+AC*ac]
t=wall(1085637,141,-23,61);s=wall(1085637,123,-20,-119)
# open plaza spots where people stand around
near=lambda n:[g for g in geoms(load(n)) if g is not None and not g.is_empty and g.distance(shapely.Point(CX,CY))<260]
pz=shapely.union_all(near('plaza')).difference(shapely.union_all(near('roadbed')))
bl=shapely.union_all([shapely.Polygon(np.asarray(p[0]['r'][0])[:,:2]).buffer(0) for (k,*_),p in zip(meta,res) if k>=0 and not any('err' in x for x in p) and math.hypot(p[0]['r'][0][0][0]-CX,p[0]['r'][0][0][1]-CY)<450])
ok=pz.buffer(-.8).difference(bl.buffer(1.2));R=np.random.default_rng(4);b=ok.bounds;q=np.c_[R.uniform(b[0],b[2],80000),R.uniform(b[1],b[3],80000)];q=q[shapely.contains_xy(ok,q[:,0],q[:,1])][:700]
print('plaza',round(pz.area),round(ok.area),'m2',len(q))
json.dump(dict(p=OUT,q=[[round(float(x),1),round(float(y),1)] for x,y in q],ball=[*P(-229,20),round(BASE['1022581']+102.8,1)],steps=[[round(float(v),2) for v in (*s[0],*(s[0]+s[1]*s[3]))],[round(float(v),2) for v in (*t[0],*(t[0]+t[1]*t[3]))],round(BASE['1085637'],2)],c=[CX,CY]),open(REPO+'/data/tsq.json','w'),separators=(',',':'))
print(len(OUT),'panels',grp[0],'screens',round(sum(o[4]*o[5] for o in OUT)),'m2')

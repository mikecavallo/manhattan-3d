// Building walls: photographed materials, windows traced as real recesses, rooms and street reflections in the glass.
// Nothing here is geometry. Each wall pixel follows the view ray past the sills, into the opening, through the glass and into a room.
import * as THREE from './lib/three.module.js';

const LAYERS = 5; // 0 clean brick, 1 old brick, 2 rock-faced block, 3 smooth stone, 4 cast concrete
const flat = v => { const d = new Uint8Array(LAYERS * 4); for (let i = 0; i < LAYERS; i++) d.set(v, i * 4); const t = new THREE.DataArrayTexture(d, 1, 1, LAYERS); t.needsUpdate = true; return t; };
export const WALL = { tWall: { value: flat([168, 168, 168, 255]) }, tWallN: { value: flat([128, 128, 215, 255]) } };

export async function loadWalls(touch) {
  const S = touch ? 512 : 1024, c = new OffscreenCanvas(S, S), x = c.getContext('2d', { willReadFrequently: true });
  for (const [k, u] of [['c', 'tWall'], ['n', 'tWallN']]) {
    const ims = await Promise.all([0, 1, 2, 3, 4].map(async i => { const r = await fetch(`data/walls/${i}${k}.jpg`); if (!r.ok) throw new Error('wall texture ' + r.status); return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' }); }));
    const d = new Uint8Array(S * S * 4 * LAYERS);
    for (let i = 0; i < LAYERS; i++) { x.drawImage(ims[i], 0, 0, S, S); ims[i].close(); d.set(x.getImageData(0, 0, S, S).data, i * S * S * 4); await new Promise(f => setTimeout(f)); }
    const t = new THREE.DataArrayTexture(d, S, S, LAYERS); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = touch ? 2 : 8;
    t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; t.needsUpdate = true; const o = WALL[u].value; WALL[u].value = t; o.dispose();
  }
}

export const FACADE = `
uniform sampler2DArray tWall,tWallN;uniform vec3 sunDir;
vec3 fN=vec3(0.,1.,0.),fCityC=vec3(0.);float fSun=1.,fAO=1.,fCity=0.;
float bar(float p,float lo,float hi,float w){return smoothstep(lo-w,lo+w,p)-smoothstep(hi-w,hi+w,p);}
float bx(vec2 p,vec2 lo,vec2 hi,vec2 w){return bar(p.x,lo.x,hi.x,w.x)*bar(p.y,lo.y,hi.y,w.y);}
// How much of the path p..q crosses the box a..b, and which face it meets first.
float seg(vec2 p,vec2 q,vec2 a,vec2 b,vec2 w,out vec2 nn){
  vec2 d=q-p;d+=vec2(d.x<0.?-1e-5:1e-5,d.y<0.?-1e-5:1e-5);vec2 i=1./d,s=(a-p)*i,t=(b-p)*i,l=min(s,t),h=max(s,t);
  float t0=max(max(l.x,l.y),0.),t1=min(min(h.x,h.y),1.);
  nn=t0<=0.?vec2(0.):l.x>l.y?vec2(-sign(d.x),0.):vec2(0.,-sign(d.y));
  return max(bx(p,a,b,w),clamp((t1-t0)*max(abs(d.x)/w.x,abs(d.y)/w.y)*.6,0.,1.));
}
float opn(vec2 p,vec2 lo,vec2 hi,float rise,float rnd,vec2 w){
  float t=clamp((p.x-(lo.x+hi.x)*.5)/((hi.x-lo.x)*.5),-1.,1.),top=hi.y-rise*(rnd>1.5?pow(abs(t),1.35):rnd>.5?1.-sqrt(1.-t*t):t*t);
  return bar(p.x,lo.x,hi.x,w.x)*smoothstep(lo.y-w.y,lo.y+w.y,p.y)*(1.-smoothstep(top-w.y,top+w.y,p.y));
}
vec3 wtex(vec2 m,float layer,float k,vec2 gx,vec2 gy,out vec3 nr){
  vec2 s=vec2(1.,-1.)/k;vec3 c=textureGrad(tWall,vec3(m*s,layer),gx*s,gy*s).rgb;nr=textureGrad(tWallN,vec3(m*s,layer),gx*s,gy*s).rgb;nr.xy=nr.xy*2.-1.004;
  return pow(c,vec3(2.2))*2.5;
}
// A room behind the glass. a: where the ray enters (metres), sl: how far it drifts per metre of depth.
vec3 room(vec2 a,vec2 sl,vec2 size,float dep,vec4 r,float office,out float lampy){
  vec2 t2=max(vec2(sl.x>0.?size.x-a.x:a.x,sl.y>0.?size.y-a.y:a.y),0.)/max(abs(sl),vec2(1e-3));
  float t=min(min(t2.x,t2.y),dep);vec2 h=a+sl*t;lampy=0.;
  vec3 wc=mix(vec3(.62,.58,.50),r.x<.4?vec3(.58,.62,.60):r.x<.7?vec3(.66,.60,.47):vec3(.50,.40,.36),r.y);
  vec3 c;
  if(t2.y<=t&&sl.y>0.){c=vec3(.72,.71,.68);lampy=office>.5?bar(fract(t/2.2),.3,.62,.06)*bar(fract(h.x/1.9),.2,.8,.06):1.-smoothstep(.12,.3,length(vec2(h.x-size.x*.5,t-dep*.45)));}
  else if(t2.y<=t)c=office>.5?vec3(.20,.21,.23):vec3(.27,.18,.11);
  else if(t2.x<=t)c=wc*.82;
  else{c=wc;float d=bx(h,vec2(size.x*(.1+.4*r.z),0.),vec2(size.x*(.1+.4*r.z)+.85,2.05),vec2(.03));float f=bx(h,vec2(size.x*(.45+.2*r.w),1.2),vec2(size.x*(.45+.2*r.w)+.9,1.85),vec2(.03));c=mix(c,vec3(.30,.22,.16),d);c=mix(c,vec3(.12,.16,.20)+.3*r.wzy,f*(1.-d));}
  if(h.y<.95&&t>dep*.35&&t2.y>t)c=mix(c,vec3(.17,.15,.15)+.14*r.xzw,.7*step(.35,fract(h.x*.55+r.w)));
  return c*(1.-.55*t/dep);
}
void facade(inout vec3 col,inout float rough,inout float metal,inout vec3 emi){
  float st=vD0.w,e=vD1.x,H=vD1.y,fh=vD1.z,seed=vD1.w,mainH=vD2.w,L=abs(vFuv.y);
  float vr=floor(L/2e4);L-=vr*2e4;bool front=vFuv.y<0.,party=L>5e3;if(party)L-=1e4;
  // landmarks carry their own measurements: 12 texels per facade type, see landmarks.js
  bool lm=vLm>.5;vec4 q0=vec4(0.),q1=q0,q2=q0,q3=q0,q4=q0,q5=q0,q6=q0,q7=q0,q8=q0,q9=q0,qa=q0,qb=q0;
  if(lm){int lr=int(vLm+.5)+3*int(vr);for(int i=0;i<4;i++){qb=texelFetch(tData,ivec2(3,lr+2),0);if(qb.x>0.&&vWp.y-e>qb.x)lr+=3;else break;}
    #define Q(a,b) texelFetch(tData,ivec2(a,lr+b),0)
    q0=Q(0,0);q1=Q(1,0);q2=Q(2,0);q3=Q(3,0);q4=Q(0,1);q5=Q(1,1);q6=Q(2,1);q7=Q(3,1);q8=Q(0,2);q9=Q(1,2);qa=Q(2,2);
    st=q7.w;col=q2.rgb;if(q0.z>0.)fh=q0.z;party=false;}
  float kind=q0.w;vec3 gc=lm?q4.rgb:vD0.rgb;
  vec4 hs=fract(seed*vec4(17.31,41.73,73.17,97.91)+.137);
  vec2 m=vec2(vFuv.x,vWp.y-e),gx=dFdx(m),gy=dFdy(m);
  vec3 N=normalize(vec3(vWn.x,0.,vWn.z)),T=vec3(N.z,0.,-N.x),V=vWp-cameraPosition;
  float dist=length(V);V/=dist;
  float vz=max(-dot(V,N),.02);vec3 v=vec3(dot(V,T),V.y,max(vz,.1));vec2 sl=clamp(v.xy/v.z,-7.,7.);
  vec3 S=vec3(dot(sunDir,T),sunDir.y,dot(sunDir,N));vec2 ss=S.z>.03?clamp(S.xy/S.z,-9.,9.):vec2(0.);
  bool old=st<4.5||st>7.5&&st<10.5;float fin=q6.w;bool sills=lm?mod(q7.z,2.)>.5:old,shiny=lm&&q2.w>4.5;

  // bays and floors
  float bay=st<.5?2.5:st<1.5?1.9:st<2.5?2.7:st<3.5?1.9:st<4.5?3.5:st<5.5?1.55:st<6.5?3.3:st<7.5?1.7:st<8.5?4.4:st<9.5?4.2:3.;
  if(lm)bay=q0.x;else if(st<3.5&&(st<.5||st>1.5)||st>3.5&&st<4.5)bay*=.92+.26*hs.x;
  float nb=max(1.,floor(L/bay+.35)),bw=L/nb,gf=lm&&q0.y>0.?q0.y:max(fh,3.7),h=lm?(sills||fin>0.?.15:0.):old?.15:0.;
  vec2 mW=m+sl*h;mW.x=clamp(mW.x,.001,L-.001);
  bool ground=mW.y<gf;float ch=ground?gf:fh;
  vec2 c=vec2(mW.x/bw,ground?mW.y/gf:1.+(mW.y-gf)/fh),id=floor(c),p=c-id,sc=vec2(1./bw,1./ch);
  vec2 fw=max((abs(gx)+abs(gy))*sc,vec2(1e-4)),w=fw*.7;
  float fade=clamp(1.30-max(fw.x,fw.y)*(st>4.5&&st<5.5?3.6:st>5.5&&st<6.5?3.:1.9),0.,1.),close=1.-smoothstep(35.,120.,dist);

  // wall surface
  float brst=st>.5&&st<1.5&&col.r<.31&&col.g>col.r*.39?1.:0.;
  float brick=(st<.5||st>.5&&st<1.5&&brst<.5||st>3.5&&st<4.5||st>7.5&&st<8.5)?1.:0.;
  if(lm){brick=q2.w<1.5?1.:0.;brst=0.;}
  bool rear=!lm&&!front&&(st<2.5||st>7.5&&st<9.5);
  if(rear&&(party||hs.z<.7)){brick=1.;brst=0.;col=mix(col*vec3(.92,.86,.82),vec3(.33,.19,.14)*(.75+.5*hs.x),st>1.5&&st<2.5?.55:.4);}
  if(!lm&&st<1.5&&brst<.5&&col.g<col.r*.46){vec3 bk=col.r*vec3(1.,.35+.12*hs.z,.24+.14*hs.w);col=mix(col,bk,.7)*mix(.74,1.14,hs.y);} // two in three brick walls came out one red: spread them from brown to clay to rose
  if(!lm&&old){float cl=dot(col,vec3(.3,.6,.1));col*=mix(1.,min(1.,.50/max(cl,.01)),.85);if(st>1.5&&st<2.5)col*=vec3(1.03,.985,.92);} // no stone or paint in this city is bright white for long
  // before the war a tall front came in three parts: a stone base, a plain shaft and a crown, each set off by a band
  float nf=floor((mainH-gf)/fh+.2),zb=gf+fh*(mainH>46.?2.:1.),zt=gf+fh*max(nf-(mainH>58.?2.:1.),1.);
  bool comp=!lm&&front&&!party&&old&&mainH>21.&&L>5.&&(st<.5||st>1.5&&st<2.5),lowZ=comp&&!ground&&m.y<zb,topZ=comp&&m.y>zt;
  if(comp&&st<.5&&(m.y<zb&&hs.x<.62||topZ&&hs.y>.62)){brick=0.;col=mix(vec3(.60,.56,.485),col,.14)*(.84+.22*hs.y);}
  else if(topZ&&st<.5&&hs.y<.3)col*=vec3(.80,.78,.78);
  float lay=brick>.5?(rear||hs.x>.66?1.:0.):st>6.5&&st<7.5||st>5.5&&st<6.5?4.:st>8.5&&st<9.5&&hs.y<.45?2.:3.; if(lm)lay=min(q2.w,4.);float sz=lay<.5?2.:lay<1.5?2.7:lay<2.5?4.8:3.;
  vec3 nr,tx=wtex(mW+vec2(hs.x,hs.y)*7.,lay,sz,gx,gy,nr);
  vec3 base=col*mix(vec3(1.),tx,shiny?0.:lm?(brick>.5?.9:.75):st>2.5&&st<3.5?.35:st>4.5&&st<5.5?0.:brick>.5?.95:1.);
  vec3 nl=vec3(nr.xy*(lay<.5?1.1:lay<1.5?.8:lay<2.5?.7:.9)*(1.-smoothstep(30.,80.,dist)),1.);
  float wr=clamp(nr.z*1.05,.5,1.),wm=0.;if(shiny){nl=vec3(0.,0.,1.);wr=.34;wm=.72;}
  float big=vn(vec2(mW.x*.35+seed*9.,mW.y*.22)),fine=vn(vec2(mW.x*2.3+seed*31.,mW.y*.55));
  base*=lm?.93+.09*big+.05*fine:.86+.18*big+.10*fine;if(!lm&&st<4.5)base*=.89+.19*vn(vec2(mW.x*1.25+seed*53.,mW.y*.045+seed*7.)); // rain runs down the wall and leaves streaks
  bool ashlar=lm?mod(floor(q7.z*.5),2.)>.5:brick<.5&&lay>2.5&&lay<3.5&&(st<2.5||st>8.5&&st<9.5);
  if(ashlar){ // stone courses, deeper at street level
    bool rus=ground&&st>1.5||lowZ&&hs.x<.5;float cy=ground&&st>1.5?.46:lowZ?.58:.62;vec2 b=vec2(mW.x/(cy*2.1),mW.y/cy);b.x+=.5*mod(floor(b.y),2.);vec2 bf=fract(b),bw2=(abs(gx)+abs(gy))/vec2(cy*2.1,cy)*.7+vec2(.004,.010);
    float gr=(rus?.026:.009)/cy,k=clamp(1.3-max(bw2.x,bw2.y)*3.,0.,1.),jx=1.-bar(bf.x,gr*.5,1.-gr*.5,bw2.x),jy=1.-bar(bf.y,gr,1.-gr,bw2.y),j=max(jx,jy);
    base*=1.+((h21(floor(b)+seed*37.)-.5)*.12-j*(rus?.5:.26)*(brst>.5?.5:1.))*k;nl.y+=(smoothstep(.12,0.,bf.y)-smoothstep(.88,1.,bf.y))*.45*k*close;
  }
  if(st>10.5){float z=abs(fract(mW.x/7.)-.5)*2.,s=fract(mW.y/5.4+z*.5),t=fract(mW.y/5.4-z*.5),f=fwidth(m.y/5.4)*1.5;float g=bar(s,.22,.78,f)*bar(t,.22,.78,f);base=mix(col,col*.16,g);wr=.38;metal=.5;emi+=vec3(1.,.55,.25)*night*.06*(1.-g);} // Vessel stairs

  // window shape for this building, column and floor
  vec2 lo,hi;float dep=.22,rise=0.,rnd=0.,nu=1.,nv=1.,nh=1.,rail=1.;
  float ci=min(id.x,nb-1.-id.x),ct=h21(vec2(ci+3.,seed*57.));
  if(st<.5){float hw=.185+.035*hs.y;lo=vec2(.5-hw,.25);hi=vec2(.5+hw,.80);if(L>9.&&!party){if(ct<.17){lo=vec2(.5-hw*.62,.36);hi.x=.5+hw*.62;}else if(ct>.70){lo.x=.5-hw*1.65;hi.x=.5+hw*1.65;nu=2.;}}if(hs.w<.32&&front)rise=.05;}
  else if(st<1.5){lo=vec2(.25,.20);hi=vec2(.75,.83);dep=.26;if(hs.w<.35)rise=.05;}
  else if(st<2.5){lo=vec2(.27,.20);hi=vec2(.73,.82);dep=.34;if(ct>.66&&L>12.){lo.x=.17;hi.x=.83;nu=2.;}}
  else if(st<3.5){lo=vec2(.15,.13);hi=vec2(.85,.86);dep=.48;if(hs.z<.55){rise=.12;rnd=1.;}}
  else if(st<4.5){lo=vec2(.19,.29);hi=vec2(.81,.79);dep=.15;nu=2.;rail=0.;if(ct<.24){lo.x=.36;hi.x=.64;nu=1.;}else if(ct>.74){lo.x=.09;hi.x=.91;nu=3.;}}
  else if(st<5.5){lo=vec2(.03,.022);hi=vec2(.97,.978);dep=.10+.08*hs.y;rail=0.;}
  else if(st<6.5){lo=vec2(.05,.11);hi=vec2(.95,.97);dep=.20;nu=2.;rail=0.;}
  else if(st<7.5){lo=vec2(.09,.32);hi=vec2(.91,.88);dep=.28;rail=0.;}
  else if(st<8.5){lo=vec2(.14,.30);hi=vec2(.86,.82);dep=.24;nv=5.;nh=4.;rail=0.;}
  else if(st<9.5){lo=vec2(.27,.16);hi=vec2(.73,.86);dep=.42;rise=.22;rnd=1.;nv=2.;nh=4.;rail=0.;}
  else{lo=vec2(.28,.28);hi=vec2(.72,.78);dep=.12;}
  if(lm){lo=vec2(q1.x,q1.z);hi=vec2(q1.y,q1.w);nu=q5.x;nv=q5.y;nh=q5.z;dep=q5.w;rise=q7.x;rnd=q7.y;rail=q7.z>3.5?1.:0.;}
  if(rear){rise=min(rise,.03);dep=min(dep,.2);if(nu>1.&&st<2.5){lo.x=.31;hi.x=.69;nu=1.;}}
  if(ground&&lm){lo=vec2(q9.x,q9.z);hi=vec2(q9.y,q9.w);rail=0.;}
  else if(ground){if(st<1.5||st>9.5)lo.y=.30;else if(st>8.5){lo=vec2(.24,.10);hi=vec2(.76,.82);}else if(st<4.5||st>7.5&&st<8.5){lo=vec2(.11,.17);hi=vec2(.89,.80);rise=0.;nu=2.;nv=1.;nh=1.;rail=0.;}else{lo=vec2(.04,.05);hi=vec2(.96,.86);nu=1.;}}
  if(!lm&&st<1.5&&!ground&&st>-.5){if(hs.y<.18){nv=3.;nh=3.;}else if(hs.y<.42)nv=2.;}
  if(!lm&&st>2.5&&st<3.5)nv=2.;
  if(topZ&&hs.w>.42&&nu<1.5){rise=.13;rnd=1.;hi.y=min(hi.y+.03,.86);}
  float roofl=mW.y<mainH+.4?mainH:H,cellTop=ground?0.:gf+(id.y-1.)*fh;
  bool blank=mW.y>mainH+.4&&st<4.5&&H-mainH<14.||st>.5&&st<1.5&&!front&&L>10.5||L<1.3||st<.5&&L<1.9||m.y<-.05||st>10.5||old&&!ground&&cellTop+hi.y*fh>roofl-.3||party&&h21(vec2(id.x,seed*29.))>.22;
  if(lm)blank=L<bay*.55||m.y<-.05||kind>8.5||hi.x-lo.x<.01||!ground&&st<4.5&&cellTop+hi.y*fh>roofl-.2&&mW.y<roofl+.1;
  bool strip=lm&&kind>.5&&kind<1.5&&!ground;vec2 lp=strip?vec2(lo.x,-9.):lo,hp=strip?vec2(hi.x,9.):hi;

  float area=blank?0.:(hi.x-lo.x)*(hi.y-lo.y-rise*.4);
  vec2 pG=p+sl*dep*sc,pF=p-sl*h*sc;
  float op=0.,gm=0.,sun=1.,ao=1.,glassy=0.;vec3 gl=vec3(.05),lamp=vec3(0.);
  vec2 cid=id+vec2(floor(L*7.),seed*91.);vec4 r=vec4(h21(cid),h21(cid+7.7),h21(cid+13.1),h21(cid+29.3));
  bool office=lm?H>45.&&qa.w<.5:st>4.5&&st<5.5||st>6.5&&st<8.5||st>1.5&&st<2.5&&H>45.;
  float occ=(office?.46:.36)*(.55+.9*h21(vec2(seed*37.,3.))),flr=office?mix(.25,1.75,step(.55,h21(vec2(id.y+.5,floor(seed*97.)+.3)))):1.,
    pick=h21(cid+vec2(3.1,floor(seed*50.)));if(office)pick=mix(pick,h21(vec2(floor(id.x/5.),id.y)+vec2(seed*61.,L)),.65);  // offices light up by floor and by stretch of floor, homes one window at a time
  float on=step(1.-min(occ*flr,.95),pick);
  if(st>4.5&&st<8.)on=max(on*.8,step(.88,h21(vec2(id.y,seed*77.))));
  if(ground)on=max(on,.6*step(.4,r.x));
  vec3 warm=mix(vec3(1.,.66,.34),vec3(.92,.94,1.),step(.68,r.y)*(office?1.:.35));
  vec3 fc=st>4.5&&st<8.5?mix(vec3(.09,.09,.10),vec3(.42,.43,.44),step(.45,hs.w)):hs.z<.46?vec3(.70,.69,.65):hs.z<.68?vec3(.030,.031,.034):hs.z<.80?vec3(.030,.065,.048):hs.z<.92?vec3(.105,.068,.042):vec3(.44,.40,.32);
  if(lm)fc=q6.rgb;else if(st>3.5&&st<4.5)fc=hs.z<.5?vec3(.50,.51,.51):hs.z<.8?vec3(.16,.12,.09):vec3(.68);
  vec3 tint=lm?q4.rgb*1.6:st>4.5&&st<6.5?mix(vec3(1.),col*1.5,.75):vec3(.94,.98,.96);float refl=lm?q4.a:1.,spv=0.;vec3 spc=q3.rgb;
  if(!blank){
    op=opn(p,lp,hp,strip?0.:rise,rnd,w);gm=op*opn(pG,lo,hi,rise,rnd,w);
    vec2 span=hi-lo,g=(pG-lo)/span,gs=span*vec2(bw,ch),gw=w/span;
    float un=clamp(floor(g.x*nu),0.,nu-1.);vec2 gu=vec2(g.x*nu-un,g.y),us=vec2(gs.x/nu,gs.y),uw=vec2(gw.x*nu,gw.y);
    // frame, sashes and glazing bars
    vec2 ft=vec2(lm&&qa.z>0.?qa.z:st>4.5&&st<7.5?.035:.062)/us;float bars=1.-bx(gu,ft,1.-ft,uw);
    if(rail>.5)bars=max(bars,bar(gu.y,.5-.028/us.y,.5+.028/us.y,uw.y));
    if(nv>1.){float q=abs(fract(gu.x*nv+.5)-.5)/nv;bars=max(bars,(1.-smoothstep(.014/us.x-uw.x*.6,.014/us.x+uw.x,q))*step(.5/nv,gu.x)*step(gu.x,1.-.5/nv)*clamp(1.4-uw.x*nv*2.,0.,1.));}
    if(nh>1.){float k=nh*(rail>.5?2.:1.),q=abs(fract(gu.y*k+.5)-.5)/k;bars=max(bars,(1.-smoothstep(.014/us.y-uw.y*.6,.014/us.y+uw.y,q))*clamp(1.4-uw.y*k*2.,0.,1.));}
    if(st>8.5&&st<9.5)bars=max(bars,bar(gu.y,.70,.73,uw.y));
    bars*=1.-.75*smoothstep(.05,.22,max(uw.x,uw.y)); // lines thinner than a pixel fade out instead of sparkling
    // what stands behind the glass
    float lampy=0.,seenRoom=1.-smoothstep(60.,130.,dist);vec3 rm=vec3(.075,.078,.08);
    if(seenRoom>0.){vec2 a=vec2(pG.x*bw,pG.y*ch),size=vec2(bw,ch);float d=st>4.5&&st<8.5?8.:3.6+2.*r.z;vec4 rr=r;if(office){float k=3.;a.x+=mod(id.x,k)*bw;size.x*=k;rr=vec4(h21(vec2(floor(id.x/k),id.y)+cid.y),r.yzw);d=9.;}
      rm=mix(rm,room(a,sl,size,d,rr,office?1.:0.,lampy)*.24,seenRoom);}
    float ub=h21(cid+un*5.3+1.7),drop=office?step(.80,ub)*(.15+.6*r.z):step(.34,ub)*(.12+.75*r.x);vec3 bc=mix(vec3(.60,.57,.50),vec3(.70,.70,.67),step(.5,r.w));
    if(kind>5.5&&kind<6.5&&mod(id.y,14.)>11.5){rm=vec3(.012);drop=0.;on=0.;}
    float bl=smoothstep(1.-drop-uw.y,1.-drop+uw.y,gu.y)*(ground&&st>1.5?0.:1.);
    float slat=.84+.16*sin(gu.y*us.y*125.)*clamp(1.4-uw.y*us.y*40.,0.,1.);
    float cu=(!office&&ub<.34&&r.z<.72)?smoothstep(.20+.13*r.x,.23+.13*r.x,abs(gu.x-.5)):0.;
    vec3 cc=mix(vec3(.62,.59,.54),vec3(.42,.30,.26),step(.75,r.w))*(.72+.28*sin(gu.x*us.x*46.+3.*r.y));
    vec3 behind=mix(rm,bc*slat*.62,bl);behind=mix(behind,cc*.6,cu*(1.-bl));
    float inl=max(bl*.42,cu*.5);
    gl=behind*tint*(st>4.5&&st<6.5?.42:1.);
    if(st>4.5&&st<5.5){float sf=lm?qa.x:.215,sp=sf>.001?1.-smoothstep(sf-w.y,sf+w.y,p.y):0.;gl=mix(gl,lm?spc:col*.20+.012,sp*fade);spv=lm?sp:0.;inl*=1.-sp;lampy*=1.-sp;lamp=vec3(1.-sp);}else lamp=vec3(1.);
    lamp*=warm*on*(mix(behind*(office?3.4:4.2),bc*.55+.05,clamp(inl*2.,0.,1.))+vec3(1.4)*lampy*(1.-clamp(inl*2.4,0.,1.)))*(.35+.75*r.x);
    float shade=1.-.38*smoothstep(.72,1.,g.y);
    gl=mix(gl,fc*shade,bars);lamp*=1.-bars;glassy=1.-bars;
    // the opening's own shadow, cast by the sun onto the glass and frame
    float lit=S.z>.03?opn(pG+ss*dep*sc,lp,hp,strip?0.:rise,rnd,w+vec2(.012)):0.;
    float litR=S.z>.03?opn(p+(sl+ss)*dep*.5*sc,lp-.01,hp+.01,strip?0.:rise,rnd,w+vec2(.03)):0.;
    vec3 rv=base*.92;if(st>4.5&&st<8.5)rv=mix(base,fc,.6);
    vec3 nR=pG.x<lo.x?vec3(1.,0.,.15):pG.x>hi.x?vec3(-1.,0.,.15):pG.y<lo.y?vec3(0.,1.,.15):vec3(0.,-1.,.15);
    float spk=strip?op*bar(pG.x,lo.x,hi.x,w.x)*(1.-gm):0.;if(strip){rv=mix(rv,spc*(.9+.2*fine)*(1.-.35*bar(p.y,hi.y,hi.y+.04,w.y)),spk);nR=mix(vec3(pG.x<.5*(lo.x+hi.x)?1.:-1.,0.,.15),vec3(0.,0.,1.),spk);wr=mix(wr,.45,spk*q3.w);wm=mix(wm,.7,spk*q3.w);}
    if(comp&&st>1.5&&!ground&&!lowZ&&!topZ&&hs.y<.55||comp&&st<.5&&!ground&&!lowZ&&!topZ&&hs.z>.72){ // panels between the floors, set back so the piers run up unbroken
      float sx=bar(p.x,lo.x-.012,hi.x+.012,w.x),e=(1.-smoothstep(0.,.05/bw+w.x,min(abs(p.x-lo.x),abs(hi.x-p.x))))*sx,fr2=bar(p.y,hi.y+.06,1.-.02,w.y)+bar(p.y,.02,lo.y-.08,w.y);
      base*=1.-sx*(st>1.5?.30:.20)*(1.-.25*fr2);nl.x+=(p.x<.5*(lo.x+hi.x)?1.:-1.)*e*.5*close;}
    base=mix(base,rv,op);nl=mix(nl,nR,op);nl=mix(nl,vec3(0.,0.,1.),gm);
    sun=mix(mix(1.,litR,op),lit,max(gm,spk));ao=mix(mix(1.,mix(.66,.9,spk),op),.80-.25*smoothstep(.75,1.,g.y),gm);
    // dirt washing down from the sill
    float wx=bar(p.x,lo.x-.05,hi.x+.05,.03),run=wx*smoothstep(lo.y,lo.y-.03,p.y)*smoothstep(lo.y-.32,lo.y-.05,p.y);
    if(old&&!lm)base*=1.-.20*run*vn(vec2(mW.x*8.,mW.y*.6+seed*70.))*(1.-op);
  }
  vec3 wallc=mix(base,gl,gm);float covP=0.;
  // things standing proud of the wall: sills, lintels, bands, air conditioners
  if(h>0.&&fade>0.){
    vec3 tr=lm?col*1.06:st<.5||st>3.5&&st<4.5||brick>.5&&st>.5?(rear?col*.95:hs.w<.72?vec3(.56,.52,.44)*(.85+.3*hs.x):col*.8):col*1.04;tr*=.90+.16*fine;
    vec2 q=pF,qs=p+ss*h*sc,nn,n2;
    if(lm&&fin>0.&&!blank&&!ground&&!(strip&&cellTop+fh>roofl)){ // steel or bronze fins standing off the glass
      float x0=(q.x-lo.x)/(hi.x-lo.x)*nu,k=0.,s=0.;vec2 fc2=vec2(fin/bw,0.);for(int j=0;j<2;j++){float fx=lo.x+(hi.x-lo.x)*clamp(floor(x0)+float(j),0.,nu)/nu;vec2 a=vec2(fx-fin/bw,-9.),b=vec2(fx+fin/bw,9.),n3;float z=seg(q,p,a,b,w,n3);if(z>k){k=z;nn=n3;}if(S.z>.03)s=max(s,seg(qs,p,a,b,w+.004,n2));}
      sun*=1.-s*(1.-k);wallc=mix(wallc,fc,k);nl=mix(nl,vec3(nn,nn.x==0.&&nn.y==0.?1.:.1),k);covP=max(covP,k);}
    if(!blank&&(!lm||sills&&!strip)){
      vec2 a=vec2(lo.x-.07/bw,lo.y-.12/ch),b=vec2(hi.x+.07/bw,lo.y);float k=seg(q,p,a,b,w,nn),s=S.z>.03?seg(qs,p,a,b,w+.004,n2):0.;
      sun*=1.-s*(1.-op);covP=k;wallc=mix(wallc,tr,k);nl=mix(nl,vec3(nn,nn.x==0.&&nn.y==0.?1.:.1),k);ao=mix(ao,nn.y<0.?.6:1.,k);
      if(st<2.5&&!rear&&!lm){ // lintel, a projecting hood on row houses and stone fronts
        float hood=st>.5&&(hs.z<.6)&&rise<.01?1.:0.;a=vec2(lo.x-(.09+.06*hood)/bw,hi.y+.02);b=vec2(hi.x+(.09+.06*hood)/bw,hi.y+(.20+.06*hood)/ch);
        if(hood>.5){k=seg(q,p,a,b,w,nn);s=S.z>.03?seg(qs,p,a,b,w+.004,n2):0.;sun*=1.-s*(1.-k)*(1.-gm*.0);covP=max(covP,k);wallc=mix(wallc,tr,k);nl=mix(nl,vec3(nn,nn.x==0.&&nn.y==0.?1.:.1),k);ao=mix(ao,nn.y<0.?.55:1.,k);}
        else{float t=(p.x-(lo.x+hi.x)*.5)/((hi.x-lo.x)*.5),up=rise*min(t*t,1.);k=bar(p.x,a.x,b.x,w.x)*bar(p.y,hi.y-up,b.y-up*.6,w.y)*(1.-op);wallc=mix(wallc,brick>.5&&hs.w>.5?col*.78:tr,k);}
      }
      // window air conditioners
      if(!lm&&(st<1.5||st>3.5&&st<4.5)&&!ground&&r.w>(front?.80:.70)){
        float cx=(lo.x+hi.x)*.5+(nu>1.5?(hi.x-lo.x)*.25:0.);a=vec2(cx-.29/bw,lo.y+.01);b=vec2(cx+.29/bw,lo.y+.40/ch);k=seg(q,p,a,b,w,nn);s=S.z>.03?seg(qs,p,a,b,w+.004,n2):0.;sun*=1.-s*(1.-k);
        vec3 ac=mix(vec3(.60,.59,.55),vec3(.42,.40,.36),r.x);if(nn.x==0.&&nn.y==0.){vec2 z=(q-a)/(b-a);ac*=1.-.55*bx(z,vec2(.07,.12),vec2(.93,.90),vec2(.03))*(.6+.4*sin(z.y*75.))*clamp(1.3-w.y*20.,0.,1.);}
        wallc=mix(wallc,ac,k);nl=mix(nl,vec3(nn,nn.x==0.&&nn.y==0.?1.:.1),k);ao=mix(ao,nn.y<0.?.5:1.,k);covP=max(covP,k);
      }
    }
    if(!lm&&front&&st<3.5&&st!=1.&&mainH>9.){ // string courses
      float y2=gf+fh*max(floor((mainH-gf)/fh+.2)-1.,1.),yb=abs(m.y-gf)<abs(m.y-y2)?gf:y2;if(comp){yb=abs(m.y-zb)<abs(m.y-yb)?zb:yb;yb=abs(m.y-zt)<abs(m.y-yb)?zt:yb;}vec2 a=vec2(-1e3,yb-.02),b=vec2(1e3,yb+(comp&&yb>gf+.1?.34:.26)),ww=(abs(gx)+abs(gy))*.7+1e-4,pm=vec2(0.,m.y),pw=vec2(0.,mW.y);
      if(yb==gf||mainH>20.){float k=seg(pm,pw,a,b,ww,nn),s=S.z>.03?seg(pw+vec2(0.,ss.y*h),pw,a,b,ww+.01,n2):0.;sun*=1.-s*(1.-k)*(1.-gm);wallc=mix(wallc,tr,k);nl=mix(nl,vec3(nn,nn.y==0.?1.:.1),k);covP=max(covP,k);}
    }
  }
  if(lm&&kind>1.5&&!ground){
    if(kind<2.5){ // Hearst Tower: triangles four floors tall in stainless steel
      vec2 dg=vec2(m.x/12.2,(m.y-gf)/(fh*4.));float o=mod(floor(dg.y),2.)*.5,fx=fract(dg.x+o),fy=fract(dg.y),dl=min(abs(fx-fy*.5),abs(fx-1.+fy*.5)),wd=fwidth(m.x)/12.2+.0004;dl=min(dl,min(abs(fx+1.-fy*.5-0.)*9.,1.));
      float k=1.-smoothstep(.042-wd,.042+wd,dl);k=max(k,1.-smoothstep(.06/fh,.06/fh+fwidth(dg.y)+.02,min(fy,1.-fy)));wallc=mix(wallc,vec3(.60,.61,.62),k);covP=max(covP,k);wr=mix(wr,.3,k);wm=mix(wm,.8,k);nl=mix(nl,vec3(0.,0.,1.),k);sun=mix(sun,1.,k);area*=.86;}
    else if(kind<3.5){ // 8 Spruce Street: rippling steel
      float a=m.x*.72+3.1*sin(m.y*.034+seed*9.)+2.1*sin(m.y*.081+m.x*.09),rw=sin(a)+.45*sin(a*2.3+m.y*.05);nl.x+=(cos(a)*.95+cos(a*2.3+m.y*.05)*.35)*(1.-gm);base*=.86+.26*rw;wallc=mix(base,gl,gm);}
    else if(kind<4.5){float z=(abs(gy.y)+abs(gx.y))*3.,k=bar(fract(m.y/.30),.25,.62,max(z,.03))*clamp(1.5-z,0.,1.)+.37*(1.-clamp(1.5-z,0.,1.));k*=bar(p.x,.06,.94,w.x)*bar(p.y,.0,.72,w.y);wallc=mix(wallc,vec3(.62,.63,.62),k);covP=max(covP,k);nl=mix(nl,vec3(0.,0.,1.),k);} // Times Building: ceramic rods
    else if(kind<5.5){float a=fract(m.x/1.55),k=bar(a,.12,.88,.05);wallc*=.72+.28*k;nl.x+=(smoothstep(.2,.0,a)-smoothstep(.8,1.,a))*.7;} // ribbed precast
  }
  // soot under the roofline and grime at the pavement
  float grime=(1.-.24*exp(-max(mW.y,0.)*.9))*(1.-(st<4.5?.16:.06)*exp(-max(roofl-mW.y,0.)*.8)*(.5+.5*fine));
  if(st<4.&&H>6.){float cn=smoothstep(1.15,1.05,abs(mainH-mW.y-.35)*1.6)*(front?1.:0.);wallc=mix(wallc,st<.5?wallc*.72+vec3(.09):wallc*1.08,cn*.6*(1.-fade));}
  // far away everything averages out
  vec3 avg=mix(base,mix(vec3(.050,.054,.058),st>4.5&&st<6.5?(lm?mix(spc,gc*.35,1.-qa.x*.8):col*.22):vec3(.10,.10,.095),st>4.5&&st<6.5?.8:.45),area);if(strip)avg=mix(avg,spc,(hi.x-lo.x)*(1.-hi.y+lo.y)*.85);if(kind>1.5&&kind<2.5)avg=mix(avg,vec3(.60,.61,.62),.2);if(kind>3.5&&kind<4.5)avg=mix(avg,vec3(.62,.63,.62),.42);
  col=mix(avg,wallc,fade)*mix(grime,1.,gm*.6);
  float pane=mix(area*.86,gm*glassy*(1.-covP),fade);bool coated=st>4.5&&st<6.5;
  pane*=1.-spv*.55*fade;rough=mix(wr,coated?.07:.10,pane);metal=mix(max(metal,wm*(lm&&!shiny?fade:1.)),coated?.72*mix(.35,1.,refl):.06,pane);if(coated)col=mix(col,mix(col,vec3(.26)*refl+gc*.5,.62),pane);
  fSun=mix(mix(1.,.62,area),sun,fade);fAO=mix(mix(1.,.85,area),ao,fade);
  // panes sit slightly out of true, so each one mirrors a different patch of street
  vec2 ps=vec2(nu>1.5?floor(clamp((pG.x-lo.x)/(hi.x-lo.x),0.,.999)*nu):0.,step(.5,pG.y)*rail),tilt=(vec2(h21(cid+ps*3.1+.5),h21(cid+ps*7.3+4.5))-.5)*(coated?.016:.05)+(vec2(vn(mW*1.7),vn(mW*1.7+9.))-.5)*(coated?.012:.035);
  tilt*=fade;nl=mix(nl,vec3(tilt,1.),gm*glassy*(1.-covP)*fade);
  vec3 rl=vec3(v.x+2.*tilt.x*vz,v.y+2.*tilt.y*vz,vz);
  float D=17.+9.*hs.x,t=D/max(rl.z,.06);vec2 q=vec2(m.x+rl.x*t,m.y+rl.y*t);
  float lot=floor(q.x/8.5+seed*13.),lh=h21(vec2(lot,seed*7.)),lq=q.x/46.+seed*5.,l2=h21(vec2(floor(lq),seed*3.+1.)),tw=step(.52,l2)*bx(vec2(fract(lq),.5),vec2(.1+.12*l2,0.),vec2(.92,1.),vec2(.01+t*.0004,.1)),ho=max(13.+20.*lh*lh,tw*min(H,260.)*(l2*1.5-.55)),under=1.-smoothstep(ho-.35-t*.012,ho+.35+t*.012,q.y);
  vec3 oc=lh<.4?vec3(.27,.13,.09):lh<.7?vec3(.40,.35,.28):lh<.85?vec3(.17,.12,.09):vec3(.30,.31,.32);
  tw*=step(33.,ho);oc=mix(oc,l2<.68?vec3(.33,.30,.25):l2<.86?vec3(.15,.18,.21):vec3(.25,.27,.29),tw); // a few towers stand over the row across the street
  vec2 ow=vec2(fract(q.x/2.4),fract(q.y/3.3)),wf=vec2(.03+t*.0025);float owin=bx(ow,vec2(.28,.24),vec2(.72,.80),wf);
  float olit=max(-S.z,0.)*smoothstep(-.02,.08,sunDir.y);
  vec3 city=mix(oc,vec3(.05,.06,.07),owin*.85)*(.20+1.05*olit)*(1.-night*.97)+vec3(1.,.66,.36)*owin*night*step(.62,h21(floor(vec2(q.x/2.4,q.y/3.3))))*.45;
  city=mix(vec3(.13,.13,.135)*(1.-night*.93),city,smoothstep(0.,.8,q.y));
  city=mix(city,(vec3(.41,.46,.52)+.20*olit)*(1.-night*.95),max(smoothstep(35.,260.,t),smoothstep(22.,90.,m.y)*(coated?.55:1.)*(1.-.45*tw))*(coated?.9:.6));
  float f0=coated?mix(.10,.46,refl):.085,F=f0+(1.-f0)*pow(1.-clamp(vz,0.,1.),5.);
  // glass seen from above mirrors what lies below it: roofs, streets, and haze farther out
  float dn=smoothstep(.03,-.06,rl.y),clr=(1.-under)*dn;
  if(clr>.01){
    float tg=min(m.y/max(-rl.y,.02),7000.),ft=max(abs(gx.x)+abs(gy.x),abs(gx.y)+abs(gy.y))*(1.+tg/max(dist,1.));vec2 gp=vec2(m.x+rl.x*tg,rl.z*tg)+seed*900.;
    vec2 rf=gp/vec2(15.,20.);float r1=mix(vn(rf),h21(floor(rf)),.22),r2=vn(gp/vec2(47.,63.)+3.3),fd=1.-smoothstep(5.,26.,ft/sqrt(max(-rl.y,.04)));
    vec3 roof=mix(vec3(.12,.115,.11),mix(vec3(.36,.345,.32),vec3(.27,.175,.135),smoothstep(.45,.75,vn(rf*.61+9.))),smoothstep(.15,.9,r1));roof*=.6+.8*r2;
    vec2 sg=abs(fract(gp/vec2(270.,80.))-.5);roof=mix(roof,vec3(.095,.10,.095),max(smoothstep(.43,.47,sg.x),smoothstep(.35,.42,sg.y))*.8);
    roof=mix(vec3(.19,.18,.165)*(.75+.5*vn(gp/140.)),roof,fd);
    vec3 grd=roof*(.45+1.15*smoothstep(-.02,.25,sunDir.y))*(1.-night*.96)+vec3(1.,.66,.36)*night*(.02+.10*step(.8,r1)*fd);
    city=mix(city,mix(vec3(.42,.47,.53)*(.55+.55*smoothstep(-.02,.25,sunDir.y))*(1.-night*.95),grd,exp(-tg/1150.)),clr);}
  under=max(under,dn);
  fCity=under*pane;fCityC=city*F*(coated?mix(vec3(1.),gc*2.,.5):vec3(1.));
  float lf=clamp(1.35-max(fw.x,fw.y)*1.5,0.,1.);
  // from afar windows merge into clusters: pick lit cells from a coarser grid as they shrink below a pixel, so a skyline keeps its sparkle
  if(night>0.&&!blank){float lv=max(0.,ceil(log2(max(max(fw.x,fw.y),.001)*.85))),k2=exp2(lv);vec2 ci=floor((id+.5)/k2);float h1=h21(ci+vec2(seed*91.+lv*17.,L)),h2=h21(ci+vec2(lv*5.,seed*13.)),f3=office?mix(mix(.25,1.75,step(.55,h21(vec2(ci.y+.5,floor(seed*97.)+.3)))),1.,min(lv*.18,.7)):1.,far=step(1.-min(occ*f3,.95),h1)*(.35+2.6*h2*h2*h2);far=mix(far,occ*f3,clamp(.15+lv*.15,0.,.8));
    emi+=mix(mix(vec3(1.,.70,.40),vec3(.95,.93,.92),step(.7,h2)*(office?.9:.3))*min(area,.55)*far*(coated?.62:1.05),lamp*gm*(1.-covP),lf)*night;}
  if(lm&&q8.w>0.)emi+=q8.rgb*col*night*smoothstep(q8.w-4.,q8.w+18.,m.y)*(1.-.5*gm*fade)*(.75+.35*vn(vec2(m.x*.25,m.y*.05)));
  vec3 Rn=normalize(vWn);fN=normalize(T*nl.x+cross(Rn,T)*nl.y+Rn*max(nl.z,.05));
}
// Hand-built landmark parts: the vertex data names a material and a colour instead of a window grid.
void solid(inout vec3 col,inout float rough,inout float metal,inout vec3 emi){
  float id=floor(-vPk.x-99.5),occl=clamp((-vFuv.x-100.-id)*2.5,0.,1.);int hx=int(vPk.y);col=pow(vec3(hx>>16,(hx>>8)&255,hx&255)/255.,vec3(2.2));
  vec3 R=normalize(vWn),N=abs(R.y)>.92?vec3(0.,0.,1.):normalize(vec3(R.x,0.,R.z)),T=vec3(N.z,0.,-N.x);bool up=abs(R.y)>.75;fN=R;
  vec2 m=up?vWp.xz:vec2(dot(vWp,T),vWp.y),gx=dFdx(m),gy=dFdy(m);float d=length(vWp-cameraPosition),big=vn(m*.33),fine=vn(m*vec2(2.1,.6)),nk=1.-smoothstep(40.,110.,d);
  vec3 B=normalize(cross(R,T));rough=.86;
  if(id<.5||id>4.5&&id<6.5||id>9.5&&id<10.5||id>13.5&&id<14.5){ // stone, concrete, brick, rock-faced block, coursed ashlar
    float lay=id<.5||id>13.5?3.:id<5.5?4.:id<6.5?0.:2.,sz=lay<.5?2.:lay>1.5&&lay<2.5?4.8:3.;vec3 nr,tx=wtex(m,lay,sz,gx,gy,nr);col*=mix(vec3(1.),tx,lay<.5?.9:.7)*(.90+.12*big+.06*fine);fN=normalize(R+(T*nr.x+B*nr.y)*nk*.8);
    if(id>13.5&&!up){vec2 b=vec2(m.x/1.25,m.y/.62);b.x+=.5*mod(floor(b.y),2.);vec2 bf=fract(b),bw=(abs(gx)+abs(gy))/vec2(1.25,.62)*.7+vec2(.006,.012);float j=max(1.-bar(bf.x,.008,.992,bw.x),1.-bar(bf.y,.02,.98,bw.y))*clamp(1.3-max(bw.x,bw.y)*3.,0.,1.);col*=1.+(h21(floor(b))-.5)*.10-.34*j;}
    col*=1.-.16*exp(-max(vWp.y-vD1.x,0.)*.7);}
  else if(id<1.5){rough=.24+.10*fine;metal=.92;float s=abs(fract(m.x*1.6)-.5);col*=.92+.08*smoothstep(.02,.06,s);} // polished steel
  else if(id<2.5){float s=vn(vec2(m.x*1.1,m.y*.12)),t=vn(m*.35);col=mix(col,col*vec3(.62,.68,.64),smoothstep(.5,.95,s)*.6);col=mix(col,col*1.14,smoothstep(.4,.9,t)*.5);rough=.72;} // green copper
  else if(id<3.5){rough=.27;metal=1.;} // gold leaf
  else if(id<4.5){rough=.09;metal=.15;vec2 c=floor(m/vec2(1.7,2.6));emi+=vec3(1.,.70,.38)*night*(.55+.45*h21(c))*.6;} // window
  else if(id<7.5){rough=.42;metal=.75;col*=.85+.3*big;} // bronze
  else if(id<8.5){float s=abs(fract(m.x/.62)-.5),w=fwidth(m.x/.62);col*=(.88+.2*big)*(1.-.25*(1.-smoothstep(.02,.06+w,s))*clamp(1.4-w*2.,0.,1.));rough=.7;} // slate or metal roofing
  else if(id<9.5){emi+=col*(.10+night*2.6);rough=.4;} // lamps and neon
  else if(id<11.5){rough=.42;} // white painted steel
  else if(id<12.5){col*=.35;emi+=vec3(1.,.72,.42)*night*.28;} // deep interior
  else if(id<13.5){rough=.07;metal=.75;} // mirrored glass
  else if(id>17.5){vec2 w=fwidth(vec2(m.x/.19,m.y/.62));float s=floor(m.x/.19),k=clamp(1.3-w.x*2.,0.,1.),z=clamp(1.3-w.y*2.5,0.,1.);col*=mix(1.,.72+.5*h21(vec2(s,3.)),k)*(.80+.34*vn(vec2(m.x*3.,m.y*.35)));col*=1.-.45*k*(1.-bar(fract(m.x/.19),.05,.95,w.x+.02));if(!up)col*=1.-.55*z*bar(fract(m.y/.62),.0,.10,w.y+.02);rough=.9;} // cedar staves and iron hoops
  else if(id>16.5){float s=vn(vec2(m.x*.9,m.y*.9));rough=.15+.10*s;metal=.94;col*=.90+.16*s;emi+=col*night*(.03+.42*max(0.,-R.y));} // polished copper steel, lit from below at night
  else if(id>15.5){col*=.2;rough=.2;emi+=vec3(1.,.97,.90)*night*2.4;} // crown lights: dark by day
  else if(id<15.5){vec2 g=vec2(m.x/3.1,dot(vWp,B)/3.4),f=fract(g),w=fwidth(g)*.7+.001;float k=bar(f.x,.1,.9,w.x)*bar(f.y,.34,.86,w.y),v=clamp(1.3-max(w.x,w.y)*2.,0.,1.);col=mix(mix(col,vec3(.12,.13,.14),.42),mix(col,vec3(.07,.08,.09),k),v);rough=mix(.45,.15,k*v);emi+=vec3(1.,.70,.38)*night*k*step(.6,h21(floor(g)))*.5*v;} // sloping wall of apartments
  if(vLm>.5&&(id<8.5&&(id<3.5||id>4.5)||id>9.5&&id<11.5||id>13.5&&id<14.5)){vec4 q8=texelFetch(tData,ivec2(0,int(vLm+.5)+2),0);if(q8.w>0.)emi+=q8.rgb*(id>.5&&id<3.5?col*1.4:col)*night*smoothstep(q8.w-4.,q8.w+18.,vWp.y-vD1.x)*(.38+.86*abs(dot(normalize(fN.xz+vec2(1e-4,0.)),vec2(.961,-.276)))*(1.-abs(fN.y)*.6))*(1.-.6*occl);} // floodlighting, raked so columns keep their shape
  fAO=1.-.75*occl;
}
// Cornices are real geometry; this only colours them.
void trim(inout vec3 col,inout float rough){
  float st=vD0.w,u=-vFuv.x-10.,v=vFuv.y;vec4 hs=fract(vD1.w*vec4(17.31,41.73,73.17,97.91)+.137);
  vec3 c=st<.5||st<1.5&&col.g<col.r*.39?(hs.w<.40?vec3(.55,.51,.43):hs.w<.56?vec3(.055,.085,.07):hs.w<.74?vec3(.13,.075,.05):hs.w<.84?vec3(.20,.36,.30):col*.8):col*1.03;
  float w=fwidth(u)/.62,k=clamp(1.2-w*2.,0.,1.),b=bar(fract(u/.62),.30,.70,w)*bar(v,.28,.60,.02);
  c*=.80+.2*vn(vec2(u*1.3,v*4.));c*=1.-(.42*(1.-b)*bar(v,.28,.60,.02))*k;c*=1.-.35*bar(v,.24,.28,.01);
  col=c;rough=.8;fAO=mix(1.,.6,bar(v,.2,.62,.05));
}
`;

// Shared materials: procedural facades, water, ground, sky.
import * as THREE from './lib/three.module.js';

export const U = {               // uniforms shared by every material
  time: { value: 0 }, night: { value: 0 }, sel: { value: -1 }, selTile: { value: -1 },
  sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() },
  zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, near: { value: new THREE.Vector4(0, 0, 0, 0) }
};

const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
`;

const FACADE = `
float bx(vec2 p,vec2 lo,vec2 hi,vec2 w){vec2 a=smoothstep(lo-w,lo+w,p)-smoothstep(hi-w,hi+w,p);return a.x*a.y;}
float bar(float p,float lo,float hi,float w){return smoothstep(lo-w,lo+w,p)-smoothstep(hi-w,hi+w,p);}
void facade(inout vec3 col,inout float rough,inout float metal,inout vec3 emi){
  float st=vD0.w,e=vD1.x,H=vD1.y,fh=vD1.z,seed=vD1.w,mainH=vD2.w;
  float y=vWp.y-e,u=vFuv.x,L=vFuv.y;
  float bay=st<.5?2.5:st<1.5?1.9:st<2.5?2.7:st<3.5?1.9:st<4.5?3.5:st<5.5?1.55:st<6.5?3.3:st<7.5?1.7:st<8.5?4.4:st<9.5?4.2:3.;
  float nb=max(1.,floor(L/bay+.35));
  float gf=max(fh,3.7);
  vec2 c=vec2(u/L*nb,y<gf?y/gf:1.+(y-gf)/fh);
  vec2 fw=max(fwidth(vec2(u/L*nb,y/fh)),vec2(1e-4));
  float fade=clamp(1.35-max(fw.x,fw.y)*1.5,0.,1.);
  vec2 id=floor(c),p=fract(c),w=fw*.7;
  vec3 base=col;
  float dist=length(vWp-cameraPosition);
  // masonry grain close up
  float close=1.-smoothstep(25.,90.,dist);
  if((st<2.||st>3.5&&st<4.5||st>7.5&&st<9.5)&&close>0.){
    vec2 b=vec2(u*4.6,vWp.y*13.);b.x+=.5*mod(floor(b.y),2.);
    vec2 bf=fract(b),bw=fwidth(vec2(u*4.6,vWp.y*13.));
    float m=1.-bar(bf.x,.06,.94,bw.x)*bar(bf.y,.13,.9,bw.y);
    float k=close*clamp(1.2-max(bw.x,bw.y),0.,1.);
    base*=1.+((h21(floor(b))-.5)*.26-m*.16)*k;
  }
  if(st>1.5&&st<2.5&&close>0.){float j=abs(fract(vWp.y/.62)-.5);base*=1.-close*.16*smoothstep(.46,.5,j);}
  base*=.93+.14*vn(vec2(u*.35+seed*9.,vWp.y*.22));
  // window opening per style
  vec2 lo,hi;
  if(st<.5){lo=vec2(.29,.24);hi=vec2(.71,.80);}
  else if(st<1.5){lo=vec2(.24,.20);hi=vec2(.76,.82);}
  else if(st<2.5){lo=vec2(.27,.20);hi=vec2(.73,.82);}
  else if(st<3.5){lo=vec2(.13,.12);hi=vec2(.87,.86);}
  else if(st<4.5){lo=vec2(.17,.30);hi=vec2(.83,.80);}
  else if(st<5.5){lo=vec2(.035,.03);hi=vec2(.965,.97);}
  else if(st<6.5){lo=vec2(.06,.12);hi=vec2(.94,.97);}
  else if(st<7.5){lo=vec2(.09,.32);hi=vec2(.91,.88);}
  else if(st<8.5){lo=vec2(.16,.34);hi=vec2(.84,.80);}
  else if(st<9.5){lo=vec2(.28,.16);hi=vec2(.72,.84);}
  else {lo=vec2(.28,.28);hi=vec2(.72,.78);}
  bool ground=y<gf;
  if(ground){ if(st<1.5||st>9.5){lo.y=.30;} else if(st>8.5){lo=vec2(.24,.06);hi=vec2(.76,.80);} else {lo=vec2(.08,.10);hi=vec2(.92,.80);} }
  bool blank=y>mainH+.4&&st<4.5&&H-mainH<14.||st>.5&&st<1.5&&L>10.5||L<1.3||st<.5&&L<1.9||y<-.05;
  float roofline=H-(vWp.y-e);
  float win=0.,seen=0.;
  vec2 q=p;
  if(!blank){
    if(st>8.5&&st<9.5){ // arched
      float hw=(hi.x-lo.x)*.5;win=bx(p,lo,vec2(hi.x,.62),w);vec2 a=(p-vec2(.5,.62))/vec2(hw,.22);win=max(win,(1.-smoothstep(1.-w.y*4.,1.+w.y*4.,length(a)))*step(.62,p.y));
    } else win=bx(p,lo,hi,w);
    float area=(hi.x-lo.x)*(hi.y-lo.y);
    seen=mix(area,win,fade);
    // sills, lintels, spandrels, slab edges
    if(st<2.5||st>3.5&&st<4.5){float s=bx(p,vec2(lo.x-.05,lo.y-.075),vec2(hi.x+.05,lo.y),w)+bx(p,vec2(lo.x-.05,hi.y),vec2(hi.x+.05,hi.y+.07),w);vec3 tr=st<.5?mix(base*1.25,vec3(.82,.78,.70),.45):base*1.16;base=mix(base,tr,clamp(s,0.,1.)*fade);}
    if(st>1.5&&st<2.5){float b=bar(p.x,-.1,.1,w.x)+bar(p.x,.9,1.1,w.x);base*=1.+.07*b*fade;}
    if(st>2.5&&st<3.5){float b=bar(p.x,-.1,.13,w.x)+bar(p.x,.87,1.1,w.x);base*=1.+(.14*b-.12*bar(p.y,.86,.9,w.y))*fade;}
    if(st>5.5&&st<6.5)base=mix(base,base*1.12,bar(p.y,-.1,.12,w.y)*fade);
    if(st>6.5&&st<7.5)base*=1.-.10*bar(p.y,.0,.32,w.y)*fade;
  }
  // glass
  vec2 cid=id+vec2(floor(L*7.),seed*91.);
  float r=h21(cid),r2=h21(cid+7.7);
  vec3 gl=st>4.5&&st<6.5?mix(col*.62,vec3(.16,.22,.27),.35):vec3(.085,.105,.125);
  gl*=.75+.5*r;
  if(st<4.5||st>6.5){ // sash bars, blinds
    vec2 g=(p-lo)/(hi-lo);vec2 gw=w/(hi-lo);
    float sash=st<4.5?bar(g.y,.475,.525,gw.y)+(1.-bx(g,vec2(.05,.035),vec2(.95,.965),gw)):bar(g.x,.48,.52,gw.x);
    if(st>2.5&&st<3.5)sash+=bar(g.x,.46,.54,gw.x);
    if(r2<.45&&!ground)gl=mix(gl,vec3(.62,.59,.52)*(.6+.4*r),step(1.-r*.8,g.y)*.75);
    gl=mix(gl,st<1.?vec3(.72,.70,.65):vec3(.33,.33,.32),clamp(sash,0.,1.)*fade*.85);
    gl*=1.-.45*smoothstep(.86,1.,g.y)*fade;
  }
  if(st>4.5&&st<5.5){float sp=bar(p.y,.0,.22,w.y)*fade;gl=mix(gl,gl*.55+col*.10,sp);}
  // cornice, parapet, base course
  if(st<4.&&H>6.){float cn=smoothstep(1.15,1.05,abs(mainH-y-.35)*1.6);base=mix(base,st<.5?base*.72+vec3(.10):base*1.12,cn*.75);seen*=1.-cn*.9*step(y,mainH+1.);}
  if(ground&&st>1.5)base*=.9;
  if(st<4.5&&y<.9)base*=.82;
  vec3 wall=base*(1.-.22*exp(-max(y,0.)*.35));
  col=mix(wall,gl,seen);
  rough=mix(rough,st>4.5&&st<6.5?.07:.16,seen);
  metal=mix(0.,st>4.5&&st<6.5?.55:.18,seen);
  // lights after dark
  float occ=st>4.5&&st<8.?.36:.27;
  float on=step(1.-occ,h21(cid+vec2(3.1,floor(seed*50.))));
  if(st>4.5&&st<8.)on=max(on*.8,step(.88,h21(vec2(id.y,seed*77.))));
  if(ground)on=max(on,.6*step(.4,r));
  vec3 warm=mix(vec3(1.,.70,.38),vec3(.92,.94,1.),step(.68,r2)*(st>4.5?1.:.35));
  emi+=warm*seen*mix(occ*.42,on,fade)*night*(.22+.6*r*r);
}
`;

const COMMON_VARY = `varying vec3 vWp;varying vec2 vFuv;flat varying vec4 vD0;flat varying vec4 vD1;flat varying vec4 vD2;flat varying float vBid;`;

// Sky fill light carries less blue than the raw sky, or shaded streets turn navy.
THREE.ShaderChunk.lights_fragment_maps += `
#if defined(USE_ENVMAP) && defined(STANDARD) && defined(RE_IndirectDiffuse)
  iblIrradiance = mix(vec3(dot(iblIrradiance, vec3(.3,.6,.1))) * vec3(1.03,1.,.96), iblIrradiance, .3);
#endif
`;

export function buildingMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: .88, metalness: 0 });
  m.defines = { USE_FACADE: 1 };
  m.userData.u = { tData: { value: null }, tRoof: { value: null }, roofOn: { value: 0 }, tileId: { value: 0 } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, m.userData.u, { night: U.night, uSel: U.sel, uSelTile: U.selTile });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 aUv;attribute float aB;uniform highp sampler2D tData;\n${COMMON_VARY}varying vec2 vLocal;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        int bi=int(aB+.5);vD0=texelFetch(tData,ivec2(0,bi),0);vD1=texelFetch(tData,ivec2(1,bi),0);vD2=texelFetch(tData,ivec2(2,bi),0);vBid=aB;
        vFuv=aUv;vLocal=vec2(position.x,-position.z);vWp=(modelMatrix*vec4(position,1.)).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON_VARY}varying vec2 vLocal;uniform float night,uSel,uSelTile,tileId,roofOn;uniform sampler2D tRoof;float fRough=.88,fMetal=0.;vec3 fEmi=vec3(0.);\n${NOISE}${FACADE}`)
      .replace('#include <color_fragment>', `
        diffuseColor.rgb=mix(vec3(dot(vD0.rgb,vec3(.3,.6,.1))),vD0.rgb,.74);
        if(vFuv.x<-.5){
          vec3 rc=vD2.rgb;vec2 ru=vec2((vLocal.x+64.)/640.,1.-(vLocal.y+64.)/640.);
          float tall=smoothstep(60.,95.,vD2.w);
          float g=.86+.2*vn(vWp.xz*.7)+.08*vn(vWp.xz*3.1);
          rc=mix(rc,vec3(.30,.295,.285),max(tall,.25));
          if(roofOn>.5&&ru.x>0.&&ru.x<1.&&ru.y>0.&&ru.y<1.){vec3 ph=texture2D(tRoof,ru).rgb;rc=mix(ph,rc*g,tall);}else rc*=g;
          diffuseColor.rgb=rc;fRough=.93;
        } else facade(diffuseColor.rgb,fRough,fMetal,fEmi);
        if(abs(uSel-vBid)<.5&&abs(uSelTile-tileId)<.5){diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.52,.10),.45);fEmi+=vec3(.30,.12,.0);}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=fRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=fMetal;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=fEmi;');
  };
  m.customProgramCacheKey = () => 'facade';
  return m;
}

export function groundMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: .95, alphaTest: .5 });
  m.onBeforeCompile = s => {
    s.uniforms.night = U.night;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp;uniform float night;uniform sampler2D tDet;uniform vec4 detR;\n${NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 du=(vWp.xz-detR.xy)/detR.z;vec4 dt=texture2D(tDet,du);
        if(detR.w>.5){vec2 de=min(du,1.-du)*detR.z;float dk=clamp(min(de.x,de.y)/6.,0.,1.);diffuseColor=mix(diffuseColor,dt,dk);}
        float gd=length(vWp-cameraPosition),gk=1.-smoothstep(12.,70.,gd);
        diffuseColor.rgb*=.95+.1*vn(vWp.xz*.09);
        if(gk>0.){vec2 gw=fwidth(vWp.xz);float gb=clamp(1.3-max(gw.x,gw.y)*5.,0.,1.);vec2 gq=mat2(.8,.6,-.6,.8)*vWp.xz;float n=(vn(gq*2.3+3.1)-.5)*gb+(vn(gq*.61)-.5)*.6;diffuseColor.rgb*=1.+n*.16*gk;}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.42)*night*.16;');
  };
  m.customProgramCacheKey = () => 'ground';
  return m;
}

export function waterMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0x24424a, roughness: .16, metalness: .25 });
  m.onBeforeCompile = s => {
    s.uniforms.time = U.time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp;uniform float time;\n${NOISE}
      vec2 wv(vec2 p,float t){float e=.6;float a=vn(p*.11+t*.22)+.55*vn(p*.29-t*.35)+.28*vn(p*.8+t*.6);float b=vn((p+vec2(e,0))*.11+t*.22)+.55*vn((p+vec2(e,0))*.29-t*.35)+.28*vn((p+vec2(e,0))*.8+t*.6);float c=vn((p+vec2(0,e))*.11+t*.22)+.55*vn((p+vec2(0,e))*.29-t*.35)+.28*vn((p+vec2(0,e))*.8+t*.6);return vec2(a-b,a-c)/e;}`)
      .replace('#include <normal_fragment_maps>', `float wd=length(vWp-cameraPosition);vec2 wg=wv(vWp.xz,time)*mix(.55,.10,smoothstep(100.,4000.,wd));
        normal=normalize((viewMatrix*vec4(normalize(vec3(wg.x,1.,wg.y)),0.)).xyz);`);
  };
  m.customProgramCacheKey = () => 'water';
  return m;
}

export function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { sunDir: U.sunDir, sunCol: U.sunCol, zenith: U.zenith, horizon: U.horizon, night: U.night, time: U.time },
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform vec3 sunDir,sunCol,zenith,horizon;uniform float night,time;${NOISE}
      float fbm(vec2 p){float a=0.,s=.5;for(int i=0;i<5;i++){a+=s*vn(p);p=p*2.03+7.1;s*=.5;}return a;}
      void main(){vec3 n=normalize(d);float h=max(n.y,0.);vec3 c=mix(horizon,zenith,1.-exp(-h*3.1));
        float s=max(dot(n,sunDir),0.);c+=sunCol*(pow(s,900.)*14.+pow(s,60.)*.22+pow(s,6.)*.10);
        if(n.y>.02){vec2 p=n.xz/(n.y+.16)*1.5+time*.002;float f=smoothstep(.50,.82,fbm(p));c=mix(c,mix(vec3(1.),horizon,.35)*(1.-night*.92)*(.72+.4*s),f*.55*smoothstep(.02,.22,n.y));}
        if(night>.3){vec2 g=floor(n.xz/(n.y+.3)*240.);float t=h21(g);c+=step(.9975,t)*(night-.3)*h*fract(t*911.);}
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

export function treeMaterial(far) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: far ? THREE.FrontSide : THREE.DoubleSide });
  m.onBeforeCompile = s => {
    s.uniforms.uNear = U.near; s.uniforms.time = U.time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uNear;uniform float time;varying vec3 vL;varying float vLeaf;varying float vD;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 io=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;vL=position*vec3(9.)+io;vLeaf=step(color.r,color.g);
        ${far ? 'if(distance(io.xz,uNear.xy)<uNear.z)transformed*=0.;' : 'transformed.xz+=vLeaf*.012*sin(time*1.3+io.x+position.y*5.);'}
        vD=distance(io,cameraPosition);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vL;varying float vLeaf;varying float vD;
      float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
      float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if(vLeaf>.5){float l=n3(vL*${far ? '.9' : '3.4'})*.6+n3(vL*${far ? '2.' : '9.'})*.4;${far ? '' : 'if(l<.40&&vD<130.)discard;'}diffuseColor.rgb*=.58+l*.95;}`);
  };
  m.customProgramCacheKey = () => 'tree' + (far ? 1 : 0);
  return m;
}

// Storefront: glass, door, mullions and a sign band whose text comes from an atlas.
export function storeMaterial(atlas, cols, rows) {
  const m = new THREE.MeshStandardMaterial({ roughness: .5 });
  m.onBeforeCompile = s => {
    s.uniforms.tAtlas = { value: atlas }; s.uniforms.night = U.night;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iA;attribute vec3 iC;varying vec3 vP;varying vec4 vA;varying vec3 vC;varying vec3 vWp;varying float vF;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=iA;vC=iC;vP=vec3((position.x+.5)*iA.y,position.y,position.z);vF=step(.5,normal.z);vWp=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;varying vec4 vA;varying vec3 vC;varying vec3 vWp;varying float vF;uniform sampler2D tAtlas;uniform float night;vec3 sE=vec3(0.);float sR=.55;\n${NOISE}
      float br(float p,float a,float b,float w){return smoothstep(a-w,a+w,p)-smoothstep(b-w,b+w,p);}`)
      .replace('#include <color_fragment>', `
        float w=vA.y,slot=vA.x,kind=vA.z,sd=vA.w;vec2 f=max(fwidth(vP.xy),vec2(1e-4));
        vec3 frame=mix(vec3(.10,.10,.11),vC*.5,step(.5,sd));vec3 c=frame;
        float by=2.95,ty=3.75;
        if(kind>.5&&vP.y<by)discard;
        if(vP.y<by){
          float dw=1.05,dx=sd<.5?.35:w-1.4;float n=max(1.,floor(w/1.45));float cx=vP.x/w*n;
          float g=br(vP.y,.46,2.78,f.y)*br(fract(cx),.035,.965,f.x/w*n)*step(.08,vP.x)*step(vP.x,w-.08);
          float dr=br(vP.x,dx,dx+dw,f.x);
          float dg=br(vP.x,dx+.1,dx+dw-.1,f.x)*br(vP.y,.18,2.35,f.y);
          g=mix(g,dg,dr);
          float dep=vn(vec2(vP.x*1.7+sd*40.,vP.y*2.3));
          vec3 inn=mix(vec3(.10,.09,.08),mix(vec3(.62,.50,.36),vC,.35),dep*dep*.8)*(.5+.5*smoothstep(0.,2.4,vP.y));
          c=mix(frame,inn,g*vF);sR=mix(.5,.12,g);
          sE+=mix(vec3(1.,.80,.52),vec3(.9,.95,1.),step(.7,sd))*g*vF*(.10+night*(.55+.5*dep));
        } else if(vP.y<ty){
          c=vC;float e=br(vP.y,by+.04,ty-.04,f.y)*br(vP.x,.04,w-.04,f.x);c=mix(vC*.6,vC,e);
          if(slot>=0.&&vF>.5){
            vec2 q=vec2((vP.x-.12)/(w-.24),(vP.y-by-.06)/(ty-by-.12));
            if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){float cc=mod(slot,${cols}.),rr=floor(slot/${cols}.);
              float asp=(w-.24)/(ty-by-.12),cell=8.;vec2 t=q;t.x=(q.x-.5)*asp/cell+.5;
              if(t.x>.004&&t.x<.996){float a=textureLod(tAtlas,vec2((cc+t.x)/${cols}.,1.-(rr+1.-t.y)/${rows}.),clamp(log2(max(fwidth(t.x)*512.,1e-3)),0.,4.)).r;
                vec3 tx=dot(vC,vec3(.35,.5,.15))>.42?vec3(.05,.05,.06):vec3(.97,.96,.92);c=mix(c,tx,a);sE+=(tx*a*.7+vC*.16)*night;}
              }
          }
          sE+=vC*night*.12;
        } else c=vC*.55;
        diffuseColor.rgb=c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=sR;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=sE;');
  };
  m.customProgramCacheKey = () => 'store';
  return m;
}

// Billboard screens around Times Square. Abstract moving color, not real ads.
export function screenMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { time: U.time, night: U.night },
    vertexShader: `attribute vec4 iS;varying vec2 q;varying vec4 vS;void main(){q=uv;vS=iS;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 q;varying vec4 vS;uniform float time,night;${NOISE}
      vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}
      void main(){
        float s=vS.x,cut=floor(time/(5.+s*6.)+s*17.),k=h21(vec2(cut,s*91.)),k2=h21(vec2(s*37.,cut+3.));vec2 p=vec2(q.x*vS.y,q.y*vS.z);
        vec3 a=mix(vec3(.04,.05,.12),hue(k),.82),b=mix(vec3(1.),hue(fract(k+.12+k2*.35)),.75);
        float t=time*(.25+k2*.5),f;
        if(k2<.25)f=smoothstep(.42,.58,fract((p.x+p.y*(k-.5)*2.)*.14-t*.5));
        else if(k2<.5){vec2 c=vec2(vS.y*(.5+.25*sin(t)),vS.z*(.5+.2*cos(t*1.3)));f=smoothstep(.08,-.08,length(p-c)-min(vS.y,vS.z)*(.28+.06*sin(t*2.)));}
        else if(k2<.75)f=vn(p*.32+vec2(t*.6,-t*.3))*.6+vn(p*.9-t*.5)*.4;
        else f=clamp(q.y+.25*sin(q.x*4.+t*2.),0.,1.);
        vec3 c=mix(a,b,f);float bar=step(.80,q.y)*step(q.y,.90)*step(.12,q.x)*step(q.x,.12+.55*k)+step(.10,q.y)*step(q.y,.15)*step(.12,q.x)*step(q.x,.3+.5*k2);c=mix(c,vec3(1.),bar*.9);
        vec2 e=min(p,vec2(vS.y,vS.z)-p);float fr=step(.18,min(e.x,e.y));
        vec2 px=fract(p*9.);float d=fwidth(p.x)*9.;c*=mix(1.,.65+.7*step(.2,px.x)*step(.2,px.y),clamp(1.-d*2.2,0.,1.));
        gl_FragColor=vec4(mix(vec3(.03),c*c*mix(1.15,1.5,night),fr),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

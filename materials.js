// Shared materials: procedural facades, water, ground, sky.
import * as THREE from './lib/three.module.js';
import { FACADE, WALL } from './facade.js';

export const U = {               // uniforms shared by every material
  time: { value: 0 }, night: { value: 0 }, wet: { value: 0 }, snow: { value: 0 }, cloud: { value: 0 }, season: { value: 1 }, lay: { value: 0 }, sel: { value: -1 }, selTile: { value: -1 },
  sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() },
  zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, dusk: { value: new THREE.Color(0, 0, 0) }, near: { value: new THREE.Vector4(0, 0, 0, 0) },
  tDyn: { value: null }, dynM: { value: new THREE.Matrix4() }, dynP: { value: new THREE.Vector4() }, tGlow: { value: blackTex() }, glowR: { value: new THREE.Vector4(0, 0, 1, 1) }, glowK: { value: 0 }, glowY: { value: 0 }
};
function blackTex() { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; }

export const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
`;

// Coloured light from the Times Square screens, read from a small map of the streets there.
export const GLOW = `
uniform sampler2D tGlow;uniform vec4 glowR;uniform float glowK,glowY;
vec3 glowAt(vec3 p,vec3 n,float reach){if(glowK<=0.)return vec3(0.);vec2 u=(p.xz+n.xz*7.-glowR.xy)/glowR.zw;if(u.x<=0.||u.x>=1.||u.y<=0.||u.y>=1.)return vec3(0.);
  vec3 e=min(texture2D(tGlow,u).rgb,vec3(.97)),g=1.2*e/(1.-e)*glowK;g/=1.+.95*max(g.r,max(g.g,g.b));return g*exp(-max(p.y-glowY-12.,0.)*reach);} // eased off, so the ground under the biggest screens keeps its texture
`;
// Shadows of the cars and people, drawn every frame into their own small map (movers.js). Every lit material samples it.
const DYN = `
uniform float snow;uniform sampler2DShadow tDyn;uniform mat4 dynM;uniform vec4 dynP;
float dynSh(vec3 n){if(dynP.x<.5)return 1.;vec3 q=(dynM*vec4(-vViewPosition+n*dynP.y,1.)).xyz;vec2 e=abs(q.xy-.5);float d=max(e.x,e.y);if(d>.498||q.z>1.)return 1.;
  q.z-=dynP.w;float k=dynP.z*1.1,s=0.;s+=texture(tDyn,q);s+=texture(tDyn,q+vec3(k,k*.4,0.));s+=texture(tDyn,q+vec3(-k*.4,k,0.));s+=texture(tDyn,q+vec3(-k,-k*.4,0.));s+=texture(tDyn,q+vec3(k*.4,-k,0.));return mix(s*.2,1.,smoothstep(.42,.49,d));}
`;
{ const c = THREE.ShaderChunk, a = 'getDirectionalLightInfo( directionalLight, directLight );', g = 'vec3 geometryNormal = normal;'; if (!c.lights_fragment_begin.includes(g)) throw new Error('three.js changed its light code');
  c.lights_fragment_begin = c.lights_fragment_begin.replace(a, a + '\n#ifdef DYN_SH\ndirectLight.color*=dynSh(geometryNormal);\n#endif\n')
    .replace(g, g + `\n#if defined(DYN_SH)&&!defined(NO_SNOW)
if(snow>0.){float sk=snow*smoothstep(.42,.82,inverseTransformDirection(geometryNormal,viewMatrix).y);
#ifdef USE_FACADE
sk*=1.-uLay;
#endif
material.diffuseColor=mix(material.diffuseColor,vec3(.80,.835,.88),sk*.93);}
#endif\n`); }
const glowU = s => { for (const k of ['tGlow', 'glowR', 'glowK', 'glowY', 'tDyn', 'dynM', 'dynP', 'snow']) s.uniforms[k] = U[k]; s.fragmentShader = '#define DYN_SH\n' + s.fragmentShader.replace('#include <lights_pars_begin>', DYN + '#include <lights_pars_begin>'); };
export function addGlow(m, key, more) {
  m.onBeforeCompile = s => {
    glowU(s); s.uniforms.night = U.night; more && more(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWg;').replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 wg=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwg=instanceMatrix*wg;\n#endif\nvWg=(modelMatrix*wg).xyz;}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWg;uniform float night;${GLOW}`).replace('#include <emissivemap_fragment>', '{vec3 wn=inverseTransformDirection(normal,viewMatrix);totalEmissiveRadiance+=diffuseColor.rgb*(glowAt(vWg,wn*.6,.03)*(.6+.35*wn.y)+vec3(1.,.74,.46)*night*(.13+.07*wn.y));}\n#include <emissivemap_fragment>');
  };
  m.customProgramCacheKey = () => 'glow' + key; return m;
}
// Vertex-coloured props. Vertices marked `lamp` ignore the instance colour and light up after dark.
export function propMaterial(o, key) {
  return addGlow(new THREE.MeshStandardMaterial(o), 'prop' + key, s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float lamp;varying float vLamp;').replace('#include <color_vertex>', '#include <color_vertex>\nvLamp=lamp;\n#ifdef USE_COLOR\nif(lamp>.01)vColor=vec4(color,1.);\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLamp;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vLamp*(.12+night*2.6);');
  });
}

const COMMON_VARY = `varying vec3 vWp;varying vec2 vFuv;flat varying vec4 vD0;flat varying vec4 vD1;flat varying vec4 vD2;flat varying float vBid;flat varying float vLm;flat varying vec3 vLay;flat varying vec2 vPk;varying vec3 vWn;`;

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
    glowU(s); Object.assign(s.uniforms, m.userData.u, WALL, { sunDir: U.sunDir, night: U.night, uSel: U.sel, uSelTile: U.selTile, uLay: U.lay });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 aUv;attribute float aB;uniform highp sampler2D tData;\n${COMMON_VARY}varying vec2 vLocal;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        int bi=int(aB+.5);vD0=texelFetch(tData,ivec2(0,bi),0);vD1=texelFetch(tData,ivec2(1,bi),0);vD2=texelFetch(tData,ivec2(2,bi),0);vec4 d3=texelFetch(tData,ivec2(3,bi),0);vLm=d3.x;vLay=d3.yzw;vPk=aUv;vBid=aB;
        vWn=normal;vFuv=aUv;vLocal=vec2(position.x,-position.z);vWp=(modelMatrix*vec4(position,1.)).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON_VARY}varying vec2 vLocal;uniform float night,uSel,uSelTile,tileId,roofOn,uLay;uniform sampler2D tRoof;uniform highp sampler2D tData;float fRough=.88,fMetal=0.;vec3 fEmi=vec3(0.);\n${NOISE}${GLOW}${FACADE}`)
      .replace('#include <color_fragment>', `
        diffuseColor.rgb=mix(vec3(dot(vD0.rgb,vec3(.3,.6,.1))),vD0.rgb,.74);
        if(vPk.x<-50.)solid(diffuseColor.rgb,fRough,fMetal,fEmi);
        else if(vFuv.x<-5.){trim(diffuseColor.rgb,fRough);fN=normalize(vWn);}
        else if(vFuv.x<-.5){fN=normalize(vWn);
          vec3 rc=vD2.rgb;vec2 ru=vec2((vLocal.x+64.)/640.,1.-(vLocal.y+64.)/640.);
          float tall=smoothstep(60.,95.,vD2.w);
          float g=.86+.2*vn(vWp.xz*.7)+.08*vn(vWp.xz*3.1);
          rc=mix(rc,vec3(.30,.295,.285),max(tall,.25));
          if(roofOn>.5&&ru.x>0.&&ru.x<1.&&ru.y>0.&&ru.y<1.){vec3 ph=texture2D(tRoof,ru).rgb;
            float rn=1.-smoothstep(150.,420.,length(vWp-cameraPosition));if(rn>0.){ // near: the photo is half a meter a pixel and has the day's shadows in it. Keep its tone, drop the blue shadows, and turn its soft blotches into stains with an edge
              vec3 lo=texture2D(tRoof,ru,3.2).rgb,W=vec3(.3,.6,.1);float sh=smoothstep(-.02,.14,(lo.b-lo.r)/(lo.b+lo.r+.02)),d=(dot(ph,W)-dot(lo,W))/(dot(lo,W)+.06)*(1.-sh);
              vec3 nc=mix(lo,rc,.4+.5*sh);nc=mix(dot(nc,W)*vec3(1.05,1.,.93),nc,.55);
              float px=fwidth(vWp.x)+fwidth(vWp.z),e=d+((vn(vWp.xz*2.1)-.5)*.5+(vn(vWp.xz*6.7)-.5)*.3*clamp(1.4-px*7.,0.,1.)+(vn(vWp.xz*17.)-.5)*.2*clamp(1.4-px*18.,0.,1.))*.34;
              nc*=1.+clamp(abs(d)*.8,.02,.20)*clamp(e/(.05+px*.3),-1.,1.);ph=mix(ph,nc,rn);}
            rc=mix(ph,rc*g,tall);}else rc*=g;
          float rd2=length(vWp-cameraPosition);if(rd2<260.){float rk=1.-smoothstep(90.,260.,rd2);vec2 rq=mat2(.8746,-.4848,.4848,.8746)*vWp.xz;float se=abs(fract(rq.x/.98)-.5),pw=fwidth(vWp.x)+fwidth(vWp.z);   // the photo is soft up close: add roofing felt, its seams and grit, each only while a pixel can hold it
            rc*=1.+rk*((vn(vWp.xz*9.)-.5)*.22*clamp(1.3-pw*10.,0.,1.)+(vn(vWp.xz*31.)-.5)*.22*clamp(1.3-pw*34.,0.,1.)+(vn(vWp.xz*.9)-.5)*.16)-rk*.16*smoothstep(.485-pw,.5,se)*clamp(1.2-pw*8.,0.,1.);}
          diffuseColor.rgb=rc;fRough=.93;
        } else facade(diffuseColor.rgb,fRough,fMetal,fEmi);
        if(uLay>.5){float ll=clamp(dot(diffuseColor.rgb,vec3(.3,.6,.1)),0.,1.);if(vLay.x<0.){diffuseColor.rgb=vec3(.20+.22*ll);fEmi*=.35;}else{diffuseColor.rgb=vLay*(.66+.5*ll);fEmi=fEmi*.2+vLay*mix(.05,.42,night);fRough=max(fRough,.6);fCity=0.;}}
        if(abs(uSel-vBid)<.5&&abs(uSelTile-tileId)<.5){diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.52,.10),.45);fEmi+=vec3(.30,.12,.0);}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=fRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=fMetal;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize((viewMatrix*vec4(fN,0.)).xyz);')
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );directLight.color*=fSun;'))
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=fAO;reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular*mix(1.,fAO,.6),fCityC,fCity);')
      .replace('#include <emissivemap_fragment>', '{vec3 gn=normalize(vWn);float sy=max(vWp.y-vD1.x,0.),lamp=.70+.42*sin(vFuv.x*.21+vD1.w*40.);totalEmissiveRadiance+=fEmi+(diffuseColor.rgb+.05)*glowAt(vWp,gn,.028)*(gn.y>.7?.35:.8)+diffuseColor.rgb*night*(gn.y>.7?vec3(.012,.014,.022):vec3(1.,.74,.46)*.24*lamp*exp(-sy*.085)+vec3(.030,.030,.040));}');
  };
  m.customProgramCacheKey = () => 'facade';
  return m;
}

// Street close-ups: R asphalt grain, G concrete, B grass (Poly Haven, CC0).
const GT = { tGr: { value: greyTex() }, wet: U.wet, season: U.season };
function greyTex() { const t = new THREE.DataTexture(new Uint8Array([127, 127, 127, 255]), 1, 1); t.needsUpdate = true; return t; }
export async function loadGround(touch) {
  const r = await fetch('data/walls/ground.jpg'); if (!r.ok) throw new Error('ground texture ' + r.status);
  const S = touch ? 512 : 1024, t = new THREE.Texture(await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', resizeWidth: S, resizeHeight: S })); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = touch ? 4 : 12; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; GT.tGr.value = t;
}
export function groundMaterial(AR, AROUND, mark) {
  const m = new THREE.MeshStandardMaterial({ roughness: .95, alphaTest: .5 }); m.defines = { STANDARD: '', NO_SNOW: '' };
  m.onBeforeCompile = s => {
    glowU(s); s.uniforms.night = U.night; Object.assign(s.uniforms, GT, AR);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;varying float vGy;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;vGy=normal.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp;varying float vGy;uniform float night,wet,season;uniform sampler2D tDet,tMask,tDir,tGr;uniform vec4 detR;uniform float ctxK;float gBump=0.,gRough=.95,gWet=0.;\n${NOISE}${GLOW}${AROUND}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 du=(vWp.xz-detR.xy)/detR.z;vec4 dt=texture2D(tDet,du);float dk=0.;
        if(detR.w>.5){vec2 de=min(du,1.-du)*detR.z;dk=clamp(min(de.x,de.y)/6.,0.,1.);diffuseColor=mix(diffuseColor,dt,dk);}
        float gd=length(vWp-cameraPosition),gk=1.-smoothstep(30.,150.,gd);vec3 gc=diffuseColor.rgb;
        if(ctxK>.5&&arOn>.5){vec4 ph=around(vWp.xz,0.);if(ph.a<.5)discard;gc=ph.rgb;gk=0.;}
        gc*=.95+.1*vn(vWp.xz*.09);
        float gl=dot(gc,vec3(.3,.6,.1)),grn=smoothstep(.02,.09,gc.g-gc.r*1.02)*step(gc.b,gc.g),rd=ctxK>.5?0.:1.-smoothstep(.10,.16,gl),crb=9.;  // what is this: grass, road, or pavement
        vec2 gq=mat2(.8746,-.4848,.4848,.8746)*vWp.xz;                                                          // the street grid, 29 degrees
        if(detR.w>1.5&&dk>0.){
          float da=floor(texelFetch(tDir,ivec2(clamp(du,0.,.999)*64.),0).r*63.75+.5);if(da>0.){float a=.50615+da*.05236,ca=cos(a),sa=sin(a);gq=mat2(ca,-sa,sa,ca)*vWp.xz;}   // off the grid the flags follow the nearest curb
          vec4 mk=texture2D(tMask,du);vec2 fw=max(fwidth(du)*detR.z,vec2(.004));float e=max(fw.x,fw.y),r=(mk.r-.5)*1.2;   // metres from the curb, road side positive
          float inr=smoothstep(-e*.6,e*.6,r),pw=clamp(e/.0625*.35,.07,.5);
          vec3 ag=texture2D(tGr,vWp.xz*.37).rgb,ah=texture2D(tGr,mat2(.6,.8,-.8,.6)*vWp.xz*.083+.31).rgb;
          float wr=ag.r*.55+ah.r*.45+(vn(vWp.xz*.45)-.5)*.30,wh=smoothstep(.5-pw,.5+pw,mk.g)*smoothstep(.27,.40,wr+.1),yl=smoothstep(.5-pw,.5+pw,mk.b)*smoothstep(.27,.40,wr+.1);
          float base=clamp(gl,.045,.13);vec3 rc=vec3(1.,.97,.925)*mix(base*1.6,.155,.7)*(.93+.18*vn(vWp.xz*.17))*(1.-.22*smoothstep(.42,.0,r));
          rc=mix(rc,vec3(.66,.65,.61),wh*.92);rc=mix(rc,vec3(.62,.36,.045),yl*.92);
          vec3 sw=gc;vec2 fl=gq/1.52,fc=floor(fl),ff=abs(fract(fl)-.5);vec2 fj=fwidth(fl),jv=(1.-smoothstep(.003+fj*.35,.006+fj,.5-ff))*clamp(.013/fj,0.,1.);float jn=max(jv.x,jv.y);
          float hf=h21(fc+7.3);float notg=1.-smoothstep(.02,.22,grn);
          sw*=mix(1.,.90+.16*hf-(hf>.93?.17:0.),notg);sw*=1.-jn*notg*.44;
          vec2 gg=vWp.xz*1.7,gi=floor(gg);float gh=h21(gi+3.7);vec2 go=gg-gi-vec2(.2+.6*h21(gi+1.1),.2+.6*h21(gi+9.4));sw*=1.-step(.80,gh)*notg*.26*(1.-smoothstep(.035+gh*.02,.05+gh*.025,length(go)))*(1.-smoothstep(14.,30.,gd));   // old chewing gum
          float cb=smoothstep(-.19-e,-.17+e,r)*(1.-inr);sw=mix(sw,vec3(.40,.39,.37)*(.86+.28*h21(floor(gq*vec2(.55,.55)))),cb*notg*.85);sw*=1.-.5*cb*(1.-smoothstep(.006,.02+e,abs(r+.18)))*notg;
          vec3 nc=mix(sw,rc,inr);if(vGy<.62){nc=vec3(.36,.35,.33)*(.86+.28*vn(floor(gq/2.4)*7.+3.))*(.94+.12*vn(vec2(dot(vWp.xz,vec2(9.,7.)),vWp.y*40.)));gk*=.12;}
          gc=mix(gc,nc,dk);rd=mix(rd,inr,dk);if(dk>.5)crb=r;
        }
        gc*=mix(vec3(1.),vec3(1.8,1.75,1.67),rd*(1.-dk));
        if(gk>0.){float b1=1.-smoothstep(3.,45.,gd);
          vec3 t1=texture2D(tGr,vWp.xz*.37).rgb,t2=texture2D(tGr,mat2(.6,.8,-.8,.6)*vWp.xz*.083+.31).rgb,t3=texture2D(tGr,mat2(.8,-.6,.6,.8)*vWp.xz*1.3).rgb;vec3 tt=mix(t2,t1,.55)*.72+t3*.28;
          float h=mix(mix(tt.g,tt.r,rd),tt.b,grn);h=(h-.497)*2.;gc*=1.+h*gk*mix(mix(.55,1.05,rd),1.15,grn);gBump=h*mix(mix(.0035,.008,rd),.03,grn)*b1;
          if(grn>.05)gc*=mix(vec3(1.),vec3(1.0+.34*vn(vWp.xz*.5),.98+.18*vn(vWp.xz*.23+5.),1.02),grn*gk);}
        gc=mix(gc,vec3(1.12,1.02,.62)*dot(gc,vec3(.3,.6,.1)),grn*.34);
        if(season>1.5&&grn>.05){float lf=vn(vWp.xz*7.)*.6+vn(vWp.xz*1.1)*.4;gc=season>2.5?mix(gc,vec3(.200,.172,.098)*(.72+.56*lf),grn*.86):mix(gc,mix(vec3(.34,.15,.03),vec3(.42,.27,.05),vn(vWp.xz*3.)),grn*smoothstep(.52,.62,lf)*.8);}
        if(snow>0.){float sn=vn(vWp.xz*.31)*.55+vn(vWp.xz*1.7)*.3+vn(vWp.xz*7.)*.15,bank=smoothstep(-.60,-.38,crb)*(1.-smoothstep(.16,.56,crb))*step(crb,8.),cv=max(grn*.97,mix(smoothstep(.42,.60,sn)*.72,smoothstep(.56,.74,sn)*.50+.06,rd));cv=max(cv,bank*smoothstep(.25,.45,sn));
          vec3 sc=mix(vec3(.80,.835,.88),vec3(.50,.50,.50),max(rd*.6,bank*.35)*(1.-grn));gc=mix(gc*mix(1.,.72,rd),sc*(.93+.14*sn),cv*snow);gBump+=cv*snow*sn*.03*(1.-smoothstep(12.,60.,gd));gRough=mix(gRough,.8,cv);}
        if(wet>0.){float pd=smoothstep(.42,.72,vn(vWp.xz*.33)*.65+vn(vWp.xz*.11+3.)*.5);gWet=wet*mix(.45+.55*pd,.10,grn)*mix(.75,1.,rd);gc*=mix(1.,.52,gWet);gRough=mix(.95,.22,gWet);gBump*=1.-gWet*.9;}
        diffuseColor.rgb=max(gc,0.);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt2=dot(sx,r1);vec3 gg2=sign(dt2)*(dFdx(gBump)*r1+dFdy(gBump)*r2);normal=normalize(abs(dt2)*normal-gg2);}`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>' + (mark ? '\ngl_FragColor.a=1.-gWet;' : ''))
      .replace('#include <emissivemap_fragment>', '{vec3 gv=normalize(vWp-cameraPosition);float gf=pow(1.-abs(gv.y),4.);float gz=length(vWp-cameraPosition),pl=mix(.55+1.2*pow(vn(vWp.xz/11.),2.),1.,smoothstep(900.,2500.,gz));if(night>0.)totalEmissiveRadiance+=lamps(vWp.xz,ctxK>.5?diffuseColor.rgb:vec3(.2))*night*(ctxK>.5?1.1:rd*smoothstep(150.,600.,gz)*.9);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.77,.52)*night*pl*mix(.32,.40,smoothstep(250.,2200.,gz))+diffuseColor.rgb*glowAt(vWp,vec3(0.),.03)+.10*gf*glowAt(vWp+vec3(gv.x,0.,gv.z)*22.,vec3(0.),.03);}');
  };
  m.customProgramCacheKey = () => 'ground';
  return m;
}

// River water: swell, chop and ripples that fade into roughness with distance, and wind patches that dull or polish the surface.
// It writes -1 to alpha, which tells the post pass to mirror the skyline in it.
export function waterMaterial(mark) { // mark: leave a note in the alpha channel for post.js. Without it the page would show through
  const m = new THREE.MeshStandardMaterial({ color: 0x31474a, roughness: .1, metalness: 0, envMapIntensity: 1.25 });
  m.onBeforeCompile = s => {
    s.uniforms.time = U.time; s.uniforms.night = U.night;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp;uniform float time,night;float wR=.1,wP=0.;vec2 wG=vec2(0.);\n${NOISE}
      vec2 vg(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f),d=6.*f*(1.-f);float a=h21(i),b=h21(i+vec2(1,0)),c=h21(i+vec2(0,1)),e=h21(i+vec2(1,1));return d*vec2(mix(b-a,e-c,u.y),mix(c-a,e-b,u.x));}
      mat2 wm(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}`)
      .replace('#include <map_fragment>', `float wd=length(vWp-cameraPosition),wf=max(length(fwidth(vWp.xz)),.001);vec2 wq=vWp.xz;
        vec2 fl=mat2(.875,-.485,.485,.875)*wq;wP=smoothstep(.30,.74,vn(vec2(fl.x*.0052,fl.y*.0016)+time*.003)*.62+vn(vec2(fl.x*.021,fl.y*.0065)-time*.006)*.38);   // wind patches run along the river
        float k=mix(.55,1.35,wP),lost=0.;mat2 r1=wm(.6),r2=wm(1.9),r3=wm(2.7);
        #define OCT(L,A,R,V) {float q=smoothstep(.5,.12,wf/L);wG+=(vg(R*wq/L+V*time/L)*R)*A*k*q;lost+=A*A*k*k*(1.-q);}
        OCT(38.,.020,r2,vec2(1.1,.4))OCT(13.,.034,r1,vec2(-.9,.8))OCT(4.7,.046,r3,vec2(.8,1.1))OCT(1.7,.055,r2,vec2(-.7,.6))OCT(.62,.050,r1,vec2(.4,-.5))
        wR=clamp(sqrt(.0036+lost*2.6),.06,.42);
        diffuseColor.rgb*=mix(.86,1.16,wP)*(.94+.12*vn(wq*.0011));`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('? getShadow( directionalShadowMap', '? .62 + .38 * getShadow( directionalShadowMap'))   // moving water mostly mirrors the sky, so a shadow on it is faint
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=wR;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(normalize(vec3(-wG.x,1.,-wG.y)),0.)).xyz);')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>' + (mark ? '\ngl_FragColor.a=-1.;' : ''));
  };
  m.customProgramCacheKey = () => 'water';
  return m;
}

export function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { sunDir: U.sunDir, sunCol: U.sunCol, zenith: U.zenith, horizon: U.horizon, dusk: U.dusk, night: U.night, time: U.time, cloud: U.cloud },
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform vec3 sunDir,sunCol,zenith,horizon,dusk;uniform float night,time,cloud;${NOISE}
      float fbm(vec2 p){float a=0.,s=.5;for(int i=0;i<5;i++){a+=s*vn(p);p=p*2.03+7.1;s*=.5;}return a;}
      void main(){vec3 n=normalize(d);float h=max(n.y,0.);vec3 c=mix(horizon,zenith,1.-exp(-h*3.1));
        float s=max(dot(n,sunDir),0.),az=.5+.5*dot(normalize(n.xz+1e-5),normalize(sunDir.xz+1e-5));vec3 warm=dusk*(pow(az,5.)*exp(-h*8.)*1.15+az*az*exp(-h*4.)*.16+.05*exp(-h*9.));c+=warm+sunCol*(pow(s,7000.)*40.+pow(s,500.)*.55+pow(s,40.)*.13+pow(s,6.)*.07);
        if(n.y>.02){vec2 p=n.xz/(n.y+.16)*1.5+time*.002;float fb=fbm(p),fs=fbm(p+sunDir.xz*.16),f=smoothstep(.50-.42*cloud,.80-.36*cloud,fb);vec3 cc=(mix(vec3(1.),horizon,.35)*(1.-night*.92)*(.74+.4*s)+dusk*(.10+.75*az*az*az))*clamp(.94+(fb-fs)*2.2,.55,1.25);cc=mix(cc,mix(horizon,zenith,.45)*(.60+.85*fbm(p*1.3+vec2(3.,time*.004))),cloud);c=mix(c,cc,f*mix(.72,.97,cloud)*smoothstep(.02,.24,n.y));}
        if(night>.3&&cloud<.5){vec2 g=floor(n.xz/(n.y+.3)*240.);float t=h21(g);c+=step(.9988,t)*(night-.3)*h*fract(t*911.)*.35;}
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

// far: the simple crown; fine: break it up into clumps of leaves with a ragged edge where it is close enough to see
export function treeMaterial(far, fine = false) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: far ? THREE.FrontSide : THREE.DoubleSide });
  m.onBeforeCompile = s => {
    s.uniforms.uNear = U.near; s.uniforms.time = U.time; s.uniforms.season = U.season; s.uniforms.snow = U.snow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uNear;uniform float time;varying vec3 vL;varying float vLeaf;varying float vD;varying vec3 vTr;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 io=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;vL=position*vec3(9.)+io;vLeaf=step(color.r,color.g);vTr=vec3(fract(sin(dot(io.xz,vec2(12.9898,78.233)))*43758.5453),0.,position.y);
        #ifdef USE_INSTANCING_COLOR
        vTr.y=step(1.2,instanceColor.g/max(instanceColor.r,.01));
        #endif
        ${far ? 'if(distance(io.xz,uNear.xy)<uNear.z)transformed*=0.;' : 'transformed.xz+=vLeaf*.012*sin(time*1.3+io.x+position.y*5.);'}
        vD=distance(io,cameraPosition);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vL;varying float vLeaf;varying float vD;varying vec3 vTr;uniform float season,snow;
      float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
      float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
      float leafH=0.;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if(vLeaf>.5){float l=n3(vL*${far ? '.9' : '3.4'})*.6+n3(vL*${far ? '2.' : '9.'})*.4;${far ? '' : 'if(l<.40&&vD<130.)discard;'}${far && fine ? `
          // each size of clump counts only while a pixel can hold it, and the ones left keep their full contrast
          float px=length(fwidth(vL))*.62,b0=1.-smoothstep(.5,1.2,px*.36),b1=1.-smoothstep(.4,.95,px*.85),b2=1.-smoothstep(.35,.85,px*1.9),b3=1.-smoothstep(.3,.8,px*4.6),a0=b0;
          diffuseColor.rgb*=mix(1.,smoothstep(.30,.80,vTr.z)*.55+.47,.9);
          if(a0>.01){vec4 w=vec4(b0*.16*(1.-b2*.8),b1*.44,b2*.30,b3*.22);float lf=(w.x*n3(vL*.36+3.)+w.y*(b1>.01?n3(vL*.85+7.):0.)+w.z*(b2>.01?n3(vL*1.9):0.)+w.w*(b3>.01?n3(vL*4.6):0.))/dot(w,vec4(1.));float rim=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));leafH=lf*a0*1.6;
            if(smoothstep(.34,1.,rim)*a0>lf*1.3-.06)discard;l=mix(l,l*.4+lf*.6,a0);diffuseColor.rgb*=mix(1.,smoothstep(.2,.68,lf)*.95+.34,a0);}` : ''}diffuseColor.rgb*=.58+l*.95;${far ? 'if(season<1.5||vTr.y>.5)diffuseColor.rgb*=mix(vec3(.64,.71,.58),vec3(.94,.90,.58),vTr.x);' : ''}
          if(season>1.5&&vTr.y<.5){float g=dot(diffuseColor.rgb,vec3(.3,.6,.1));if(season<2.5){vec3 k=vTr.x<.24?vec3(1.75,.68,.24):vTr.x<.56?vec3(1.95,1.22,.28):vTr.x<.74?vec3(1.4,.58,.26):vec3(1.05,1.05,.46);diffuseColor.rgb=g*k*1.15;}
            else{if(l<.53)discard;diffuseColor.rgb=mix(vec3(.13,.11,.092),vec3(.62,.65,.69),snow*smoothstep(.45,.9,vL.y*0.+l));}}
          else if(snow>0.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.79,.84),snow*smoothstep(.48,.62,l)*.8);}`);
    if (far && fine) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if(vLeaf>.5){vec3 q1=dFdx(-vViewPosition),q2=dFdy(-vViewPosition),r1=cross(q2,normal),r2=cross(normal,q1);float dt=dot(q1,r1);vec2 dh=clamp(vec2(dFdx(leafH),dFdy(leafH)),-.3,.3)*1.1;vec3 nn=abs(dt)*normal-sign(dt)*(dh.x*r1+dh.y*r2);if(dot(nn,nn)>1e-12)normal=normalize(nn);}`);
  };
  m.customProgramCacheKey = () => 'tree' + (far ? 1 : 0) + (fine ? 'f' : '');
  return m;
}

// Storefront: glass, door, mullions and a sign band whose text comes from an atlas.
// Brand artwork: one sheet of 408x102 signs, ten to a row, then 160x160 hanging signs, twenty-five to a row (tools/logos).
export const LOGO = { sheet: { value: null }, size: { value: new THREE.Vector3(2048, 6484, 5202) } };
const LOGOF = `uniform sampler2D tLogo;uniform vec3 logoS;vec3 cellAt(vec2 o,vec2 d,vec2 q,float px){vec2 p=o+vec2(clamp(q.x,.006,.994)*d.x,(1.-clamp(q.y,.012,.988))*d.y);return textureLod(tLogo,vec2(p.x/logoS.x,1.-p.y/logoS.y),clamp(log2(max(px,1e-3)),0.,3.)).rgb;}`;
// What you see through a shop window: a room as wide as the shop with shelves, tables, racks or washers by trade.
// Traced per pixel from the eye, so it slides past as you walk. The rooms are made up; only the trade is real.
const SHOP = `
float H1(float n){return fract(sin(n*12.9898+4.1)*43758.5453);}
float bx(vec2 p,vec2 c,vec2 h,float e){vec2 q=abs(p-c)-h;return 1.-smoothstep(-e,e,max(q.x,q.y));}
float cap(vec2 p,vec2 a,vec2 b,float r,float e){vec2 q=p-a,k=b-a;return 1.-smoothstep(-e,e,length(q-k*clamp(dot(q,k)/dot(k,k),0.,1.))-r);}
vec3 goods(float n,float sat){float h=H1(n);vec3 c=h<.32?vec3(.80,.78,.73):h<.46?vec3(.60,.10,.08):h<.60?vec3(.10,.22,.48):h<.72?vec3(.80,.57,.13):h<.83?vec3(.15,.36,.19):h<.93?vec3(.34,.21,.12):vec3(.80,.42,.38);return mix(vec3(dot(c,vec3(.33))),c,sat)*(.55+.5*H1(n+7.));}
vec3 shelf(vec2 q,float top,float row,float s,float e){ // rows of stock, blurred to an average when too small to see
  if(q.y>top)return vec3(-1.);float r=floor(q.y/row),f=fract(q.y/row)*row,cw=.11+.17*H1(r*3.1+s*17.);float c=floor(q.x/cw),h=(.45+.5*H1(c*1.7+r*9.+s*5.))*row;
  float block=floor(c/(3.+floor(4.*H1(r+s*3.))));vec3 g=goods(block+r*13.+s*31.,.62);
  g*=mix(1.,.55,smoothstep(.40,.5,abs(fract(q.x/cw)-.5)));g=mix(g,vec3(.85,.84,.8),.55*step(.35,f/h)*step(f/h,.62)*step(.5,H1(block*3.+r)));vec3 k=mix(vec3(.07),g,1.-smoothstep(h-e,h+e,f));k=mix(k,vec3(.62,.60,.56),1.-smoothstep(.022,.024+e,f));
  return mix(k,vec3(.26,.235,.21),smoothstep(.035,.14,e));}
vec3 shopIn(vec2 p,vec3 d,float w,float ct,float sd,vec3 tint,float e){
  float D=mix(4.5,8.5,H1(sd*91.)),T=2.92;d.z=min(d.z,-.03);d.x=abs(d.x)<1e-3?1e-3:d.x;d.y=abs(d.y)<1e-3?1e-3:d.y;
  float tx=((d.x>0.?w:0.)-p.x)/d.x,ty=((d.y>0.?T:0.)-p.y)/d.y,tz=-D/d.z,t=min(tx,min(ty,tz));vec3 h=vec3(p,0.)+d*t;e*=1.+t*.5;
  float warm=ct<.5?.15:ct<1.5?.9:ct<2.5?.5:.1,r1=H1(sd*37.),r2=H1(sd*53.);
  vec3 wall=ct>.5&&ct<1.5?mix(vec3(.20,.12,.08),vec3(.55,.47,.36),step(.45,r1)):mix(vec3(.62,.60,.56),vec3(.70,.70,.69),r1),lamp=mix(vec3(1.,.98,.94),vec3(1.,.80,.56),warm),c;
  if(t==ty){
    if(d.y>0.){c=mix(vec3(.50),vec3(.10,.095,.09),step(.55,r2)*step(ct,2.5));vec2 g=ct<.5||ct>2.5?abs(fract(h.xz/vec2(1.9,1.6))-.5)*vec2(1.9,1.6)-vec2(.55,.13):vec2(length((fract(h.xz/vec2(1.3,1.5))-.5)*vec2(1.3,1.5))-.07);
      c+=lamp*(ct<.5||ct>2.5?2.6:4.)*(1.-smoothstep(-e,e,max(g.x,g.y)));}
    else{float wd=step(.4,r2);vec2 g=wd>.5?h.zx/vec2(1.4,.14):h.xz/.45;float o=wd>.5?floor(g.y)*.37:0.;vec2 id=floor(g+vec2(o,0.));c=wd>.5?vec3(.30,.19,.11)*(.75+.5*H1(id.x*7.+id.y)):vec3(.36,.35,.33)*(.9+.2*H1(id.x*3.+id.y));c*=.75;}
  }else{
    vec2 q=vec2(t==tz?h.x:-h.z,h.y);float side=t==tz?0.:1.;c=wall;
    if(ct<.5){vec3 s=shelf(q+vec2(side*30.,0.),2.15,.36,sd+side*.3,e);if(s.x>=0.)c=s;else c=mix(c,tint,.5*step(2.3,q.y)*step(q.y,2.7));}
    else if(ct<1.5){
      if(side<.5){c=mix(c,tint*.5+.05,step(q.y,1.08));float bt=step(1.35,q.y)*step(q.y,2.25);if(bt>.5){vec3 s=shelf(q-vec2(0.,1.35),.9,.30,sd,e);c=mix(s*vec3(1.05,.85,.6),lamp*.5,.25);}c=mix(c,vec3(.30,.20,.13),bx(q,vec2(w*.5,1.09),vec2(w,.04),e));}
      else{vec2 g=fract(q/vec2(1.5,3.)+vec2(sd,0.))*vec2(1.5,3.);float fr=bx(g,vec2(.75,1.65),vec2(.32,.40),e),im=bx(g,vec2(.75,1.65),vec2(.27,.35),e);c=mix(c,vec3(.05),fr);c=mix(c,goods(floor(q.x/1.5)+sd*9.,.5),im);c=mix(c*.55,c,step(1.,q.y));}
    }else if(ct<2.5){float up=step(1.45,q.y),y0=up*1.25;float k=floor(q.x/.055),L=.62+.12*H1(floor(k/5.)+up*9.);vec3 g=goods(floor(k/6.)+up*40.+sd*21.,.4)*(.65+.5*H1(k));
      float on=step(q.y,y0+1.05)*step(y0+1.05-L,q.y)*step(.12,fract(q.x/2.1+sd))*step(q.y,2.35);c=mix(c,mix(g,vec3(.20,.18,.17),smoothstep(.02,.09,e)),on);c=mix(c,vec3(.12),bx(q,vec2(q.x,y0+1.06),vec2(1.,.014),e)*step(q.y,2.4));}
    else if(ct<3.5){float bk=1.-side;c=mix(c,mix(tint,vec3(.6),.25),bk*step(1.3,q.y)*step(q.y,2.35)*step(w*.2,q.x)*step(q.x,w*.8));c=mix(c,c*.6,step(q.y,.12));vec2 g=fract(q/vec2(1.9,3.)+vec2(sd,0.))*vec2(1.9,3.);c=mix(c,goods(floor(q.x/1.9)+sd*5.,.45)+.15,side*bx(g,vec2(.95,1.55),vec2(.38,.52),e));}
    else{vec2 g=vec2(fract(q.x/.74)*.74-.37,q.y<.98?q.y-.5:q.y-1.48);if(q.y<1.96){c=vec3(.70,.71,.72)*mix(.45,1.,bx(g,vec2(0.),vec2(.345,.46),e));float a=length(g+vec2(0.,.04));c=mix(c,vec3(.42),1.-smoothstep(.235,.235+e,a));c=mix(c,mix(vec3(.05,.06,.07),goods(floor(q.x/.74)+sd,.4),.35),1.-smoothstep(.19,.19+e,a));}}
    c*=.62+.38*smoothstep(0.,.35,min(q.x,side>.5?D-q.x:w-q.x));
  }
  float dep=-h.z;c*=1./(1.+dep*dep*.012);
  // two standing layers in the room: one a few steps in, one right behind the glass
  for(int i=0;i<2;i++){float z=i==0?2.5+r1:.75+.25*r2,tt=-z/d.z;if(tt>t)continue;vec2 q=p+d.xy*tt;if(q.y<0.)continue;float s=float(i)*3.+sd*19.,el=e;vec4 o=vec4(0.);
    if(ct<.5){if(i==0){float cx=fract(q.x/2.9+r2)*2.9;if(cx<2.1&&q.y<1.45)o=vec4(shelf(q+vec2(9.,0.),1.45,.36,s,el),1.);}
      else{float k=floor(q.x/.62),hh=.35+.55*H1(k+s);if(q.y<hh&&H1(k*3.+s)>.35){vec3 b=shelf(q+vec2(0.,.03),2.,.23,s+k,el);o=vec4(b*1.05,1.);}}}
    else if(ct<1.5){float k=floor(q.x/1.55+r1),x=(fract(q.x/1.55+r1)-.5)*1.55;vec2 g=vec2(x,q.y);vec3 wd=mix(vec3(.36,.22,.12),vec3(.12,.09,.07),step(.5,r2));
      float a=max(bx(g,vec2(0.,.74),vec2(.36,.022),el),max(bx(g,vec2(0.,.36),vec2(.025,.36),el),bx(g,vec2(0.,.015),vec2(.2,.015),el)));o=vec4(wd,a);
      float ch=0.;for(float m=-1.;m<2.;m+=2.){ch=max(ch,max(bx(g,vec2(m*.58,.70),vec2(.016,.24),el),max(bx(g,vec2(m*.42,.45),vec2(.17,.018),el),max(bx(g,vec2(m*.57,.22),vec2(.013,.22),el),bx(g,vec2(m*.27,.22),vec2(.013,.22),el)))));}
      o=mix(o,vec4(mix(tint*.6,vec3(.10,.08,.07),.5),1.),ch*(1.-a));o=mix(o,vec4(.62,.62,.60,1.),max(cap(g,vec2(-.12,.775),vec2(-.12,.84),.03,el),cap(g,vec2(.16,.77),vec2(.16,.79),.05,el)));
      float ly=2.05+.12*H1(k);o=mix(o,vec4(.05,.05,.05,1.),bx(g,vec2(0.,ly+.45),vec2(.006,.45),el));o=mix(o,vec4(lamp*3.2,1.),1.-smoothstep(.085,.085+el,length((g-vec2(0.,ly))*vec2(1.,1.25))));}
    else if(ct<2.5){float cw=i==0?1.7:1.05,k=floor(q.x/cw+r1);vec2 g=vec2((fract(q.x/cw+r1)-.5)*cw,q.y-(i==0?0.:.22));
      if(i==0){float n=floor(g.x/.05);float a=bx(g,vec2(0.,1.02),vec2(.6,.34),el);o=vec4(mix(goods(floor(n/4.)+k*7.+s,.45)*(.6+.5*H1(n)),vec3(.2),smoothstep(.02,.09,el)),a);o=mix(o,vec4(.12,.12,.12,1.),max(bx(g,vec2(0.,1.38),vec2(.66,.012),el),max(bx(g,vec2(.64,.7),vec2(.012,.7),el),bx(g,vec2(-.64,.7),vec2(.012,.7),el))));}
      else if(H1(k+s)>.22){vec3 sk=mix(vec3(.62,.58,.53),vec3(.10),step(.6,r2)),c1=goods(k*3.+s,.45),c2=goods(k*5.+s+2.,.3)*.6;float dr=step(.55,H1(k*9.+s));
        o=mix(o,vec4(sk,1.),max(cap(g,vec2(-.085,.06),vec2(-.075,.5),.05,el),cap(g,vec2(.085,.06),vec2(.075,.5),.05,el)));
        float lg=dr>.5?bx(g,vec2(0.,.78),vec2(.17+.10*(1.-smoothstep(.45,1.1,g.y)),.33),el):max(cap(g,vec2(-.09,.12),vec2(-.075,.86),.075,el),cap(g,vec2(.09,.12),vec2(.075,.86),.075,el));o=mix(o,vec4(dr>.5?c1:c2,1.),lg);
        o=mix(o,vec4(c1*.92,1.),max(cap(g,vec2(-.23,1.36),vec2(-.29,.92),.045,el),cap(g,vec2(.23,1.36),vec2(.29,.92),.045,el)));o=mix(o,vec4(c1,1.),max(cap(g,vec2(-.10,1.33),vec2(-.06,1.),.115,el),cap(g,vec2(.10,1.33),vec2(.06,1.),.115,el)));
        o=mix(o,vec4(sk,1.),max(cap(g,vec2(0.,1.42),vec2(0.,1.56),.042,el),1.-smoothstep(-el,el,length((g-vec2(0.,1.66))*vec2(1.2,1.))-.105)));}
      if(i==1)o=mix(o,vec4(.44,.42,.39,1.),step(q.y,.22));}
    else if(ct<3.5){if(i==0){float a=bx(q,vec2(w*.5,.53),vec2(w*.32,.53),el);o=vec4(mix(tint*.7+.06,vec3(.55,.54,.52),step(1.,q.y)),a);float x=abs(q.x-w*.5)-w*.16;o=mix(o,vec4(.04,.045,.05,1.),bx(vec2(x,q.y),vec2(0.,1.24),vec2(.24,.15),el)*step(1.,w*.3));}}
    float sh=1./(1.+z*z*.012);c=mix(c,o.rgb*sh,o.a);}
  return c*mix(vec3(1.),lamp,.55);}`;

export function storeMaterial(atlas, cols, rows) {
  const m = new THREE.MeshStandardMaterial({ roughness: .5 });
  m.onBeforeCompile = s => {
    glowU(s); s.uniforms.tAtlas = { value: atlas }; s.uniforms.night = U.night; s.uniforms.tLogo = LOGO.sheet; s.uniforms.logoS = LOGO.size;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iA;attribute vec3 iC;varying vec3 vP;varying vec4 vA;varying vec3 vC;varying vec3 vWp;varying float vF;varying vec3 vL;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=iA;vC=iC;vP=vec3((position.x+.5)*iA.y,position.y,position.z);vF=step(.5,normal.z);vWp=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;{vec3 e=vWp-cameraPosition;mat3 q=mat3(instanceMatrix);vL=vec3(dot(e,normalize(q[0])),e.y,dot(e,normalize(q[2])));}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;varying vec4 vA;varying vec3 vC;varying vec3 vWp;varying float vF;varying vec3 vL;uniform sampler2D tAtlas;uniform float night;vec3 sE=vec3(0.);float sR=.55;
${NOISE}${GLOW}${LOGOF}${SHOP}

      float br(float p,float a,float b,float w){return smoothstep(a-w,a+w,p)-smoothstep(b-w,b+w,p);}`)
      .replace('#include <color_fragment>', `
        float w=vA.y,slot=floor(vA.x+.5),kind=vA.z,sq=floor(vA.w*256.+.5),ct=floor(sq/256.),sd=sq/256.-ct;vec2 f=max(fwidth(vP.xy),vec2(1e-4));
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
          c=frame;sR=mix(.5,.07,g);if(kind<.2&&g*vF>0.){vec3 inn=shopIn(vP.xy,normalize(vL),w,ct,sd,vC,max(f.x,f.y));float fr=1.-.6*pow(1.-abs(normalize(vL).z),3.);c=mix(frame,vec3(.012,.014,.015),g);sE+=inn*g*fr*(.17+.36*night);}
          if(kind>.2){float pp=step(.03,abs(fract(vP.x*.78+sd)-.5)*2.)*(.86+.14*dep);c=mix(frame,mix(vec3(.46,.36,.25),vec3(.62,.61,.58),step(.5,sd))*pp,g*vF);sR=mix(.5,.85,g);} // empty shop: paper over the glass
        } else if(vP.y<ty){
          c=vC;float e=br(vP.y,by+.04,ty-.04,f.y)*br(vP.x,.04,w-.04,f.x);c=mix(vC*.6,vC,e);
          if(slot<-50.&&vF>.5){ // a chain's own sign, 3.2 m wide where the shop front allows it
            float id=-slot-100.;vec2 o=vec2(mod(id,10.)*408.,floor(id/10.)*102.),d=vec2(408.,102.);float W=min(3.35,w-.16),H=W*.25;vec2 q=vec2((vP.x-w*.5)/W+.5,(vP.y-(by+ty)*.5)/H+.5);
            c=cellAt(o,d,clamp(q,0.,1.),max(f.x/W*408.,f.y/H*102.));vec2 k=step(vec2(0.),q)*step(q,vec2(1.));if(k.x*k.y<.5)c=cellAt(o,d,vec2(.0),1.);c*=.93;sE+=c*night*.5;
          }
          if(slot>=0.&&vF>.5){
            vec2 q=vec2((vP.x-.12)/(w-.24),(vP.y-by-.06)/(ty-by-.12));
            if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){float cc=mod(slot,${cols}.),rr=floor(slot/${cols}.);
              float asp=(w-.24)/(ty-by-.12),cell=8.;vec2 t=q;t.x=(q.x-.5)*asp/cell+.5;
              if(t.x>.004&&t.x<.996){float a=textureLod(tAtlas,vec2((cc+t.x)/${cols}.,1.-(rr+1.-t.y)/${rows}.),clamp(log2(max(fwidth(t.x)*512.,1e-3)),0.,4.)).r;
                vec3 tx=dot(vC,vec3(.35,.5,.15))>.42?vec3(.05,.05,.06):vec3(.97,.96,.92);c=mix(c,tx,a);sE+=(tx*.7-vC*.34)*a*night;}
              }
          }
          sE+=vC*night*(slot<-50.?.12:.34);
        } else c=vC*.55;
        diffuseColor.rgb=c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=sR;')
      .replace('#include <emissivemap_fragment>', '{vec3 gn=normalize(cross(dFdx(vWp),dFdy(vWp)));totalEmissiveRadiance+=sE+diffuseColor.rgb*(glowAt(vWp,gn,.03)*.8+vec3(1.,.74,.46)*night*.16);}');
  };
  m.customProgramCacheKey = () => 'store';
  return m;
}

// Hanging signs of the big chains, square or round, lit from inside after dark.
export function bladeMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: .45 });
  m.onBeforeCompile = s => {
    glowU(s); s.uniforms.night = U.night; s.uniforms.tLogo = LOGO.sheet; s.uniforms.logoS = LOGO.size;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float iB;attribute float aS;varying vec3 vQ;varying float vB;varying vec3 vWp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=iB;vQ=vec3(.5-position.z*sign(normal.x),position.y+.5,aS*step(.5,abs(normal.x)));vWp=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vQ;varying float vB;varying vec3 vWp;uniform float night;vec3 sE=vec3(0.);${LOGOF}\n${GLOW}`)
      .replace('#include <color_fragment>', `vec3 c=vec3(.07,.075,.08);if(vQ.z>.5){float id=floor(vB+.5);vec2 q=vQ.xy,f=fwidth(q);c=cellAt(vec2(mod(id,25.)*160.,logoS.z+floor(id/25.)*160.),vec2(160.),q,max(f.x,f.y)*160.)*.93;sE+=c*night*.75;}diffuseColor.rgb=c;`)
      .replace('#include <emissivemap_fragment>', '{vec3 gn=normalize(cross(dFdx(vWp),dFdy(vWp)));totalEmissiveRadiance+=sE+diffuseColor.rgb*(glowAt(vWp,gn,.03)*.8+vec3(1.,.74,.46)*night*.16);}');
  };
  m.customProgramCacheKey = () => 'blade';
  return m;
}

// Theater marquee: lit panel with the house name, blade sign above, chasing bulbs on every edge.
export function marqueeMaterial(atlas, cols, rows) {
  return new THREE.ShaderMaterial({ uniforms: { tAtlas: { value: atlas }, time: U.time, night: U.night }, vertexShader: `attribute vec4 iA;attribute vec3 iC;attribute vec2 aS;varying vec2 q;varying vec2 vS;varying vec3 vN;flat varying vec4 vA;flat varying vec3 vC;
    void main(){vA=iA;vC=iC;vN=normal;float w=iA.y;vec3 p=position;p.x=aS.x>.5?p.x+w*.5-.5:p.x*w;vS=aS.x>.5?vec2(1.7,8.):vec2(abs(normal.x)>.5?3.:w,abs(normal.y)>.5?3.:1.7);q=uv;if(aS.x>.5&&abs(normal.x)>.5)vS.x=1.7;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(p,1.);if(aS.x>.5)vS.y=-vS.y;}`,
    fragmentShader: `varying vec2 q;varying vec2 vS;varying vec3 vN;flat varying vec4 vA;flat varying vec3 vC;uniform sampler2D tAtlas;uniform float time,night;
    float tx(vec2 p,float asp){float k=min(1.,asp/max(vA.z*8.4,.1));vec2 t=vec2((p.x-.5)*asp/8./k+.5,(p.y-.5)/k+.5);p=t;if(vA.x<0.||t.x<.004||t.x>.996||p.y<0.||p.y>1.)return 0.;float cc=mod(vA.x,${cols}.),rr=floor(vA.x/${cols}.);return textureLod(tAtlas,vec2((cc+t.x)/${cols}.,1.-(rr+1.-t.y)/${rows}.),clamp(log2(max(max(fwidth(t.x)*512.,fwidth(t.y)*64.),1e-3)),0.,4.)).r;}
    void main(){bool blade=vS.y<0.;vec2 S=abs(vS),m=q*S;vec3 c;float lit=.42+.75*night;
      vec2 e=min(m,S-m);float d=min(e.x,e.y);
      if(abs(vN.y)>.5&&!blade){if(vN.y>0.){c=vec3(.03);}else{vec2 g=fract(m/.38)-.5;float f=.5+.5*sin(time*5.+floor(m.x/.38)*.7);float a=smoothstep(.75,.35,fwidth(m.x)/.38);c=vec3(.35,.24,.11)*lit+vec3(1.,.80,.45)*mix(.45,smoothstep(.3,.12,length(g))*(.7+.5*f)*1.8,a)*lit;}}
      else{
        vec3 base=blade?mix(vC,vec3(.55,.03,.04),.5):vec3(1.,.95,.84);c=base*(blade?.55:1.)*lit;
        float a=blade?tx(vec2((q.y-.06)/.88,1.-(q.x-.16)/.68),(S.y*.88)/(S.x*.68)):tx(vec2(q.x,(q.y-.2)/.6),S.x/(S.y*.6));
        c=mix(c,blade?vec3(1.,.93,.72)*1.5*lit:vec3(.05,.02,.02),a);
        float al=e.x<e.y?m.y:m.x,k=.24;float bi=floor(al/k);vec2 o=vec2(fract(al/k)-.5,(d-.12)/k);float on=step(.34,fract((bi-floor(time*9.))/3.+.01));
        float near=smoothstep(.8,.35,fwidth(al)/k);float bulb=mix(.55,smoothstep(.42,.18,length(o))*(.25+1.1*on),near);
        if(d<.24)c=mix(vec3(.30,.05,.04)*lit,vec3(1.,.82,.45)*1.7*lit,bulb);
      }
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }` });
}

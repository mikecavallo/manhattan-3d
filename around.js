// The world around the island: aerial photos of New Jersey, Brooklyn, Queens and the Bronx under and beyond the modeled ring (tools/surround.py).
import * as THREE from './lib/three.module.js';
import { U } from './materials.js';
const NEAR = [-9216, -13312, 9728, 14336], FAR = [-45000, -45000, 45000, 45000], TS = 512, I0 = -24, J0 = -32, CN = 64;
const blank = () => { const t = new THREE.DataTexture(new Uint8Array([120, 116, 108, 255]), 1, 1); t.needsUpdate = true; return t; };
const box = b => new THREE.Vector4(b[0], b[3], b[2] - b[0], b[3] - b[1]);
export const AR = { arN: { value: blank() }, arF: { value: blank() }, arNb: { value: box(NEAR) }, arFb: { value: box(FAR) }, arOn: { value: 0 } };
const H = 'float ah(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}';
// lights of a city seen from far off: one lamp or window in most 24 m cells, in larger cells farther out, each about a pixel wide, so the far boroughs stay points of light
export const AROUND = `uniform sampler2D arN,arF;uniform vec4 arNb,arFb;uniform float arOn;${H}
  vec4 around(vec2 q,float b){vec2 n=vec2(q.x-arNb.x,q.y+arNb.y)/arNb.zw,f=vec2(q.x-arFb.x,q.y+arFb.y)/arFb.zw;vec2 e=min(n,1.-n)*arNb.zw;float k=smoothstep(0.,900.,min(e.x,e.y));return mix(texture2D(arF,f,b),texture2D(arN,clamp(n,.0005,.9995),b),k);}
  vec3 lamps(vec2 q,vec3 c){float l=dot(c,vec3(.3,.6,.1)),town=smoothstep(.05,.16,l)*(1.-smoothstep(.0,.05,c.g-c.r*1.05));
    vec2 dx=dFdx(q),dy=dFdy(q);float det=dx.x*dy.y-dx.y*dy.x,A=max(max(length(dx),length(dy)),.001),B=max(abs(det)/A,.001);det=det<0.?min(det,-1e-5):max(det,1e-5);
    float S=24.*exp2(max(0.,ceil(log2(sqrt(A*B)*2.4/24.))));vec2 g=q/S,i=floor(g);float r=ah(i),r2=ah(i+17.3);
    vec2 f=(fract(g)-.5-(vec2(ah(i+3.1),ah(i+7.7))-.5)*.7)*S,px=vec2(dy.y*f.x-dy.x*f.y,dx.x*f.y-dx.y*f.x)/det;                       // from the lamp, in metres and in pixels
    float d=min(length(f)/1.6,length(px)/1.05),p=smoothstep(1.,.25,d)*step(.22,r)*(.20+1.5*r2*r2*r2);
    return (mix(vec3(1.,.70,.40),vec3(.92,.94,1.),step(.62,r))*p+vec3(1.,.74,.46)*.035)*(.12+.88*town);}`;
export function outerMaterial() { // plain massing across the rivers, colored from the photo, with windows
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .9 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, AR, { night: U.night, snow: U.snow });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp,vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;vWn=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp,vWn;uniform float night,snow;float oGl=0.;vec3 oEm=vec3(0.);${AROUND}`)
      .replace('#include <color_fragment>', `float rn=clamp((vColor.r*255.-150.)/63.,0.,1.);vec3 n=normalize(vWn),c;
        if(n.y>.5){c=arOn>.5?around(vWp.xz,0.).rgb:vec3(.45,.42,.38);c=mix(c,vec3(dot(c,vec3(.33))),.2)*1.15;c=mix(c,vec3(.78,.81,.86),snow*.8);}
        else{vec3 a=arOn>.5?around(vWp.xz-n.xz*6.,2.5).rgb:vec3(.45,.42,.38);float l=clamp(dot(a,vec3(.33))*1.1,.08,.42);
          vec3 k=rn<.34?vec3(1.12,.86,.74):rn<.62?vec3(1.10,.99,.86):rn<.84?vec3(1.,.99,.96):vec3(.80,.95,1.08);c=k*mix(l,.24,.45)*(.82+.36*fract(rn*7.3));
          vec2 g=vec2(dot(vWp.xz,vec2(-n.z,n.x))/2.9,vWp.y/3.35),i=floor(g),f=fract(g);vec2 fw=fwidth(g);float av=smoothstep(.25,.8,max(fw.x,fw.y));
          vec2 e=max(fw*.6,vec2(.02));float w=smoothstep(.22-e.x,.22+e.x,f.x)*(1.-smoothstep(.78-e.x,.78+e.x,f.x))*smoothstep(.28-e.y,.28+e.y,f.y)*(1.-smoothstep(.80-e.y,.80+e.y,f.y));w=mix(w,.29,av);
          float gl=rn>=.84?.8:.62;c=mix(c,vec3(.07,.085,.10),w*gl);oGl=w;float h=ah(i+floor(rn*97.));float on=mix(step(.62,h),.38,av);oEm=mix(vec3(1.,.66,.34),vec3(1.,.9,.74),fract(h*13.))*w*on*night*(.55+.7*fract(h*57.));}
        diffuseColor.rgb=c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.92,.22,oGl);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=oEm+diffuseColor.rgb*night*vec3(.05,.042,.04);');
  };
  m.customProgramCacheKey = () => 'outer'; return m;
}
export function makeAround(scene, touch, maxT) {
  const cov = new Uint8Array(CN * CN), ct = new THREE.DataTexture(cov, CN, CN, THREE.RedFormat); ct.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ roughness: .95, envMapIntensity: .8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }); m.depthWrite = false;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, AR, { night: U.night, snow: U.snow, season: U.season, cov: { value: ct } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp;uniform float night,snow,season;uniform sampler2D cov;${AROUND}`)
      .replace('#include <map_fragment>', `if(texture2D(cov,(vec2(vWp.x,-vWp.z)/${TS}.-vec2(${I0},${J0}))/${CN}.).r>.5)discard;vec4 ph=around(vWp.xz,0.);if(ph.a<.5)discard;vec3 pc=ph.rgb;
        float gn=smoothstep(.0,.05,pc.g-pc.r*1.02);if(season>2.5)pc=mix(pc,vec3(.17,.145,.10)*(.6+dot(pc,vec3(3.))),gn*.8);else if(season>1.5)pc=mix(pc,vec3(.30,.17,.05)*(.5+dot(pc,vec3(3.5))),gn*.6);
        pc=mix(pc,vec3(.74,.77,.82),snow*.62);diffuseColor.rgb=pc;`)
      .replace('#include <emissivemap_fragment>', 'if(night>0.)totalEmissiveRadiance+=lamps(vWp.xz,ph.rgb)*night*1.1+diffuseColor.rgb*night*vec3(.10,.075,.05);');
  };
  const p = new THREE.Mesh(new THREE.PlaneGeometry(89000, 89000).rotateX(-Math.PI / 2), m); p.position.y = 1.2; p.renderOrder = -4; p.receiveShadow = false; p.visible = false; scene.add(p);
  const A = { mesh: p, cover: (i, j) => { const a = i - I0, b = j - J0; if (a >= 0 && b >= 0 && a < CN && b < CN) { cov[b * CN + a] = 255; ct.needsUpdate = true; } } };
  const load = async n => { const r = await fetch(`data/around/${n}${touch || maxT < 4608 ? '-s' : ''}.webp`); if (!r.ok) throw new Error('photo ' + r.status); const t = new THREE.Texture(await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = touch ? 4 : 16; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; t.onUpdate = () => { t.image.close && t.image.close(); t.onUpdate = null; }; return t; };
  A.load = async () => { const [f, n] = await Promise.all([load('far'), load('near')]); AR.arF.value = f; AR.arN.value = n; AR.arOn.value = 1; p.visible = true; };
  return A;
}

// The picture after the 3D scene is drawn: shading in corners and under things, haze that glows toward the sun,
// light spilling from bright signs, wet-street reflections, film-like colour. One HDR target, a few cheap passes.
import * as THREE from './lib/three.module.js';
import { U } from './materials.js';

const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));

const DEPTH = `uniform highp sampler2D tD;uniform vec2 px,nf;uniform vec4 pr;
float vz(vec2 q){float d=texture2D(tD,q).x;return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}
vec3 vp(vec2 q){float z=vz(q);return vec3((q*2.-1.)*pr.xy*z,-z);}`;

export function makePost(renderer, touch) {
  const cam = new THREE.Camera(), scene = new THREE.Scene(), quad = new THREE.Mesh(tri); quad.frustumCulled = false; scene.add(quad);
  const blackT = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1), whiteT = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blackT.needsUpdate = whiteT.needsUpdate = true;
  const mat = (fs, u, defs) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 u;\n' + fs, uniforms: u, defines: defs || {}, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending });
  const D = { tD: { value: null }, px: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2() }, pr: { value: new THREE.Vector4() } }; // shared: depth, texel size, near/far, view-ray scale
  const P = { quality: 2, wet: 0, water: 1, msaa: 4, ao: 1, bloom: 1, on: true };

  // ambient occlusion, half size. The radius grows with distance, so it works from a sidewalk and from a plane.
  const aoM = mat(`${DEPTH}uniform float far;
    void main(){float d=texture2D(tD,u).x;if(d>=.999999){gl_FragColor=vec4(1.);return;}
      vec3 p=vp(u),a=vp(u+vec2(px.x,0.))-p,b=p-vp(u-vec2(px.x,0.)),c=vp(u+vec2(0.,px.y))-p,e=p-vp(u-vec2(0.,px.y));
      vec3 dx=abs(a.z)<abs(b.z)?a:b,dy=abs(c.z)<abs(e.z)?c:e,n=normalize(cross(dx,dy));
      float z=-p.z,R=clamp(z*.055,.55,42.),sr=R/(z*pr.y*2.);float ph=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,s=0.;
      for(int i=0;i<TAPS;i++){float k=(float(i)+.5)/float(TAPS),r=k*sr;float an=ph+float(i)*2.39996;vec2 o=vec2(cos(an)*pr.y/pr.x,sin(an))*r;vec3 v=vp(u+o)-p;float vv=dot(v,v),vn=dot(v,n)-.0022*z-.012;float f=max(1.-vv/(R*R),0.);s+=f*max(vn,0.)/(sqrt(vv)+.02*R);}
      float ao=1.-clamp(s*2.35/float(TAPS),0.,1.);gl_FragColor=vec4(ao,min(z/far,1.),0.,1.);}`, { ...D, far: { value: 4000 } }, { TAPS: touch ? 7 : 13 });
  const blurM = mat(`uniform sampler2D t;uniform vec2 dir;
    void main(){vec2 c=texture2D(t,u).xy;float w=1.,s=c.x;for(int i=-3;i<=3;i++){if(i==0)continue;vec2 q=texture2D(t,u+dir*float(i)).xy;float k=exp(-abs(q.y-c.y)/(c.y*.035+.0004))*(1.-abs(float(i))*.2);s+=q.x*k;w+=k;}gl_FragColor=vec4(s/w,c.y,0.,1.);}`, { t: { value: null }, dir: { value: new THREE.Vector2() } });

  // light spill from bright things
  const downM = mat(`uniform sampler2D t;uniform vec2 px;uniform float th,ex;
    vec3 g(vec2 o){vec3 c=min(texture2D(t,u+o*px).rgb,vec3(24.));if(th>0.){c*=ex;float l=max(c.r,max(c.g,c.b));c*=max(l-th,0.)/max(l,1e-4);c/=1.+l*.08;}return c;}
    void main(){vec3 c=g(vec2(0.))*4.+g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.));c+=2.*(g(vec2(0.,-1.9))+g(vec2(0.,1.9))+g(vec2(-1.9,0.))+g(vec2(1.9,0.)));gl_FragColor=vec4(c/16.,1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 }, ex: { value: 1 } });
  const upM = mat(`uniform sampler2D t,b;uniform vec2 px;uniform float k;
    vec3 g(vec2 o){return texture2D(t,u+o*px).rgb;}
    void main(){vec3 c=g(vec2(0.))*4.+2.*(g(vec2(1.,0.))+g(vec2(-1.,0.))+g(vec2(0.,1.))+g(vec2(0.,-1.)))+g(vec2(1.,1.))+g(vec2(-1.,1.))+g(vec2(1.,-1.))+g(vec2(-1.,-1.));gl_FragColor=vec4(c/16.*k+texture2D(b,u).rgb,1.);}`, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } });

  // wet streets: march the mirrored ray through the depth picture. The ground writes how wet it is into alpha.
  const ssrM = mat(`${DEPTH}uniform sampler2D tC;uniform mat4 vm;uniform float time,night;uniform vec3 hz;
    void main(){float w=1.-texture2D(tC,u).a;float d=texture2D(tD,u).x;if(w<.02||d>=.999999){gl_FragColor=vec4(0.);return;}bool wat=w>1.02;if(wat)w=clamp((w-1.)*1.05,0.,1.);
      vec3 p=vp(u),v=normalize(p);float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));float L=length(p);vec2 rp=wat?(vec2(j,fract(j*37.7+.31*gl_FragCoord.y))-.5)*vec2(.030,.10):vec2(0.);vec3 up=normalize((vm*vec4(0.,1.,0.,0.)).xyz);if(wat)up=normalize(up+vec3(rp.x,0.,rp.y));vec3 r=reflect(v,up);float fr=wat?.03+.97*pow(1.-max(dot(-v,up),0.),4.6):.06+.94*pow(1.-max(dot(-v,up),0.),4.);
      float t=(.12+.25*j)*(wat?max(1.,L*.022):1.),gr=wat?1.26:1.2;vec3 c=hz;float hit=0.;vec2 q=u;
      for(int i=0;i<STEPS;i++){vec3 s=p+r*t;if(s.z>-.1)break;q=vec2(s.x/(-s.z*pr.x),s.y/(-s.z*pr.y))*.5+.5;if(q.x<=0.||q.x>=1.||q.y<=0.||q.y>=1.)break;float z=vz(q),dz=-s.z-z;if(dz>0.&&dz<t*(wat?.5:.22)+.6){hit=1.;break;}t*=gr;t+=.05;}
      if(wat){if(hit<.5){gl_FragColor=vec4(0.);return;}vec2 e=smoothstep(vec2(0.),vec2(.07),min(q,1.-q));c=texture2D(tC,clamp(q,.002,.998)).rgb;w*=e.x*max(e.y,.2);fr=min(fr,.92);}
      else if(q.y>=1.||hit>.5||t>40.){vec2 e=smoothstep(vec2(0.),vec2(.08),min(q,1.-q));if(hit>.5)c=mix(hz,texture2D(tC,clamp(q,.002,.998)).rgb,e.x*max(e.y,.35));}
      gl_FragColor=vec4(min(c,vec3(12.))*fr*w*(wat?1.+1.2*night:1.),fr*w);}`, { ...D, tC: { value: null }, vm: { value: new THREE.Matrix4() }, time: U.time, night: U.night, hz: U.horizon }, { STEPS: 26 });
  const ssrB = mat(`uniform sampler2D t;uniform vec2 px;void main(){vec4 s=vec4(0.);float w=0.;for(int i=-4;i<=4;i++){float k=1.-abs(float(i))*.19;s+=texture2D(t,u+vec2(0.,float(i)*px.y*1.7))*k;s+=texture2D(t,u+vec2(float(i)*px.x*.6,0.))*k*.5;w+=k*1.5;}gl_FragColor=s/w;}`, { t: { value: null }, px: { value: new THREE.Vector2() } });

  const outM = mat(`${DEPTH}uniform sampler2D tC,tA,tB,tS;uniform float ex,bk,aoK,dens,grain,time,night,wetK,sharp,low;uniform vec3 fogC,sunC,sunV,upV,dusk;uniform vec2 fogH;
    vec3 aces(vec3 c){c*=ex/.6;const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=A*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(B*c,0.,1.);}
    void main(){vec4 src=texture2D(tC,u);vec3 c=src.rgb;float d=texture2D(tD,u).x;
      if(sharp>0.){vec3 n=texture2D(tC,u+vec2(0.,px.y)).rgb,s=texture2D(tC,u-vec2(0.,px.y)).rgb,e=texture2D(tC,u+vec2(px.x,0.)).rgb,w=texture2D(tC,u-vec2(px.x,0.)).rgb;vec3 mn=min(c,min(min(n,s),min(e,w))),mx=max(c,max(max(n,s),max(e,w)));c=clamp(c+(c*4.-n-s-e-w)*sharp,mn,mx);}
      if(d<.999999){vec3 p=vp(u);float z=length(p);
        float ao=mix(1.,texture2D(tA,u).x,aoK);float l=dot(c,vec3(.3,.6,.1))*ex;ao=mix(ao,1.,smoothstep(.9,2.6,l));c*=mix(vec3(ao),vec3(pow(ao,.82),pow(ao,.94),ao),.6);
        if(wetK>0.){vec4 r=texture2D(tS,u);c=c*(1.-r.a)+r.rgb;}
        vec3 v=p/z;float f=1.-exp(-dens*dens*z*z);float g=max(dot(v,sunV),0.);float a3=.5+.5*dot(v,sunV);vec3 fc=fogC+dusk*(pow(a3,5.)*.95+a3*a3*.12+.05)+sunC*(pow(g,6.)*.12+pow(g,40.)*.16);c=mix(c,fc,f);}
      c+=texture2D(tB,u).rgb*bk/ex;
      c=aces(c);
      {float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),rg=mx-mn+1e-4,dy=1.-night,w=c.g>=mx?smoothstep(0.,.35,(c.g-c.r)/rg):c.r>=mx?1.-smoothstep(.2,.5,(c.g-c.b)/rg):.4;c=mix(vec3(dot(c,vec3(.30,.59,.11))),c,1.-dy*w*.27*smoothstep(.36,.86,rg/(mx+.04)));c=mix(c,sqrt(max(c,0.)),.05*dy);} // daylight film grade: brick reds and leaf greens calm down, oranges and signs keep their color, shadows stay open
      c=pow(c,vec3(1./2.2));                                            // grade in display space
      float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.05);c=mix(c,c*c*(3.-2.*c),.24*(1.-low));c+=vec3(-.006,.0,.010)*(1.-l)*(1.-l);c+=vec3(.010,.004,-.010)*l*l;
      vec2 q=u-.5;c*=1.-dot(q,q)*.28;c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5453)-.5)*grain;
      gl_FragColor=vec4(clamp(c,0.,1.),1.);}`, { ...D, tC: { value: null }, tA: { value: null }, tB: { value: null }, tS: { value: null }, ex: { value: 1 }, bk: { value: .1 }, aoK: { value: 1 }, dens: { value: 0 }, grain: { value: .012 }, time: U.time, night: U.night, wetK: { value: 0 }, sharp: { value: .12 }, low: { value: 0 }, fogC: U.horizon, dusk: U.dusk, sunC: U.sunCol, sunV: { value: new THREE.Vector3() }, upV: { value: new THREE.Vector3() }, fogH: { value: new THREE.Vector2() } });

  let main = null, A = [], B = [], S = [], W = 0, H = 0, sig = '';
  const rt = (w, h, type, fmt) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type, format: fmt || THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  function build(w, h) {
    [main, ...A, ...B, ...S].forEach(t => t && t.dispose()); W = w; H = h; A = []; B = []; S = [];
    main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: touch ? 2 : P.msaa, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); main.depthTexture.format = THREE.DepthFormat;
    if (P.quality > 1 || P.quality && P.ao) A = [rt(w / 2, h / 2, THREE.HalfFloatType), rt(w / 2, h / 2, THREE.HalfFloatType)];
    if (P.bloom) for (let i = 0, a = w / 2, b = h / 2; i < 6 && Math.min(a, b) > 6; i++, a /= 2, b /= 2) B.push([rt(a, b, THREE.HalfFloatType), rt(a, b, THREE.HalfFloatType)]); B = B.flat();
    if (P.wet > 0 || P.water) S = [rt(w / 2, h / 2, THREE.HalfFloatType), rt(w / 2, h / 2, THREE.HalfFloatType)];
  }
  const pass = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(scene, cam); };
  const v2 = new THREE.Vector2(), v3 = new THREE.Vector3();

  P.render = (world, camera, o) => {
    renderer.getDrawingBufferSize(v2); const s = [v2.x, v2.y, P.quality, P.ao, P.bloom, P.wet > 0 || P.water, P.msaa].join(); if (s !== sig) { sig = s; build(v2.x, v2.y); }
    const oldT = renderer.toneMapping, ac = renderer.autoClear;
    renderer.setRenderTarget(main); renderer.toneMapping = THREE.NoToneMapping; renderer.render(world, camera);
    renderer.autoClear = false; const sh = renderer.shadowMap.autoUpdate, nu = renderer.shadowMap.needsUpdate; renderer.shadowMap.autoUpdate = false;
    D.tD.value = main.depthTexture; D.px.value.set(1 / W, 1 / H); D.nf.value.set(camera.near, camera.far); const th = Math.tan(camera.fov * Math.PI / 360) / (camera.zoom || 1); D.pr.value.set(th * camera.aspect, th, 0, 0);
    if (A.length) { aoM.uniforms.far.value = Math.min(camera.far, 6000); pass(aoM, A[0]); blurM.uniforms.t.value = A[0].texture; blurM.uniforms.dir.value.set(2 / W, 0); pass(blurM, A[1]); blurM.uniforms.t.value = A[1].texture; blurM.uniforms.dir.value.set(0, 2 / H); pass(blurM, A[0]); }
    const ex = renderer.toneMappingExposure;
    if (B.length) {
      const n = B.length / 2; let src = main.texture, w = W, h = H;
      for (let i = 0; i < n; i++) { const t = B[i * 2]; downM.uniforms.t.value = src; downM.uniforms.px.value.set(1 / w, 1 / h); downM.uniforms.th.value = i ? 0 : .95; downM.uniforms.ex.value = ex; pass(downM, t); src = t.texture; w = t.width; h = t.height; }
      for (let i = n - 2; i >= 0; i--) { const t = B[i * 2 + 1]; upM.uniforms.t.value = src; upM.uniforms.b.value = B[i * 2].texture; upM.uniforms.px.value.set(1 / w, 1 / h); upM.uniforms.k.value = .82; pass(upM, t); src = t.texture; w = t.width; h = t.height; }
      outM.uniforms.tB.value = src;
    } else outM.uniforms.tB.value = blackT;
    if (S.length) { ssrM.uniforms.tC.value = main.texture; ssrM.uniforms.vm.value.copy(camera.matrixWorldInverse); pass(ssrM, S[0]); ssrB.uniforms.t.value = S[0].texture; ssrB.uniforms.px.value.set(2 / W, 2 / H); pass(ssrB, S[1]); outM.uniforms.tS.value = S[1].texture; } else outM.uniforms.tS.value = blackT;
    const u = outM.uniforms; u.tC.value = main.texture; u.tA.value = A.length ? A[0].texture : whiteT; u.ex.value = ex; u.aoK.value = A.length ? 1 : 0; u.wetK.value = S.length ? 1 : 0; u.dens.value = o.dens; u.bk.value = B.length ? o.bloom : 0; u.low.value = o.low || 0;
    u.sunV.value.copy(U.sunDir.value).transformDirection(camera.matrixWorldInverse); if (U.night.value > .9) u.sunV.value.set(0, -1, 0);
    pass(outM, null); renderer.toneMapping = oldT; renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sh; renderer.shadowMap.needsUpdate = nu && false;
  };
  P.dispose = () => { [main, ...A, ...B, ...S].forEach(t => t && t.dispose()); main = null; A = []; B = []; S = []; sig = ''; };
  return P;
}

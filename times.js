// Times Square: LED screens on the surveyed walls, an ad reel, news zippers and the light they throw.
// The brands are invented. Screen positions come from tools/times_square.py.
import * as THREE from './lib/three.module.js';
import { U, NOISE } from './materials.js';

const SANS = '400 {}px AdBlack,"Arial Black",Arial,sans-serif', COND = '400 {}px AdCond,Impact,sans-serif', SERIF = '400 {}px AdSerif,Didot,Georgia,serif', BOLD = '800 {}px "Helvetica Neue",Helvetica,Arial,sans-serif';
const fonts = () => Promise.all([['AdBlack', 'archivo-black'], ['AdCond', 'anton'], ['AdSerif', 'playfair']].map(([n, f]) => new FontFace(n, `url(${new URL(`./lib/fonts/${f}.woff2`, import.meta.url)})`).load().then(x => document.fonts.add(x)).catch(() => 0)));
// photo id, focus x/y, motion, headline font, headline, brand, line, text color, accent
const ADS = [
  [63, .52, .5, 1, SANS, ['WAKE', 'UP RED'], 'Rowhouse Coffee', 'Open till 2 am', '#fff', '#ffcf9e'],
  [1069, .5, .55, 2, BOLD, ['See every', 'color.'], 'LUMORA', 'The 8K wall', '#fff', '#ff9a2e'],
  [828, .62, .6, 5, SANS, ['HAPPY', 'NEW YEAR', '2027'], 'Times Square', 'December 31', '#ffe9a8', '#ffd24a'],
  [21, .55, .45, 1, SERIF, ['Walk in', 'like you', 'own it'], 'MARLOWE & FINCH', 'Madison Avenue', '#fff', '#ffffff'],
  [1080, .4, .5, 1, SANS, ['NOTHING', 'BUT FRUIT'], 'PULPWORKS', 'Cold pressed today', '#fff', '#ffe14d'],
  [593, .52, .6, 3, COND, ['THE LAST', 'TIGER'], 'Only in theaters', 'January 15', '#ffb347', '#ffffff'],
  [645, .5, .5, 2, BOLD, ['Leave', 'the coat.'], 'Skylark Air', 'Sunshine, nonstop', '#fff', '#ff5f8f'],
  [953, .55, .6, 3, COND, ['NO OFF', 'SWITCH'], 'VOLTRA ENERGY', 'Zero sugar', '#fff', '#ffd000'],
  [158, .5, .6, 4, COND, ['3 NIGHTS', '40 BANDS'], 'SOUNDCHECK FEST', 'Tickets on sale now', '#fff', '#5fd0ff'],
  [846, .5, .5, 2, SERIF, ['Salt', 'No. 4'], 'EAU DE MER', 'The new fragrance', '#fff', '#c8fff2'],
  [1074, .52, .6, 1, SANS, ['QUEEN', 'OF THE', 'PLAINS'], 'VANTAGE+', 'New series Sunday', '#fff', '#ffb95e'],
  [824, .65, .5, 1, SANS, ['GO ON.', 'GET', 'TROPICAL'], 'Sunny Fizz', 'Ice cold', '#fff', '#ffe600'],
  [903, .48, .5, 5, SERIF, ['Every', 'last star'], 'A film for the big screen', 'This winter', '#fff', '#ffc8ff'],
  [352, .5, .5, 4, COND, ['0 TO', 'GONE'], 'ARDEN ELECTRIC', '300 miles a charge', '#fff', '#ff5a3c'],
  [56, .5, .5, 5, SANS, ['HOLIDAY', 'SALE', '50% OFF'], "HALLORAN'S", 'Open late', '#fff', '#ff3f5e'],
  [881, .48, .45, 2, BOLD, ['Hear', 'nothing.'], 'HUSH AUDIO', 'Noise ends here', '#fff', '#8ff0ff'],
  [995, .5, .5, 3, COND, ['EAT YOUR', 'GREENS'], 'Leaf & Stack', '46th and Broadway', '#fff', '#b8ff5a'],
  [818, .5, .6, 1, BOLD, ['Hello,', 'New York.'], 'You made it.', 'Look up', '#fff', '#ffe08a'],
  [401, .75, .6, 1, BOLD, ['Aim', 'higher.'], 'Harbor Mutual', 'Since 1871', '#fff', '#ffb02e']
], NA = ADS.length;
const NEWS = [
  'HAPPY NEW YEAR 2027   \u2022   THE BALL DROPS THURSDAY, DECEMBER 31 AT 11:59 PM   \u2022   WELCOME TO TIMES SQUARE   \u2022   N Q R W S 1 2 3 7 A C E TRAINS BELOW   \u2022   CURTAIN AT 8 TONIGHT   \u2022   ',
  'THE CROSSROADS OF THE WORLD   \u2022   45,614 BUILDINGS ON THIS MAP   \u2022   36,739 STOREFRONTS   \u2022   196,000 TREES   \u2022   MANHATTAN, BUILDING BY BUILDING   \u2022   LOOK BOTH WAYS   \u2022   ',
  'LATE SHOWS TONIGHT ON 44TH, 45TH AND 46TH   \u2022   DISCOUNT TICKETS UNDER THE RED STEPS   \u2022   BROADWAY   \u2022   SEVENTH AVENUE   \u2022   STAND CLEAR OF THE CLOSING DOORS   \u2022   ',
  'LIVE FROM TIMES SQUARE   \u2022   ON AIR   \u2022   GOOD EVENING, NEW YORK   \u2022   THE CITY THAT NEVER SLEEPS   \u2022   42ND TO 49TH STREET   \u2022   SMILE, YOU ARE ON THE BIG SCREEN   \u2022   '
];

const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

function sprite(x, X, Y, W, H, lines, font, color, align = 'center') {
  x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip(); x.textBaseline = 'alphabetic'; x.textAlign = align; const pad = W * .05;
  let s = H / lines.length * .98; x.font = font.replace('{}', s); const w = Math.max(...lines.map(l => x.measureText(l).width)); if (w > W - pad * 2) s *= (W - pad * 2) / w;
  x.font = font.replace('{}', s); x.shadowColor = color === '#1c2430' ? 'rgba(255,255,255,.5)' : 'rgba(0,0,0,.55)'; x.shadowBlur = s * .16; x.fillStyle = color;
  const lh = s * .98, y0 = Y + (H - lh * lines.length) / 2 + s * .84; lines.forEach((l, i) => x.fillText(l, align === 'center' ? X + W / 2 : X + pad, y0 + i * lh)); x.restore();
}

async function reel(S) {
  const k = S / 1024, data = new Uint8Array(S * S * 4 * NA), avg = [], exp = [], c = document.createElement('canvas'), m = document.createElement('canvas'); c.width = c.height = S; m.width = 16; m.height = 9;
  const x = c.getContext('2d', { willReadFrequently: true }), y = m.getContext('2d', { willReadFrequently: true });
  await fonts();
  for (let i = 0; i < NA; i++) {
    const a = ADS[i], r = await fetch(`data/ads/${a[0]}.jpg`); if (!r.ok) throw new Error('ad ' + r.status); const im = await createImageBitmap(await r.blob());
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, S, S); x.setTransform(k, 0, 0, k, 0, 0); x.drawImage(im, 0, 0, 1024, 576);
    sprite(x, 0, 576, 640, 448, a[5], a[4], a[8]); sprite(x, 640, 596, 384, 210, a[6].length > 15 ? a[6].split(/ (?=\S+(?: \S+)?$)/) : [a[6]], a[4] === SERIF ? SERIF : BOLD, a[9]);
    x.fillStyle = a[9]; x.beginPath(); x.roundRect(664, 860, 336, 84, 42); x.fill(); const dark = parseInt(a[9].slice(1, 3), 16) * .3 + parseInt(a[9].slice(3, 5), 16) * .6 > 110; x.shadowBlur = 0; x.fillStyle = dark ? '#101114' : '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    let f = 40; x.font = BOLD.replace('{}', f); const w = x.measureText(a[7]).width; if (w > 296) f *= 296 / w; x.font = BOLD.replace('{}', f); x.fillText(a[7], 832, 904);
    y.drawImage(im, 0, 0, 16, 9); const q = y.getImageData(0, 0, 16, 9).data; let R = 0, G = 0, B = 0; for (let n = 0; n < q.length; n += 4) { R += (q[n] / 255) ** 2.2; G += (q[n + 1] / 255) ** 2.2; B += (q[n + 2] / 255) ** 2.2; }
    const l = (R + G + B) / 432, ex = Math.min(1.25, .30 / l), sat = v => Math.max(0, l + (v / 144 - l) * 1.7) * ex; avg.push([sat(R), sat(G), sat(B)]); exp.push(ex); im.close();
    const d = x.getImageData(0, 0, S, S).data; for (let n = Math.floor(576 * k) * S * 4; n < d.length; n += 4) { const z = d[n + 3] / 255; d[n] *= z; d[n + 1] *= z; d[n + 2] *= z; } data.set(d, i * S * S * 4);
    await new Promise(r => setTimeout(r, 0));
  }
  const t = new THREE.DataArrayTexture(data, S, S, NA); t.format = THREE.RGBAFormat; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; // the copy on the graphics card is enough
  return { t, avg, exp };
}
function newsTex() {
  const c = document.createElement('canvas'); c.width = 4096; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 4096, 256); x.fillStyle = '#fff'; x.textBaseline = 'middle';
  NEWS.forEach((s, i) => { let f = 50; x.font = BOLD.replace('{}', f); const w = x.measureText(s).width, n = Math.max(1, Math.round(4096 / w)); x.save(); x.translate(0, i * 64 + 34); x.scale(4096 / (w * n), 1); for (let k = 0; k < n; k++) x.fillText(s, k * w, 0); x.restore(); });
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

const FRAG = `
precision highp sampler2DArray;
varying vec2 q;varying float vF;varying vec3 vW;flat varying vec4 vP;flat varying vec4 vU;flat varying vec4 vT;flat varying vec3 vC;
uniform sampler2DArray tAds;uniform sampler2D tNews;uniform float time,night,ready;uniform vec4 meta[${NA}];
${NOISE}
vec4 tx(vec2 uv,vec2 dx,vec2 dy,float l){return textureGrad(tAds,vec3(uv,l),dx,dy);}
vec4 spr(vec2 p,vec2 o,vec2 s,vec4 r,vec2 dx,vec2 dy,float l){ // p panel space, o lower left, s size, r atlas rect from the top
  vec2 a=(p-o)/s;if(a.x<0.||a.x>1.||a.y<0.||a.y>1.)return vec4(0.);vec2 k=vec2(r.z,-r.w)/s;
  return tx(vec2(r.x+a.x*r.z,r.y+(1.-a.y)*r.w),dx*k,dy*k,l);}
vec3 ad(float l,vec2 p,float asp,float t,vec2 dx,vec2 dy,float seed){
  vec4 m=meta[int(l)];float fx=m.z,pa=1.7778;
  vec2 s=asp<pa?vec2(asp/pa,1.):vec2(1.,pa/asp);s*=.94-.075*smoothstep(0.,9.,t);
  vec2 f=clamp(m.xy+vec2(.025*sin(t*.35+seed*6.),.015*t*.1),s*.5,1.-s*.5),uv=f+(p-.5)*s;
  if(fx>1.5&&fx<2.5)uv+=vec2(sin(uv.y*13.+time*1.6),cos(uv.x*10.+time*1.25))*.0075+vec2(sin(uv.y*31.-time*2.3),0.)*.002;
  if(fx>3.5&&fx<4.5)uv=(uv-.5)*(1.-.018*pow(abs(sin(time*3.4)),6.))+.5;
  uv=clamp(uv,.004,.996);vec2 k=s*vec2(1.,-.5625);
  vec3 c=tx(vec2(uv.x,(1.-uv.y)*.5605+.001),dx*k,dy*k,l).rgb*m.w;
  // motion laid over the photo
  vec2 g=vec2(p.x*asp,p.y);
  if(fx<1.5){float b=p.x+p.y*.35-fract(t*.16)*2.6+.6;c+=c*.55*exp(-b*b*60.);}
  else if(fx>2.5&&fx<3.5){for(int i=0;i<2;i++){float n=14.+float(i)*9.;vec2 e=g*n+vec2(sin(time*.7+g.y*5.+float(i))*.6,-time*(2.2+float(i)));vec2 id=floor(e);float h=h21(id+float(i)*17.);vec2 o=fract(e)-.5-(vec2(h21(id+3.),h21(id+9.))-.5)*.6;c+=vec3(1.,.45,.12)*step(.86,h)*smoothstep(.16,.0,length(o))*1.6*(1.-p.y);}}
  else if(fx>3.5&&fx<4.5){float bt=pow(abs(sin(time*3.4)),8.);c*=.72+.55*bt+.25*vn(vec2(g.x*3.+time*2.,time*1.4));}
  else if(fx>4.5){vec2 e=g*22.;vec2 id=floor(e);float h=h21(id+floor(l));float tw=pow(max(0.,sin(time*(1.5+h*3.)+h*40.)),12.);c+=vec3(1.,.92,.75)*step(.82,h)*tw*smoothstep(.3,.0,length(fract(e)-.5))*1.5;}
  // type: headline and brand find their place for any screen shape
  float a1=smoothstep(.55,1.15,t),a2=smoothstep(1.3,1.8,t),e1=1.-a1,e2=1.-a2;e1*=e1;e2*=e2;
  vec4 h,b;vec4 rh=vec4(0.,.5625,.625,.4375),rb=vec4(.625,.5625,.375,.4375);
  if(asp<1.15){float bh=min(.62*asp/.857,.33),bw=bh*.857/asp,hh=min(.94*asp/1.4286,.5),w=hh*1.4286/asp,y=.03+bh*.95;c*=1.-.6*(1.-smoothstep(0.,y+hh,p.y))*a1;
    h=spr(p,vec2(.5-w*.5+e1*.4,y),vec2(w,hh),rh,dx,dy,l)*a1;b=spr(p,vec2(.5-bw*.5,.03-e2*.12),vec2(bw,bh),rb,dx,dy,l)*a2;}
  else if(asp<3.4){float hh=min(.86,.62*asp/1.4286),w=hh*1.4286/asp,bh=min(.62,.34*asp/.857),bw=bh*.857/asp;
    c*=1.-.55*(1.-smoothstep(.1,w+.12,p.x))*a1;h=spr(p,vec2(.025-e1*.3,.5-hh*.5),vec2(w,hh),rh,dx,dy,l)*a1;b=spr(p,vec2(.975-bw,.06-e2*.2),vec2(bw,bh),rb,dx,dy,l)*a2;c*=1.-.4*smoothstep(1.-bw*1.4,1.,p.x)*(1.-smoothstep(.3,bh+.2,p.y))*a2;}
  else {float hh=.94,w=hh*1.4286/asp,bw=.94*.857/asp,un=w+bw+.35/asp,X=mod(p.x+t*.012,un*1.6);
    c*=1.-.35*a1;h=spr(vec2(X,p.y),vec2(.0,.03-e1*.5),vec2(w,hh),rh,dx,dy,l)*a1;b=spr(vec2(X,p.y),vec2(w+.1/asp,.03),vec2(bw,.94),rb,dx,dy,l)*a2;}
  c=h.rgb+c*(1.-h.a);c=b.rgb+c*(1.-b.a);return c;
}
void main(){
  if(vF<.5){gl_FragColor=vec4(vec3(.018)+vC*.02*night,1.);
    #include <colorspace_fragment>
    return;}
  vec2 p=vec2(mix(vU.x,vU.y,q.x),q.y);float gw=vU.z,gh=vP.y,asp=gw/gh;vec2 M=vec2(p.x*gw,p.y*gh);vec3 c;
  vec2 dx=dFdx(p),dy=dFdy(p);float px=max(length(dFdx(M)),length(dFdy(M)));
  if(vP.z<.5){
    if(ready<.5)c=vC*(.6+.6*q.y);
    else{
      float tr=vT.w,t=vT.z,k=smoothstep(0.,1.,clamp(t/.75,0.,1.));
      if(k>=1.)c=ad(vT.x,p,asp,t,dx,dy,vP.w);
      else if(tr<2.){ // push: the reel scrolls up or sideways
        vec2 d=tr<1.?vec2(0.,1.):vec2(-1.,0.);vec2 A=p-d*(k-1.)*1.,B=p-d*k;
        bool nw=tr<1.?p.y<k:p.x>1.-k;c=nw?ad(vT.x,A,asp,t,dx,dy,vP.w):ad(vT.y,B,asp,7.5+t,dx,dy,vP.w);
      }
      else if(tr<3.){float e=p.x+p.y*.25-k*1.3;c=e<0.?ad(vT.x,p,asp,t,dx,dy,vP.w):ad(vT.y,p,asp,7.5+t,dx,dy,vP.w);c+=exp(-e*e*900.);}
      else c=(k<.35?ad(vT.y,p,asp,7.5+t,dx,dy,vP.w):ad(vT.x,p,asp,t,dx,dy,vP.w))+1.2*exp(-pow((k-.35)*9.,2.));
    }
  } else if(vP.z<1.5){ // LED zipper
    float rows=20.,cell=gh/rows;vec2 id=floor(M/cell),o=fract(M/cell)-.5;float row=floor(vP.w*3.999),sc=time*(3.+vP.w*2.);
    float span=64.*gh,near=1.-smoothstep(.25,.7,px/cell);vec2 Q=mix(M,(id+.5)*cell,near);float X=(Q.x+floor(sc/cell)*cell*near+sc*(1.-near))/span;
    float a=textureGrad(tNews,vec2(X,1.-(row+1.-Q.y/gh)/4.),dFdx(M)/span*vec2(1.,.25*64.),dFdy(M)/span*vec2(1.,.25*64.)).r;
    a=mix(a,smoothstep(.35,.6,a),near);float dot_=mix(1.,smoothstep(.48,.30,length(o))*1.35,near);
    vec3 ink=vP.w<.3?vec3(1.,.56,.08):vP.w<.55?vec3(1.,.96,.9):vP.w<.8?vec3(1.,.14,.08):vec3(.25,.75,1.);c=ink*(a*1.25*dot_+.018*dot_);
  } else { // flag in neon tubes
    float st=floor(p.y*13.);c=mod(st,2.)<.5?vec3(.95,.05,.06):vec3(.95);c*=.45+.75*smoothstep(.5,.15,abs(fract(p.y*13.)-.5));
    if(p.x<.4&&p.y>.4615){vec2 e=vec2(p.x/.4*11.,(p.y-.4615)/.5385*9.);vec2 id=floor(e);c=vec3(.03,.07,.5);if(mod(id.x+id.y,2.)<.5)c+=smoothstep(.45,.2,length(fract(e)-.5));}
    c*=.85+.15*sin(p.x*9.-time*2.);
  }
  // diode grid up close, panel seams further out
  float pit=.05,nr=1.-smoothstep(.2,.55,px/pit);if(nr>0.&&vP.z<.5){vec2 o=fract(M/pit)-.5;c*=mix(1.,.45+.95*smoothstep(.5,.22,length(o)),nr);}
  vec2 se=abs(fract(M/1.2)-.5);c*=1.-.10*smoothstep(.5-px/1.2-.006,.5,max(se.x,se.y))*(1.-smoothstep(.1,.4,px));
  vec2 ed=min(q*vP.xy,(1.-q)*vP.xy);if(vU.x>0.01)ed.x=vU.y<.99?9.:max((1.-q.x)*vP.x,0.);else if(vU.y<.99)ed.x=q.x*vP.x;
  c*=smoothstep(.06,.10,min(ed.x,ed.y));
  vec3 V=normalize(cameraPosition-vW);
  gl_FragColor=vec4(c*1.14,1.);
  #include <colorspace_fragment>
}`;

export async function timesSquare(scene, touch, calm) {
  const D = await (await fetch('data/tsq.json')).json(), N = D.p.length, P = D.p, grp = new Map(), news = newsTex(), ready = { value: 0 }, tAds = { value: null }; let avg = ADS.map((a, i) => { const c = new THREE.Color(a[9]); return [c.r * .5, c.g * .5, c.b * .5]; }), state = 0;
  const G = new THREE.BoxGeometry(1, 1, .5).translate(0, .5, -.25), H = new THREE.PlaneGeometry(1, 1), ia = (n, dyn) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * n), n); if (dyn) a.setUsage(THREE.DynamicDrawUsage); return a; };
  const iP = ia(4), iU = ia(4), iT = ia(4, 1), iC = ia(3, 1); for (const g of [G, H]) { g.setAttribute('iP', iP); g.setAttribute('iC', iC); } G.setAttribute('iU', iU); G.setAttribute('iT', iT);
  const meta = { value: ADS.map(a => new THREE.Vector4(a[1], a[2], a[3], 1)) };
  const mat = new THREE.ShaderMaterial({ uniforms: { tAds, tNews: { value: news }, time: U.time, night: U.night, ready, meta }, vertexShader: `attribute vec4 iP,iU,iT;attribute vec3 iC;varying vec2 q;varying float vF;varying vec3 vW;flat varying vec4 vP;flat varying vec4 vU;flat varying vec4 vT;flat varying vec3 vC;
    void main(){q=uv;vF=step(.5,normal.z);vP=iP;vU=iU;vT=iT;vC=iC;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: FRAG });
  const scr = new THREE.InstancedMesh(G, mat, N), M = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler(), a = new THREE.Vector3(), b = new THREE.Vector3();
  // soft bloom on the wall around each screen
  const halo = new THREE.InstancedMesh(H, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { night: U.night }, vertexShader: `attribute vec4 iP;attribute vec3 iC;varying vec2 m;flat varying vec4 vP;flat varying vec3 vC;void main(){vP=iP;vC=iC;m=position.xy*(iP.xy+14.);gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 m;flat varying vec4 vP;flat varying vec3 vC;uniform float night;void main(){vec2 d=max(abs(m)-vP.xy*.5,0.);float r=length(d);float f=exp(-r*.5)*smoothstep(7.,2.,r);gl_FragColor=vec4(vC*f*night*(vP.z>.5&&vP.z<1.5?.10:.42),1.);
    #include <colorspace_fragment>
    }` }), N);
  const cnt = {}; for (const p of P) cnt[p[7]] = (cnt[p[7]] || 0) + 1; // a curved screen's facets would halo each other
  P.forEach((p, i) => {
    const [x, y, an, z, w, h, kind, g, u0, u1, gw] = p; eu.set(0, Math.atan2(Math.cos(an), -Math.sin(an)), 0); qt.setFromEuler(eu);
    scr.setMatrixAt(i, M.compose(a.set(x, z, -y), qt, b.set(w, h, 1))); halo.setMatrixAt(i, M.compose(a.set(x - Math.cos(an) * .4, z + h / 2, -(y - Math.sin(an) * .4)), qt, cnt[g] > 6 ? b.set(0, 0, 0) : b.set(w + 14, h + 14, 1)));
    if (!grp.has(g)) { const r = rnd(g * 7919 + 13); for (let k = 0; k < 4; k++) r(); const o = [...Array(NA).keys()]; for (let k = NA - 1; k; k--) { const j = r() * (k + 1) | 0;[o[k], o[j]] = [o[j], o[k]]; } grp.set(g, { o, d: 6.5 + r() * 3.5, s: r() * 90, seed: r(), i: [], kind, A: 0, x, y, k: -1 }); }
    const q = grp.get(g); q.i.push(i); iP.setXYZW(i, w, h, kind, q.seed); iU.setXYZW(i, u0, u1, gw, h);
  });
  for (const m of [scr, halo]) { m.frustumCulled = false; scene.add(m); } halo.renderOrder = 5;

  // red glass steps over the ticket booth
  { const [[s0x, s0y, s1x, s1y], [t0x, t0y, t1x, t1y], z] = D.steps, n = 27, V = [], I = [], top = 4.9; // the back edge is listed from its own side, so it runs the other way
    for (let i = 0; i < n; i++) { const f = k => { const u = k / n; return [[s0x + (t1x - s0x) * u, s0y + (t1y - s0y) * u], [s1x + (t0x - s1x) * u, s1y + (t0y - s1y) * u]]; }, [A, B] = f(i), [C, E] = f(i + 1), h0 = z + .1 + top * i / n, h1 = z + .1 + top * (i + 1) / n, o = V.length / 3;
      V.push(A[0], h0, -A[1], B[0], h0, -B[1], B[0], h1, -B[1], A[0], h1, -A[1], A[0], h1, -A[1], B[0], h1, -B[1], E[0], h1, -E[1], C[0], h1, -C[1]); I.push(o, o + 1, o + 2, o, o + 2, o + 3, o + 4, o + 5, o + 6, o + 4, o + 6, o + 7); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); const ng = g.toNonIndexed(); ng.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ color: 0xc01018, emissive: 0xff1410, emissiveIntensity: .5, roughness: .25, side: THREE.DoubleSide }); const st = new THREE.Mesh(ng, m); st.receiveShadow = true; scene.add(st); st.onBeforeRender = () => { m.emissiveIntensity = .22 + U.night.value * .75; }; }
  // the ball and its pole
  { const [x, y, z] = D.ball, pole = new THREE.Mesh(new THREE.CylinderGeometry(.18, .35, 24, 8).translate(0, 12, 0), new THREE.MeshStandardMaterial({ color: 0xb9bdc2, metalness: .8, roughness: .3 })); pole.position.set(x, z, -y); scene.add(pole);
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(1.85, 5), new THREE.ShaderMaterial({ uniforms: { time: U.time, night: U.night }, vertexShader: 'varying vec3 n;void main(){n=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 n;uniform float time,night;${NOISE}\nvoid main(){vec2 s=vec2(atan(n.z,n.x)*8.,asin(n.y)*12.);vec2 id=floor(s+vec2(.5*mod(floor(s.y),2.),0.));float h=h21(id),w=.5+.5*sin(time*1.2+n.y*4.+atan(n.z,n.x)*2.);vec3 c=mix(vec3(.2,.35,1.),mix(vec3(1.,.2,.65),vec3(1.,.85,.4),w),.5+.5*sin(time*.7+h*2.));c=mix(c,vec3(1.),step(.75,fract(h*7.+time*.9))*.8);gl_FragColor=vec4(c*(.75+.6*h),1.);
      #include <colorspace_fragment>
      }` })); ball.position.set(x, z + 22.5, -y); scene.add(ball); }

  // light map: how much each screen adds to every 6 m square of the street
  const CS = 6, gx = 112, gy = 140, X0 = D.c[0] - gx * CS / 2, Z0 = -D.c[1] - gy * CS / 2, gd = new Uint8Array(gx * gy * 4), acc = new Float32Array(gx * gy * 3), gt = new THREE.DataTexture(gd, gx, gy, THREE.RGBAFormat); gt.minFilter = gt.magFilter = THREE.LinearFilter;
  U.tGlow.value = gt; U.glowR.value.set(X0, Z0, gx * CS, gy * CS); U.glowY.value = D.steps[2];
  for (const q of grp.values()) {
    const W = new Map(); for (const i of q.i) { const [x, y, an, z, w, h, kind] = P[i], nx = Math.cos(an), ny = Math.sin(an), zc = z + h / 2 - D.steps[2], ar = w * h * (kind === 1 ? .25 : 1);
      for (let r = -12; r <= 12; r++) for (let c = -12; c <= 12; c++) { const cx = Math.floor((x - X0) / CS) + c, cz = Math.floor((-y - Z0) / CS) + r; if (cx < 1 || cz < 1 || cx >= gx - 1 || cz >= gy - 1) continue; const px = X0 + (cx + .5) * CS - x, py = -(Z0 + (cz + .5) * CS) - y, f = px * nx + py * ny + 3; if (f <= 0) continue; const d2 = px * px + py * py + zc * zc * .5 + 20, v = ar * f / Math.sqrt(d2) / d2; if (v > .004) W.set(cz * gx + cx, (W.get(cz * gx + cx) || 0) + v); } }
    q.W = [...W]; }
  let lastGlow = 0;
  const cur = new Float32Array(3);
  function update(cx, cz) {
    const d = Math.hypot(cx - D.c[0], cz + D.c[1]); U.glowK.value = U.night.value * .62 + .04; scr.visible = d < 9000; halo.visible = d < 2600 && U.night.value > .02; if (d > 6000) return;
    if (d < 1500 && !state) { state = 1; reel(touch ? 512 : 1024).then(r => { tAds.value = r.t; avg = r.avg; meta.value.forEach((v, i) => v.w = r.exp[i]); ready.value = 1; lastGlow = 0; for (const q of grp.values()) q.k = -1; }).catch(e => { console.warn('Screens stay plain: ' + e.message); }); }
    const t = calm ? 3 : U.time.value, gl = t - lastGlow > .15 || lastGlow === 0; if (gl) { lastGlow = t || .001; acc.fill(0); }
    for (const q of grp.values()) {
      const T = t + q.s, k = Math.floor(T / q.d), lt = T - k * q.d, A = q.o[k % NA], B = q.o[(k + NA - 1) % NA], tr = q.kind ? 0 : Math.floor(((k * 7 + q.seed * 100) % 10) / 10 * 5.5) % 4;
      if (q.kind === 0) { const m = Math.min(1, lt / .75), a = avg[A], b = avg[B], fl = tr === 3 && lt < .5 ? 1.4 : 1; for (let n = 0; n < 3; n++) cur[n] = (b[n] + (a[n] - b[n]) * m) * fl; } else if (q.kind === 1) { const s = q.seed; cur[0] = s < .8 ? .5 : .1; cur[1] = s < .3 ? .28 : s < .55 ? .48 : s < .8 ? .07 : .35; cur[2] = s < .3 ? .04 : s < .55 ? .45 : s < .8 ? .04 : .5; } else { cur[0] = .5; cur[1] = .2; cur[2] = .25; }
      for (const i of q.i) { iT.setXYZW(i, A, B, lt, tr); iC.setXYZ(i, cur[0], cur[1], cur[2]); }
      if (gl) for (const [c, w] of q.W) { acc[c * 3] += cur[0] * w; acc[c * 3 + 1] += cur[1] * w; acc[c * 3 + 2] += cur[2] * w; }
    }
    iT.needsUpdate = iC.needsUpdate = true;
    if (gl) { for (let c = 0; c < gx * gy; c++) for (let n = 0; n < 3; n++) { const v = acc[c * 3 + n]; gd[c * 4 + n] = 255 * v / (v + 1.2); } gt.needsUpdate = true; }
  }
  return { update, scr, D };
}

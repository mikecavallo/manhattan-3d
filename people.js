// The crowd: scanned people walking the sidewalks, standing around, texting and talking.
// Bodies, clothes and motion come from the Microsoft Rocketbox avatars (MIT, see data/people/LICENSE.txt), cut down by tools/movers/people.mjs.
import * as THREE from './lib/three.module.js';
import { addGlow } from './materials.js';
import { mesh } from './movers.js';

const BONES = 22, SKIN = `
precision highp sampler2DArray;uniform highp sampler2DArray tBone;uniform float uAv;attribute vec4 aB,aW,iA;
void bone(float b,float f,float w,inout vec4 r0,inout vec4 r1,inout vec4 r2){ivec3 q=ivec3(int(b+.5)*3,int(f+.5),int(uAv+.5));r0+=w*texelFetch(tBone,q,0);r1+=w*texelFetch(tBone,q+ivec3(1,0,0),0);r2+=w*texelFetch(tBone,q+ivec3(2,0,0),0);}
void pose(out vec4 r0,out vec4 r1,out vec4 r2){r0=r1=r2=vec4(0.);
#ifdef FAR
float f=iA.z<.5?iA.x:iA.y;bone(aB.x,f,aW.x+aW.z,r0,r1,r2);if(aW.y>.02)bone(aB.y,f,aW.y,r0,r1,r2);
#else
for(int k=0;k<2;k++){float f=k==0?iA.x:iA.y,m=k==0?1.-iA.z:iA.z;bone(aB.x,f,aW.x*m,r0,r1,r2);bone(aB.y,f,aW.y*m,r0,r1,r2);bone(aB.z,f,aW.z*m,r0,r1,r2);}
#endif
}
#define SKINPOS vec4 r0,r1,r2;pose(r0,r1,r2);vec4 sp=vec4(position*1e-4,1.);vec3 transformed=vec3(dot(r0,sp),dot(r1,sp),dot(r2,sp));
`;
// clothing tints: grey-level neutral so they shift the colour of a garment without lighting it up
const TINT = [0x4a5570, 0x7a4a48, 0x5d6b52, 0x8a7a62, 0x3c3f46, 0x5a4a6a, 0x9a8f80, 0x3f6070, 0xa06a4a, 0x2e3a52, 0x6d1f26, 0xb8b2a6];
const NEAR = 9, MID = 34;

export function makeCrowd(scene, movers, touch, height, solid, west) {
  const N = touch ? 130 : 420, A = touch ? 12 : 26, TW = touch ? 512 : 1024, CAP = Math.ceil(N / A * 2.6);
  let kit = null, asked = 0;

  async function load() {
    const J = await (await fetch('data/people/people.json')).json(), cb = await mesh('data/people/clips.txt'), I = new Int16Array(cb);
    // every clip frame, posed on every body: three texels (a 3x4 matrix) per bone
    const rows = Math.max(...'mf'.split('').map(g => J.clips[g].reduce((s, c) => s + c.n, 0))), W = BONES * 3, bd = new Float32Array(W * rows * A * 4), clips = {}, q = new THREE.Quaternion(), qb = new THREE.Quaternion(), v = new THREE.Vector3(), m = new THREE.Matrix4(), mb = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
    for (const g of 'mf') { let r = 0; clips[g] = J.clips[g].map(c => { const o = { ...c, row: r }; r += c.n; return o; }); }
    const ref = { m: J.people.find(p => p.g === 'm').p[1], f: J.people.find(p => p.g === 'f').p[1] }, inv = [];
    for (let a = 0; a < A; a++) {
      const P = J.people[a], bq = [], bp = [], rel = []; for (let b = 0; b < BONES; b++) { bq.push(new THREE.Quaternion().fromArray(P.q, b * 4)); bp.push(new THREE.Vector3().fromArray(P.p, b * 3)); inv[b] = new THREE.Matrix4().compose(bp[b], bq[b], one).invert(); const p = J.parent[b]; rel.push(p < 0 ? null : bp[b].clone().sub(bp[p]).applyQuaternion(qb.copy(bq[p]).invert())); }
      const legs = P.p[1] / ref[P.g]; P.legs = legs;
      for (const c of clips[P.g]) for (let f = 0; f < c.n; f++) {
        const o = c.off + f * (BONES * 4 + 3), pos = [], qs = [];
        for (let b = 0; b < BONES; b++) {
          const Q = new THREE.Quaternion(I[o + b * 4] / 32767, I[o + b * 4 + 1] / 32767, I[o + b * 4 + 2] / 32767, I[o + b * 4 + 3] / 32767).normalize(); qs.push(Q);
          const p = J.parent[b]; pos.push(p < 0 ? new THREE.Vector3(I[o + BONES * 4] * 1e-4, I[o + BONES * 4 + 1] * 1e-4, I[o + BONES * 4 + 2] * 1e-4).multiplyScalar(legs) : rel[b].clone().applyQuaternion(qs[p]).add(pos[p]));
          m.compose(pos[b], Q, one).multiply(inv[b]); const e = m.elements, k = ((a * rows + c.row + f) * W + b * 3) * 4; for (let r = 0; r < 3; r++) { bd[k + r * 4] = e[r]; bd[k + r * 4 + 1] = e[4 + r]; bd[k + r * 4 + 2] = e[8 + r]; bd[k + r * 4 + 3] = e[12 + r]; }
        }
      }
      if (a % 6 === 5) await new Promise(f => setTimeout(f));
    }
    const tBone = new THREE.DataArrayTexture(bd, W, rows, A); tBone.type = THREE.FloatType; tBone.minFilter = tBone.magFilter = THREE.NearestFilter; tBone.needsUpdate = true;
    // photos: colour in rgb, and in alpha what may be tinted (body) or what is hair (hair cards)
    const TH = TW / 2, px = new Uint8Array(TW * TH * 4 * A), cv = new OffscreenCanvas(TW, TH), x = cv.getContext('2d', { willReadFrequently: true }), bodies = [];
    const one_ = async a => {
      const [im, ab] = await Promise.all([fetch(`data/people/${a}.webp`).then(r => r.blob()).then(b => createImageBitmap(b, { colorSpaceConversion: 'none' })), mesh(`data/people/${a}.txt`)]);
      const o = a * TW * TH * 4; x.drawImage(im, 0, 0, 1024, 512, 0, 0, TW, TH); px.set(x.getImageData(0, 0, TW, TH).data, o); x.drawImage(im, 0, 512, 512, 256, 0, 0, TW, TH); const d = x.getImageData(0, 0, TW, TH).data; for (let i = 0; i < d.length; i += 4) px[o + i + 3] = d[i]; im.close();
      const [nv, n0, n1, n2] = new Uint32Array(ab, 0, 4), D = new DataView(ab, 16, nv * 20), po = new Int16Array(nv * 4), no = new Int8Array(nv * 4), uv = new Uint16Array(nv * 2), bo = new Uint8Array(nv * 4), we = new Uint8Array(nv * 4);
      for (let i = 0; i < nv; i++) { const s = i * 20; for (let c = 0; c < 3; c++) { po[i * 4 + c] = D.getInt16(s + c * 2, true); no[i * 4 + c] = D.getInt8(s + 8 + c); we[i * 4 + c] = D.getUint8(s + 16 + c); } bo[i * 4] = D.getUint8(s + 6); bo[i * 4 + 1] = D.getUint8(s + 7); bo[i * 4 + 2] = D.getUint8(s + 11); bo[i * 4 + 3] = D.getUint8(s + 19); uv[i * 2] = D.getUint16(s + 12, true); uv[i * 2 + 1] = D.getUint16(s + 14, true); }
      const at = { position: new THREE.BufferAttribute(po, 4), normal: new THREE.BufferAttribute(no, 4, true), aU: new THREE.BufferAttribute(uv, 2, true), aB: new THREE.BufferAttribute(bo, 4), aW: new THREE.BufferAttribute(we, 4, true) }, all = new Uint16Array(ab, 16 + nv * 20);
      bodies[a] = { at, ix: [all.slice(0, n0), all.slice(n0, n0 + n1), all.slice(n0 + n1, n0 + n1 + n2)].map(i => new THREE.BufferAttribute(i, 1)) };
    };
    for (let a = 0; a < A; a += 4) await Promise.all([0, 1, 2, 3].filter(i => a + i < A).map(i => one_(a + i)));
    const tPpl = new THREE.DataArrayTexture(px, TW, TH, A); tPpl.colorSpace = THREE.SRGBColorSpace; tPpl.generateMipmaps = true; tPpl.minFilter = THREE.LinearMipmapLinearFilter; tPpl.magFilter = THREE.LinearFilter; tPpl.anisotropy = touch ? 1 : 4; tPpl.onUpdate = () => { tPpl.image.data = null; tPpl.onUpdate = null; }; tPpl.needsUpdate = true;

    const mats = (av, far) => {
      const m = new THREE.MeshStandardMaterial({ roughness: .85, side: THREE.DoubleSide, alphaTest: far ? .3 : .5, alphaToCoverage: !far }); if (far) m.defines = { ...m.defines, FAR: '' };
      addGlow(m, 'people' + far, s => {
        Object.assign(s.uniforms, { tBone: { value: tBone }, tPpl: { value: tPpl }, uAv: { value: av } });
        s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${SKIN}\nattribute vec2 aU;attribute vec4 iT;varying vec2 vU;varying float vK;varying vec4 vT;`)
          .replace('#include <beginnormal_vertex>', 'SKINPOS vec3 objectNormal=normalize(vec3(dot(r0.xyz,normal),dot(r1.xyz,normal),dot(r2.xyz,normal)));vU=aU;vK=aB.w;vT=iT;').replace('#include <begin_vertex>', '');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2DArray tPpl;uniform float uAv;varying vec2 vU;varying float vK;varying vec4 vT;')
          .replace('#include <map_fragment>', `vec4 px=texture(tPpl,vec3(vU,uAv));float hair=step(1.5,vK),cloth=(1.-step(.5,vK))*px.a;vec3 pc=px.rgb;{float l=dot(pc,vec3(.3,.59,.11));pc=mix(pc,mix(pc,vec3(l),.5)*vT.rgb,cloth*vT.a);}diffuseColor=vec4(pc,hair>.5?px.a:1.);`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.52,.9,cloth);roughnessFactor=mix(roughnessFactor,.6,hair);');
      });
      return m;
    };
    const dm = av => { const m = new THREE.ShaderMaterial({ uniforms: { tBone: { value: tBone }, uAv: { value: av } }, defines: { FAR: '' }, side: THREE.DoubleSide, colorWrite: false, vertexShader: SKIN + 'void main(){SKINPOS gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(transformed,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(1.);}' }); return m; };
    const lods = bodies.map((B, a) => [0, 1, 2, 3].map(l => { // 3 = shadow
      const g = new THREE.BufferGeometry(); for (const k in B.at) g.setAttribute(k, B.at[k]); g.setIndex(B.ix[l === 3 ? 2 : l]); const n = l === 0 ? 12 : CAP, iA = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), iT = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); iA.setUsage(THREE.DynamicDrawUsage); iT.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', iA); if (l < 3) g.setAttribute('iT', iT);
      const o = new THREE.InstancedMesh(g, l === 3 ? dm(a) : mats(a, l === 2 ? 1 : 0), n); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.count = 0; o.visible = false; o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; o.cap = n; (l === 3 ? movers.scene : scene).add(o); return o;
    }));
    kit = { J, clips, lods, used: new Array(A).fill(0) };
  }

  const L = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), pick = a => a[Math.random() * a.length | 0];
  let plaza = [], mate = null, hl = false;
  const clear = (x, y, dx, dy, len) => { for (let k = 0; k <= len; k += 2) if (solid(x + dx * k, y + dy * k)) return k - 3; return len; };
  // act: 0 walk, 2 idle, 3 texting, 4 talking
  function person(x, y, h, act, v) {
    let a = 0, low = 1e9; for (let k = 0; k < 4; k++) { const i = Math.random() * A | 0; if (kit.used[i] < low) { low = kit.used[i]; a = i; } } kit.used[a]++;
    const P = kit.J.people[a], g = P.g; if (!act && Math.random() < .5) act = 0; const clip = act || (g === 'm' ? (v < 1.25 ? 0 : 1) : (v < 1.08 ? 1 : 0)), t = Math.random() < .5 ? pick(TINT) : 0xffffff; c.set(t); const lum = c.r * .3 + c.g * .59 + c.b * .11, k = t === 0xffffff ? 0 : .55 + Math.random() * .4, f = .55 + .3 * Math.random();
    return { x, y, h, hh: h, a, clip, act, v, ph: Math.random(), k: .94 + Math.random() * .1, lean: 0, tint: [c.r / lum * f, c.g / lum * f, c.b / lum * f, k], dx: Math.sin(h), dy: Math.cos(h), len: 0, u: 0, w: 1 };
  }
  // strollers on the High Line keep to its paths, up on the deck
  function onDeck(px, py) {
    const P = pick(west.paths), dx = P[3] - P[0], dy = P[4] - P[1], len = Math.hypot(dx, dy), h = Math.atan2(dx, dy), u = Math.random() * len, o = Math.random() * 1.8 - .9, r = Math.random(), act = r < .1 ? 2 : r < .18 ? 3 : r < .22 ? 4 : 0;
    const x0 = P[0] + dy / len * o, y0 = P[1] - dx / len * o, x = x0 + dx / len * u, y = y0 + dy / len * u; if (Math.hypot(x - px, y - py) > 150 || Math.hypot(x - px, y - py) < 3) return null;
    const p = act ? person(x, y, Math.random() * 6.283, act, 0) : person(x0, y0, h, 0, .75 + Math.random() * .5), z = v => P[2] + (P[5] - P[2]) * v / len + .1; if (!act) { p.len = len; p.u = u; p.w = Math.random() < .5 ? 1 : -1; if (p.w < 0) p.hh = h + Math.PI; }
    p.z = act ? () => z(u) : z; return p;
  }
  function spawn(px, py, stores, far) {
    if (hl && Math.random() < .5) { const p = onDeck(px, py); if (p) return p; }
    if (mate) { const p = mate; mate = null; if (!solid(p.x, p.y)) return p.make(); }
    let x, y, h, len, act = 0; const r = Math.random();
    const P = plaza.length && Math.hypot(plaza[0][0] - px, plaza[0][1] - py) < 420 && Math.random() < .78 ? pick(plaza) : null;
    if (P) { x = P[0] + Math.random() * 2 - 1; y = P[1] + Math.random() * 2 - 1; act = r < .16 ? 2 : r < .3 ? 3 : r < .4 ? 4 : 0; h = act ? Math.random() * 6.283 : (Math.random() < .5 ? .48 : .48 + Math.PI) + Math.random() * .5 - .25; len = 26; }
    else { if (!stores.length) return null; const t = stores[Math.min(stores.length - 1, (Math.random() ** 1.4) * Math.min(stores.length, 260) | 0)], a = t[1][4] / 1000, o = 1.3 + Math.random() * 2.2; x = t[2] + Math.cos(a) * o; y = t[3] + Math.sin(a) * o; h = -a + (Math.random() < .5 ? 0 : Math.PI); len = 34; act = r < .04 ? 2 : r < .1 ? 3 : r < .14 ? 4 : 0; if (act) h = Math.PI / 2 - a + (Math.random() - .5) * 1.4; }
    const d = Math.hypot(x - px, y - py); if (d > 150 || d < (far ? 34 : 2.5) || solid(x, y)) return null; const dx = Math.sin(h), dy = Math.cos(h);
    if (act) {
      if (L.some(o => o.act && Math.hypot(o.x - x, o.y - y) < .8)) return null;
      if (act === 4) { const X = x + dx * .95, Y = y + dy * .95, H = h + Math.PI + (Math.random() - .5) * .3, k = Math.random() < .5 ? 4 : 2; mate = { x: X, y: Y, make: () => person(X, Y, H, k, 0) }; }
      return person(x, y, h, act, 0);
    }
    const a = clear(x, y, dx, dy, len), b = clear(x, y, -dx, -dy, 8); if (a < 7) return null; len = a + Math.max(0, b); if (b > 0) { x -= dx * b; y -= dy * b; }
    const p = person(x, y, h, 0, .95 + Math.random() * .62); p.len = len; p.u = Math.random() * len; p.w = Math.random() < .5 ? 1 : -1; if (p.w < 0) p.hh = h + Math.PI; return p;
  }
  const kill = i => { kit.used[L[i].a]--; L[i] = L[L.length - 1]; L.pop(); }, wipe = () => { while (L.length) kill(L.length - 1); mate = null; if (kit) for (const l of kit.lods) for (const o of l) { o.count = 0; o.visible = false; } };
  return {
    set plaza(p) { plaza = p; if (kit) wipe(); },
    get ready() { return !!kit; },
    step(dt, cam, on, stores, near, calm) {
      if (!on) { if (L.length) wipe(); return; } if (!asked) { asked = 1; load().catch(e => console.warn('The people did not load: ' + e.message)); } if (!kit) return;
      const px = cam.position.x, py = -cam.position.z, pz = cam.position.y, E = cam.matrixWorld.elements, fx = -E[8], fy = -E[9], fz = -E[10], cone = Math.cos(Math.min(1.5, Math.atan(Math.hypot(1, cam.aspect) * Math.tan(cam.fov * Math.PI / 360)) + .06));
      const crowded = plaza.length && Math.hypot(plaza[0][0] - px, plaza[0][1] - py) < 420, paths = west && west.ready ? west.paths.reduce((n, p) => n + (Math.hypot(p[0] - px, p[1] - py) < 130), 0) : 0, want = Math.min(N, crowded ? N : (stores.length * 1.1 | 0) + paths * 5); hl = paths > 0; const first = L.length < want * .5;
      if (L.length < want) for (let k = 0; k < (first ? 60 : 6) && L.length < want; k++) { const p = spawn(px, py, stores, !first); if (p) L.push(p); }
      for (const l of kit.lods) for (const o of l) o.count = 0;
      for (let i = L.length - 1; i >= 0; i--) {
        const p = L[i], P = kit.J.people[p.a], C = kit.clips[P.g][p.clip]; let x = p.x + p.dx * p.u, y = p.y + p.dy * p.u; if (Math.hypot(x - px, y - py) > 185) { kill(i); continue; }
        if (!calm) {
          if (p.v) { p.u += p.v * p.w * dt; p.ph += p.v * dt / (C.stride * P.legs * p.k); if (p.u > p.len) { p.u = p.len; p.w = -1; } else if (p.u < 0) { p.u = 0; p.w = 1; } const t = p.h + (p.w < 0 ? Math.PI : 0); p.hh += Math.atan2(Math.sin(t - p.hh), Math.cos(t - p.hh)) * Math.min(1, dt * 3); x = p.x + p.dx * p.u; y = p.y + p.dy * p.u; }
          else p.ph += dt / C.dur;
        }
        // step aside for the viewer
        let ox = 0, oy = 0; const ex = x - px, ey = y - py, d2 = Math.hypot(ex, ey); if (near && d2 < 2.2) { const r = (2.2 - d2) / (d2 || 1) * .7; ox = ex * r; oy = ey * r; if (!p.z && solid(x + ox, y + oy)) ox = oy = 0; }
        x += ox; y += oy; const z = p.z ? p.z(p.u) : height(x, y), X = x - px, Y = z + .9 - pz, Z = -y - cam.position.z, D = Math.hypot(X, Y, Z); if (near && D < .8) continue;
        const f = ((p.ph % 1) + 1) % 1 * C.n, f0 = Math.floor(f) % C.n, f1 = (f0 + 1) % C.n;
        e.set(0, Math.PI - p.hh, 0); q.setFromEuler(e); M.compose(v.set(x, z, -y), q, s.set(p.k, p.k, p.k));
        const put = o => { if (o.count >= o.cap) return; const n = o.count++; M.toArray(o.instanceMatrix.array, n * 16); o.geometry.attributes.iA.setXYZW(n, C.row + f0, C.row + f1, f - Math.floor(f), 0); if (o.geometry.attributes.iT) o.geometry.attributes.iT.setXYZW(n, ...p.tint); };
        const K = kit.lods[p.a]; if (d2 < 170) { if (d2 < movers.reach) put(K[3]); movers.mark(M, 1, .62, .42, .46, 0, .02); }
        if (D > 3 && (X * fx + Y * fy + Z * fz) / D < cone) continue; put(K[D < NEAR ? 0 : D < MID ? 1 : 2]);
      }
      for (const l of kit.lods) for (const o of l) { o.visible = o.count > 0; if (o.visible) { o.instanceMatrix.needsUpdate = o.geometry.attributes.iA.needsUpdate = true; if (o.geometry.attributes.iT) o.geometry.attributes.iT.needsUpdate = true; } }
    }, L, get kit() { return kit; }
  };
}
